import { resolveAnimationSettings } from "../data/animations";
import { PLACEHOLDERS } from "../data/placeholders";
import { defaultState, type BuilderState } from "../data/presets";
import { resolveSurfaceEffects } from "../data/surfaces";

/**
 * Everything the builder remembers lives in this browser's localStorage: the
 * current draft and up to three named templates. Nothing is uploaded, so there
 * is no account, no sync between devices and no per-user tracking.
 *
 * Every read goes through `coerceState`, so an older draft, a hand-edited value
 * or a half-written entry can never leave the panels holding broken data. An
 * unreadable blob is deleted and the builder starts from the defaults instead.
 */

export const MAX_TEMPLATES = 3;
export const DRAFT_KEY = "np-builder.draft.v1";
export const TEMPLATES_KEY = "np-builder.templates.v1";
export const EXAMPLES_KEY = "np-builder.examples.v1";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface SavedTemplate {
  name: string;
  state: BuilderState;
}

/** Values each enum-like field may hold; anything else falls back to the default. */
const ENUMS: Record<string, readonly string[]> = {
  fontMode: ["preset", "google", "custom"],
  artPosition: ["left", "right", "top", "bottom"],
  artAlignY: ["top", "center", "bottom"],
  artAlignX: ["left", "center", "right"],
  artworkShape: ["square", "rounded", "circle"],
  cardCorner: ["rounded", "square"],
  cardWidthMode: ["auto", "max", "fixed"],
  titleBgCorner: ["rounded", "square"],
  artistBgCorner: ["rounded", "square"],
  artStyle: ["sleeve", "vinyl"],
  align: ["left", "center", "right"],
  titleVariant: ["regular", "italic", "uppercase"],
  artistVariant: ["regular", "italic", "uppercase"],
  ratingStyle: ["numeric", "stars"],
  livePlacement: ["nested", "above"],
  spectrumStyle: ["bottom", "center"],
  cardPulseDirection: ["cw", "ccw"],
  overlayTheme: ["classic", "cassette", "cyber"],
  cyberCorner: ["notch", "square"],
  cassetteLengthSide: ["left", "right"],
  cassetteArt: ["tape-1", "tape-2", "tape-3", "tape-4", "tape-5"],

};

let cached: StorageLike | null | undefined;

function probe(): StorageLike | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const key = "__np-builder-probe__";
    window.localStorage.setItem(key, "1");
    window.localStorage.removeItem(key);
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The real localStorage, or null when the browser blocks or lacks it. */
function store(storage: StorageLike | null | undefined): StorageLike | null {
  if (storage !== undefined) return storage;
  if (cached === undefined) cached = probe();
  return cached;
}

export function storageAvailable(storage?: StorageLike | null): boolean {
  return !!store(storage);
}

function record(value: unknown, fallback: Record<string, boolean>): Record<string, boolean> {
  const out: Record<string, boolean> = { ...fallback };
  if (value && typeof value === "object") {
    for (const key of Object.keys(fallback)) {
      const saved = (value as Record<string, unknown>)[key];
      if (typeof saved === "boolean") out[key] = saved;
    }
  }
  return out;
}

function order(value: unknown, fallback: string[]): string[] {
  const known = PLACEHOLDERS.map((p) => p.token);
  const seen: string[] = [];
  if (Array.isArray(value)) {
    for (const token of value) {
      if (typeof token === "string" && known.includes(token) && !seen.includes(token)) seen.push(token);
    }
  }
  for (const token of fallback) if (!seen.includes(token)) seen.push(token);
  return seen;
}

