import type { BuilderState, CassetteArt, CassetteLengthSide, OverlayTheme } from "../data/presets";
import { Pills, Section, Slider, Switch } from "./ui";
import { AnimationPanel } from "./AnimationPanel";

type LabelOrder = "artist-top" | "title-top";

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
 * Specialised themes. Each one replaces the whole overlay composition and
 * carries its own options, so the card panels are hidden while one is active;
 * everything the theme writes is switched on here rather than in Card content.
 */
export function ThemesPanel({
  state,
  onPatch,
  onChangeShown,
}: {
  state: BuilderState;
  onPatch: (patch: Partial<BuilderState>) => void;
  onChangeShown: (token: string, on: boolean) => void;
}) {
  const cassette = state.overlayTheme === "cassette";
  const order: LabelOrder = state.cassetteTitleTop ? "title-top" : "artist-top";
  const lines = [
    state.shownFields.title && "title",
    state.shownFields.artist && "artist",
    state.shownFields.length && "time",
  ].filter(Boolean) as string[];

  return (
    <div>
      <Section
        title="Overlay layout"
        hint="The classic card, or a themed replacement for it"
        summary={cassette ? "Cassette" : "Classic card"}
        defaultOpen
      >
        <Pills<OverlayTheme>
          value={state.overlayTheme}
          cols={2}
          onChange={(overlayTheme) =>
            onPatch(
              overlayTheme === "cassette"
                // The running time is part of the theme, so bring it in with it.
                ? { overlayTheme, shownFields: { ...state.shownFields, length: true } }
                : { overlayTheme }
            )
          }
          options={[
            { value: "classic", label: "Classic card", title: "Artwork and text stack" },
            { value: "cassette", label: "Cassette", title: "Blank tape with a handwritten label" },
          ]}
        />
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          {cassette
            ? "The tape replaces the card, so the card panels are hidden while it is active. Everything the tape writes is set below."
            : "Artwork and the text stack, built from every other section in this rail."}
        </p>
      </Section>

      {cassette && (
        <>
          <Section
            title="Cassette label"
            hint="What is written where, and how the tape sits"
            summary={`${lines.join(", ")} · ${order === "artist-top" ? "artist on top" : "title on top"} · time ${state.cassetteLengthSide}`}
            defaultOpen
          >
            <div role="group" aria-label="Cassette artwork" className="mb-4">
              <p className="mb-1.5 text-[11px] uppercase tracking-wide text-slate-500">Artwork</p>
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
            </div>

            <p className="mb-1 text-[11px] uppercase tracking-wide text-slate-500">Label lines</p>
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

            <div className="mt-4 flex items-center justify-between gap-3">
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

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/5 pt-3">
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

            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Gochi Hand writes the label, matching the tape&apos;s texta look. Nothing here touches
              the classic card, so switching back leaves it exactly as it was.
            </p>
          </Section>
          <AnimationPanel
            value={state.animation}
            onChange={(animation) => onPatch({ animation })}
            singleUnit
          />
        </>
      )}
    </div>
  );
}