import { useState } from "react";
import type { ExampleTemplate } from "../data/examples";
import type { BuilderState } from "../data/presets";
import { MAX_TEMPLATES, type SavedTemplate } from "../lib/storage";
import { Section } from "./ui";

const BUTTON =
  "rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-300 transition hover:border-violet-400/50 hover:bg-violet-500/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400";

const BADGE = "shrink-0 rounded px-1.5 py-0.5 text-[9px] uppercase tracking-wide";

export function TemplatesPanel({
  templates,
  examples,
  editedExamples,
  canEditExamples,
  canStore,
  notice,
  onSaveSlot,
  onDeleteSlot,
  onApply,
  onSaveExample,
  onResetExample,
}: {
  templates: (SavedTemplate | undefined)[];
  examples: ExampleTemplate[];
  /** ids of examples that have a version saved in this browser */
  editedExamples: string[];
  /** true only while the builder is served on this machine */
  canEditExamples: boolean;
  canStore: boolean;
  notice: string | null;
  onSaveSlot: (index: number, name: string) => void;
  onDeleteSlot: (index: number) => void;
  onApply: (state: BuilderState) => void;
  onSaveExample: (id: string) => void;
  onResetExample: (id: string) => void;
}) {
  // Names are edited locally, so typing never rewrites storage until Save is hit.
  const [names, setNames] = useState<string[]>(() =>
    Array.from({ length: MAX_TEMPLATES }, (_, index) => templates[index]?.name ?? `Template ${index + 1}`)
  );

  const setName = (index: number, value: string) =>
    setNames((current) => current.map((name, at) => (at === index ? value : name)));

  return (
    <div>
      <Section
        title="Examples"
        hint={canEditExamples ? "Editable here because the builder is running locally" : "Read-only starting points from the author"}
        summary={`${examples.length} examples${canEditExamples ? " · editable locally" : ""}`}
        defaultOpen
      >
        <div className="divide-y divide-white/5">
          {examples.map((example) => {
            const edited = editedExamples.includes(example.id);
            return (
              <div key={example.id} className="flex items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1 truncate text-[13px] text-slate-200">
                  {example.name}
                </span>
                {edited && (
                  <span className={`${BADGE} bg-emerald-500/20 text-emerald-300`}>updated</span>
                )}
                <span className="flex shrink-0 items-center gap-1">
                  {canEditExamples && (
                    <>
                      <button
                        type="button"
                        className={BUTTON}
                        title={`Save the current design into ${example.name}`}
                        onClick={() => onSaveExample(example.id)}
                      >
                        Save
                      </button>
                      {edited && (
                        <button
                          type="button"
                          className={BUTTON}
                          title={`Restore the shipped ${example.name}`}
                          onClick={() => onResetExample(example.id)}
                        >
                          Reset
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className={BUTTON}
                    title={`Load ${example.name}`}
                    onClick={() => onApply(example.state)}
                  >
                    Use
                  </button>
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          {canEditExamples
            ? "Save writes the current design into an example. It stays in this browser until it is baked into src/data/examples.ts."
            : "Load one, change anything, then copy or download your own HTML. Examples cannot be overwritten."}
        </p>
      </Section>

      <Section
        title="Your templates"
        hint="Three slots, saved in this browser"
        summary={`${templates.filter(Boolean).length} of ${MAX_TEMPLATES} slots used`}
        defaultOpen
      >
        <div className="space-y-2">
          {Array.from({ length: MAX_TEMPLATES }, (_, index) => {
            const slot = templates[index];
            return (
              <div key={index} className="space-y-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Slot {index + 1}
                  </span>
                  <span className="text-[10px] text-slate-500">{slot ? "saved" : "empty"}</span>
                </div>
                <input
                  value={names[index]}
                  spellCheck={false}
                  aria-label={`Template ${index + 1} name`}
                  onChange={(event) => setName(index, event.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[12px] text-white outline-none placeholder:text-slate-600 focus:border-violet-500/60"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={BUTTON} onClick={() => onSaveSlot(index, names[index])}>
                    Save current design
                  </button>
                  {slot && (
                    <button type="button" className={BUTTON} onClick={() => onApply(slot.state)}>
                      Load
                    </button>
                  )}
                  {slot && (
                    <button type="button" className={BUTTON} onClick={() => onDeleteSlot(index)}>
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <p className="text-[11px] leading-relaxed text-slate-500">
            Save replaces that slot with the design you are looking at now. Loading only copies it into
            the editor — exporting or loading never changes a slot.
          </p>
        </div>
      </Section>

      <Section
        title="Where this is saved"
        hint="Browser storage, not an account"
        summary={canStore ? "In this browser only" : "Saving unavailable"}
      >
        <div className="space-y-2 text-[11px] leading-relaxed text-slate-400">
          <p>
            Your current design is saved automatically in this browser, so a reload or a crash does not
            lose it. The three template slots use the same storage.
          </p>
          <p>
            It is <strong className="text-slate-200">local to this browser and this device</strong>.
            Nothing is uploaded, there is no account, and no template is shared between visitors.
            Clearing site data removes the draft, the slots and any local example edits.
          </p>
          {!canStore && (
            <p className="text-amber-200">
              This browser refused local storage (private mode or blocked site data), so nothing is
              being saved. Export before closing the tab.
            </p>
          )}
          {notice && <p className="text-amber-200">{notice}</p>}
        </div>
      </Section>
    </div>
  );
}