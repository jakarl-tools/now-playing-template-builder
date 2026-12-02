import type { BuilderState, CassetteArt, CassetteLengthSide } from "../data/presets";
import { Pills, Section, Slider, Switch } from "./ui";

type LabelOrder = "artist-top" | "title-top";

const ART_LABELS: Record<CassetteArt, string> = {
  "tape-1": "White label",
  "tape-2": "Colour face",
  "tape-3": "Neon",
  "tape-4": "Sunset",
  "tape-5": "Rainbow",
};

/** One of the three label lines, switched on and off like a card field. */
function LineSwitch({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <span className="block text-[13px] text-slate-200">{label}</span>
        <span className="block text-[11px] text-slate-500">{hint}</span>
      </div>
      <Switch on={on} onChange={onChange} label={`Show ${label.toLowerCase()}`} />
    </div>
  );
}

/** Pen colour for the handwritten label, matching the colour fields elsewhere. */
function InkField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-2">
      <span className="text-[13px] text-slate-300">Pen colour</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[11px] uppercase text-slate-500">{value}</span>
        <span
          className="relative h-7 w-9 overflow-hidden rounded-md border border-white/15 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-violet-400"
          style={{ backgroundColor: value }}
        >
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="absolute -inset-2 h-12 w-14 cursor-pointer opacity-0"
            aria-label="Cassette pen colour"
          />
        </span>
      </span>
    </label>
  );
}

/**
 * The cassette theme's own panel. It replaces the card panels while the tape is
 * active: which drawing is used, what is written on its label, and how the tape
 * itself is sized, inked and stickered.
 */
export function TapePanel({
  state,
  onPatch,
  onChangeShown,
}: {
  state: BuilderState;
  onPatch: (patch: Partial<BuilderState>) => void;
  onChangeShown: (token: string, on: boolean) => void;
}) {
  const order: LabelOrder = state.cassetteTitleTop ? "title-top" : "artist-top";
  const lines = [
    state.shownFields.title && "title",
    state.shownFields.artist && "artist",
    state.shownFields.length && "time",
  ].filter(Boolean) as string[];

  return (
    <div>
      <Section
        title="Artwork"
        hint="Which tape drawing the overlay lays down"
        summary={ART_LABELS[state.cassetteArt]}
        defaultOpen
      >
        <Pills<CassetteArt>
          value={state.cassetteArt}
          cols={3}
          onChange={(cassetteArt) => onPatch({ cassetteArt })}
          options={[
            { value: "tape-1", label: "White label", title: "Scuffed tape with a paper label" },
            { value: "tape-2", label: "Colour face", title: "Cream, orange and red printed face" },
            { value: "tape-3", label: "Neon", title: "Cream face with green, pink and cyan stripes" },
            { value: "tape-4", label: "Sunset", title: "Cream and orange face in a purple shell" },
            { value: "tape-5", label: "Rainbow", title: "Cream face with rainbow stripes in a green shell" },
          ]}
        />
      </Section>

      <Section
        title="Label"
        hint="What is written where"
        summary={`${lines.join(", ")} · ${order === "artist-top" ? "artist on top" : "title on top"} · time ${state.cassetteLengthSide}`}
        defaultOpen
      >
        <div className="divide-y divide-white/5">
          <LineSwitch
            label="Artist"
            hint="Top line, unless the order below says otherwise"
            on={!!state.shownFields.artist}
            onChange={(on) => onChangeShown("artist", on)}
          />
          <LineSwitch
            label="Title"
            hint="The other line, in the larger hand"
            on={!!state.shownFields.title}
            onChange={(on) => onChangeShown("title", on)}
          />
          <LineSwitch
            label="Running time"
            hint="Middle of the label, on the side set below"
            on={!!state.shownFields.length}
            onChange={(on) => onChangeShown("length", on)}
          />
        </div>

        <div role="group" aria-label="Cassette label order" className="mt-4">
          <p className="mb-1.5 text-[11px] uppercase tracking-wide text-slate-500">Label order</p>
          <Pills<LabelOrder>
            value={order}
            cols={2}
            onChange={(next) => onPatch({ cassetteTitleTop: next === "title-top" })}
            options={[
              { value: "artist-top", label: "Artist top" },
              { value: "title-top", label: "Title top" },
            ]}
          />
        </div>

        <div role="group" aria-label="Cassette running time" className="mt-4">
          <p className="mb-1.5 text-[11px] uppercase tracking-wide text-slate-500">
            Running time side
          </p>
          <Pills<CassetteLengthSide>
            value={state.cassetteLengthSide}
            cols={2}
            onChange={(cassetteLengthSide) => onPatch({ cassetteLengthSide })}
            options={[
              { value: "left", label: "Left" },
              { value: "right", label: "Right" },
            ]}
          />
        </div>
      </Section>

      <Section
        title="Size and pen"
        hint="How big the tape sits, and what it is written with"
        summary={`${Math.round(state.cassetteScale * 100)}% · ${state.cassetteInk}${state.cassetteSticker ? " · sticker" : ""}`}
        defaultOpen
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-slate-400">Tape size</span>
          <Slider
            min={10}
            max={100}
            value={Math.round(state.cassetteScale * 100)}
            suffix="%"
            label="Tape size"
            onChange={(size) => onPatch({ cassetteScale: size / 100 })}
          />
        </div>

        <InkField value={state.cassetteInk} onChange={(cassetteInk) => onPatch({ cassetteInk })} />

        <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/5 pt-3">
          <div className="min-w-0">
            <span className="block text-[13px] text-slate-200">Now Playing sticker</span>
            <span className="block text-[11px] text-slate-500">
              Torn paper strip stuck on the label&apos;s corner
            </span>
          </div>
          <Switch
            on={state.cassetteSticker}
            onChange={(cassetteSticker) => onPatch({ cassetteSticker })}
            label="Now Playing sticker"
          />
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          Gochi Hand writes the label, matching the tape&apos;s texta look. The sticker and the
          handwriting both use the pen colour. Nothing here touches the classic card, so switching
          back leaves it exactly as it was.
        </p>
      </Section>
    </div>
  );
}
