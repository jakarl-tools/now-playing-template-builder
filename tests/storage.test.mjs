import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const project = fileURLToPath(new URL("../", import.meta.url));
const modules = new Map();

function loadModule(filename) {
  if (modules.has(filename)) return modules.get(filename).exports;
  const module = { exports: {} };
  modules.set(filename, module);
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require(specifier) {
      const target = path.resolve(path.dirname(filename), specifier.replace(/\?raw$/, ""));
      if (specifier.endsWith("?raw")) return { default: readFileSync(target, "utf8") };
      return loadModule(path.extname(target) ? target : target + ".ts");
    },
  }, { filename });
  return module.exports;
}

const { defaultState } = loadModule(path.join(project, "src/data/presets.ts"));
const storage = loadModule(path.join(project, "src/lib/storage.ts"));
const { EXAMPLES } = loadModule(path.join(project, "src/data/examples.ts"));

/* The modules under test run in their own vm realms, so their arrays and objects
 * carry other prototypes; comparing through JSON keeps deepEqual strict but sane. */
const plain = (value) => JSON.parse(JSON.stringify(value));

/* Stands in for localStorage; the module takes it as an argument so the suite
 * never needs a browser (or a populated window). */
function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

test("a saved draft comes back on reload", () => {
  const store = fakeStorage();
  assert.equal(storage.loadDraft(store), null);

  assert.equal(storage.saveDraft({ ...defaultState, accentColor: "#123456", titleSize: 51 }, store), true);
  const restored = storage.loadDraft(store);
  assert.equal(restored.accentColor, "#123456");
  assert.equal(restored.titleSize, 51);

  storage.clearDraft(store);
  assert.equal(storage.loadDraft(store), null);
});

test("unreadable saved data is deleted instead of breaking the builder", () => {
  const store = fakeStorage();
  store.setItem(storage.DRAFT_KEY, "{not json");
  assert.equal(storage.loadDraft(store), null);
  assert.equal(store.getItem(storage.DRAFT_KEY), null);

  store.setItem(storage.TEMPLATES_KEY, "[[[");
  assert.deepEqual(plain(storage.loadTemplates(store)), []);
  assert.equal(store.getItem(storage.TEMPLATES_KEY), null);
});

test("coerceState repairs impossible values and keeps valid ones", () => {
  const coerced = storage.coerceState({
    accentColor: 7,
    artPosition: "sideways",
    titleSize: "big",
    titleTracking: "tight",
    cardOpacity: 40,
    shownFields: { title: false, bogus: true },
    fieldOrder: ["artist", "artist", "nope"],
  });

  assert.equal(coerced.accentColor, defaultState.accentColor);
  assert.equal(coerced.artPosition, defaultState.artPosition);
  assert.equal(coerced.titleSize, defaultState.titleSize);
  assert.equal(coerced.titleTracking, null);
  assert.equal(coerced.cardOpacity, 40);
  assert.equal(coerced.shownFields.title, false);
  assert.equal("bogus" in coerced.shownFields, false);
  assert.deepEqual(plain(coerced.fieldOrder.slice(0, 2)), ["artist", "title"]);
  assert.equal(new Set(coerced.fieldOrder).size, coerced.fieldOrder.length);

  // Nothing at all still yields a complete, usable state.
  assert.deepEqual(plain(storage.coerceState(undefined)), plain(defaultState));
  assert.deepEqual(plain(storage.coerceState("garbage")), plain(defaultState));
});

test("template slots cap at three and drop broken entries", () => {
  const store = fakeStorage();
  const many = [1, 2, 3, 4, 5].map((n) => ({
    id: `id${n}`,
    name: ` T${n} `,
    state: { ...defaultState, titleSize: 20 + n },
    savedAt: n,
  }));

  assert.equal(storage.saveTemplates(many, store), true);
  const saved = storage.loadTemplates(store);
  assert.equal(saved.length, 3);
  assert.equal(saved[0].name, "T1");
  assert.equal(saved[0].state.titleSize, 21);

  store.setItem(storage.TEMPLATES_KEY, JSON.stringify([{ nope: true }, "x", { name: "ok", state: {} }]));
  const repaired = storage.loadTemplates(store);
  // A broken entry empties its slot instead of shifting the ones after it.
  assert.equal(repaired.length, 3);
  assert.equal(repaired[0], undefined);
  assert.equal(repaired[1], undefined);
  assert.equal(repaired[2].name, "ok");
  assert.equal(repaired[2].state.accentColor, defaultState.accentColor);
});

test("a slot saved on its own keeps its position", () => {
  const store = fakeStorage();
  const slots = [];
  slots[2] = { name: "Third", state: { ...defaultState, titleSize: 41 } };
  assert.equal(storage.saveTemplates(slots, store), true);

  const saved = storage.loadTemplates(store);
  assert.equal(saved.length, 3);
  assert.equal(saved[0], undefined);
  assert.equal(saved[2].name, "Third");
  assert.equal(saved[2].state.titleSize, 41);
});

test("a browser that blocks storage reports failure instead of throwing", () => {
  const denied = {
    getItem() { throw new Error("denied"); },
    setItem() { throw new Error("denied"); },
    removeItem() { throw new Error("denied"); },
  };
  assert.equal(storage.storageAvailable(denied), true);
  assert.equal(storage.storageAvailable(null), false);
  assert.equal(storage.saveDraft(defaultState, denied), false);
  assert.equal(storage.loadDraft(denied), null);
  assert.deepEqual(plain(storage.loadTemplates(denied)), []);
  assert.doesNotThrow(() => storage.clearDraft(denied));
  assert.equal(storage.saveExampleOverrides({}, denied), false);
  assert.deepEqual(plain(storage.loadExampleOverrides(denied)), {});
});

test("example editing is offered only when the builder runs locally", () => {
  for (const host of ["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0", "builder.localhost", ""]) {
    assert.equal(storage.isLocalPreview(host), true, host);
  }
  for (const host of ["jakarl-tools.github.io", "example.com", "192.168.1.20"]) {
    assert.equal(storage.isLocalPreview(host), false, host);
  }
});

test("local example overrides survive a reload and never touch the shipped list", () => {
  const store = fakeStorage();
  assert.deepEqual(plain(storage.loadExampleOverrides(store)), {});

  const edited = { ...defaultState, accentColor: "#00ff88", titleSize: 64 };
  assert.equal(storage.saveExampleOverrides({ afterhours: edited }, store), true);
  const restored = storage.loadExampleOverrides(store);
  assert.equal(restored.afterhours.accentColor, "#00ff88");
  assert.equal(restored.afterhours.titleSize, 64);

  // Dropping the override brings the shipped design back.
  assert.equal(storage.saveExampleOverrides({}, store), true);
  assert.deepEqual(plain(storage.loadExampleOverrides(store)), {});

  store.setItem(storage.EXAMPLES_KEY, '{"afterhours":5}');
  assert.deepEqual(plain(storage.loadExampleOverrides(store)), {});
});

test("examples are complete, valid and cannot be modified by using them", () => {
  assert.equal(EXAMPLES.length, 3);
  for (const example of EXAMPLES) {
    assert.ok(example.name.length > 0);
    assert.ok(example.tagline.length > 0);

    // A template is stored as JSON, so a round-trip must not change it.
    const applied = storage.coerceState(example.state);
    assert.deepEqual(plain(applied), plain(example.state));

    applied.accentColor = "#000000";
    applied.shownFields.title = false;
    assert.notEqual(example.state.accentColor, "#000000");
    assert.equal(example.state.shownFields.title, true);
  }
});
