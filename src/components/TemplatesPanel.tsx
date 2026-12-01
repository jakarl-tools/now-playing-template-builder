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
        <div className="space-y-2">
          {examples.map((example) => {
            const edited = editedExamples.includes(example.id);
            return (
              <div key={example.id} className="space-y-1.5 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-slate-100">{example.name}</p>
                    <p className="text-[11px] leading-relaxed text-slate-500">{example.tagline}</p>
                  </div>
                  <span
                    className={`${BADGE} ${
                      edited
                        ? "bg-emerald-500/20 text-emerald-300"
                        : canEditExamples
                          ? "bg-violet-500/20 text-violet-200"
                          : "bg-white/10 text-slate-400"
                    }`}
                  >
                    {edited ? "updated locally" : canEditExamples ? "editable" : "read-only"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={BUTTON} onClick={() => onApply(example.state)}>
                    Use this example
                  </button>
                  {canEditExamples && (
                    <>
                      <button type="button" className={BUTTON} onClick={() => onSaveExample(example.id)}>
                        Update with current design
                      </button>
                      {edited && (
                        <button type="button" className={BUTTON} onClick={() => onResetExample(example.id)}>
                          Reset to shipped
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
          <p className="text-[11px] leading-relaxed text-slate-500">
            {canEditExamples
              ? "Your edits stay in this browser; the deployed page keeps shipping the original design until it is baked into src/data/examples.ts. Reset to shipped brings the original back."
              : "Examples ship with the app: load one, change anything you like, then copy or download your own HTML. Nothing you do here can overwrite them."}
          </p>
        </div>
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