/** Rebuilds a complete, valid BuilderState from anything saved or pasted in. */
export function coerceState(raw: unknown): BuilderState {
  const out: BuilderState = { ...defaultState };
  if (!raw || typeof raw !== "object") return out;
  const source = raw as Record<string, unknown>;
  const writable = out as unknown as Record<string, unknown>;

  for (const key of Object.keys(defaultState) as (keyof BuilderState)[]) {
    const value = source[key as string];
    if (value === undefined) continue;
    if (key === "titleTracking" || key === "artistTracking") {
      writable[key as string] = typeof value === "number" && Number.isFinite(value) ? value : null;
      continue;
    }
    const fallback = defaultState[key];
    if (typeof fallback === "number") {
      if (typeof value === "number" && Number.isFinite(value)) writable[key as string] = value;
    } else if (typeof fallback === "boolean") {
      if (typeof value === "boolean") writable[key as string] = value;
    } else if (typeof fallback === "string") {
      if (typeof value !== "string") continue;
      const allowed = ENUMS[key as string];
      writable[key as string] = allowed && !allowed.includes(value) ? fallback : value;
    }
  }

  out.animation = resolveAnimationSettings(source.animation as never);
  out.cardEffects = resolveSurfaceEffects(source.cardEffects as never, "card");
  out.titleBgEffects = resolveSurfaceEffects(source.titleBgEffects as never, "title");
  out.artistBgEffects = resolveSurfaceEffects(source.artistBgEffects as never, "artist");
  out.shownFields = record(source.shownFields, defaultState.shownFields);
  out.chipFields = record(source.chipFields, defaultState.chipFields);
  out.fieldOrder = order(source.fieldOrder, defaultState.fieldOrder);

  return out;
}

/** Reads JSON, deleting anything unreadable so the failure cannot repeat. */
function read(storage: StorageLike | null, key: string): unknown {
  if (!storage) return null;
  try {
    const text = storage.getItem(key);
    if (!text) return null;
    return JSON.parse(text) as unknown;
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      /* nothing more this browser will let us do */
    }
    return null;
  }
}

export function loadDraft(storage?: StorageLike | null): BuilderState | null {
  const blob = read(store(storage), DRAFT_KEY);
  if (!blob || typeof blob !== "object") return null;
  return coerceState(blob);
}

export function saveDraft(state: BuilderState, storage?: StorageLike | null): boolean {
  const target = store(storage);
  if (!target) return false;
  try {
    target.setItem(DRAFT_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(storage?: StorageLike | null): void {
  try {
    store(storage)?.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

/** Slots are positional: a broken or empty entry leaves its slot empty. */
export function loadTemplates(storage?: StorageLike | null): (SavedTemplate | undefined)[] {
  const blob = read(store(storage), TEMPLATES_KEY);
  if (!Array.isArray(blob)) return [];

  const list: (SavedTemplate | undefined)[] = [];
  blob.slice(0, MAX_TEMPLATES).forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const item = entry as Record<string, unknown>;
    if (!item.state || typeof item.state !== "object") return;
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 32) : "";
    list[index] = { name: name || `Template ${index + 1}`, state: coerceState(item.state) };
  });
  return list;
}

export function saveTemplates(
  list: (SavedTemplate | undefined)[],
  storage?: StorageLike | null
): boolean {
  const target = store(storage);
  if (!target) return false;
  try {
    target.setItem(TEMPLATES_KEY, JSON.stringify(list.slice(0, MAX_TEMPLATES)));
    return true;
  } catch {
    return false;
  }
}

/**
 * True when the builder is being served from this machine (npm run dev, npm
 * run preview, a file:// copy or a LAN loopback). Editing the bundled examples
 * is offered only here; the deployed page stays read-only for every visitor.
 */
export function isLocalPreview(hostname?: string): boolean {
  const host = hostname ?? (typeof location === "undefined" ? "" : location.hostname);
  if (!host) return true;
  return host === "localhost" || host === "127.0.0.1" || host === "::1" ||
    host === "[::1]" || host === "0.0.0.0" || host.endsWith(".localhost");
}

/** Locally saved versions of the bundled examples, keyed by example id. */
export function loadExampleOverrides(storage?: StorageLike | null): Record<string, BuilderState> {
  const blob = read(store(storage), EXAMPLES_KEY);
  const out: Record<string, BuilderState> = {};
  if (!blob || typeof blob !== "object" || Array.isArray(blob)) return out;
  for (const [id, value] of Object.entries(blob as Record<string, unknown>)) {
    if (value && typeof value === "object") out[id] = coerceState(value);
  }
  return out;
}

export function saveExampleOverrides(
  overrides: Record<string, BuilderState>,
  storage?: StorageLike | null
): boolean {
  const target = store(storage);
  if (!target) return false;
  try {
    target.setItem(EXAMPLES_KEY, JSON.stringify(overrides));
    return true;
  } catch {
    return false;
  }
}
