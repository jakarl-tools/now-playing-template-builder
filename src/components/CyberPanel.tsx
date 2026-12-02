import { CYBER_DEFAULTS, type BuilderState, type CyberCorner } from "../data/presets";
import { Pills, Section, Slider, Switch } from "./ui";

/**
 * The cyber theme's own options: the neon frame, its decoration and the header
 * and footer text. Layout, type, colours and the fields shown stay in the card
 * panels, because cyber lays out the same artwork and text.
 */
export function CyberPanel({
  state,
  onPatch,
}: {
  state: BuilderState;
  onPatch: (patch: Partial<BuilderState>) => void;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
        <div className="min-w-0">
          <p className="text-[12px] text-slate-200">Cyber defaults</p>
          <p className="text-[11px] text-slate-500">
            Neon palette, artwork left, frame at its standard settings
          </p>
        </div>
        <button
          type="button"
          onClick={() => onPatch(CYBER_DEFAULTS)}
          className="shrink-0 rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-300 transition hover:border-violet-400/50 hover:bg-violet-500/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
        >
          Apply
        </button>
      </div>

      <Section
        title="Frame"
        hint="Neon shell, bloom and the two decoration layers"
        summary={`${state.cyberCorner === "notch" ? "Notched" : "Square"} · glow ${state.cyberGlow} · ${
          Math.round(state.cyberScale * 100)
        }%`}
        defaultOpen
      >
        <div role="group" aria-label="Cyber frame corners">
          <p className="mb-1.5 text-[11px] uppercase tracking-wide text-slate-500">Corners</p>
          <Pills<CyberCorner>
            value={state.cyberCorner}
            cols={2}
            onChange={(cyberCorner) => onPatch({ cyberCorner })}
            options={[
              { value: "notch", label: "Notched" },
              { value: "square", label: "Square" },
            ]}
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[13px] text-slate-400">Overall scale</span>
          <Slider
            min={50}
            max={100}
            value={Math.round(state.cyberScale * 100)}
            suffix="%"
            label="Cyber scale"
            onChange={(size) => onPatch({ cyberScale: size / 100 })}
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[13px] text-slate-400">Glow</span>
          <Slider
            min={0}
            max={3}
            step={0.5}
            value={state.cyberGlow}
            label="Cyber glow"
            onChange={(cyberGlow) => onPatch({ cyberGlow })}
          />
        </div>

        <div className="mt-1 flex items-center justify-between gap-3 border-t border-white/5 pt-3">
          <div className="min-w-0">
            <span className="block text-[13px] text-slate-200">Scanlines</span>
            <span className="block text-[11px] text-slate-500">Faint lines across the panel</span>
          </div>
          <Switch
            on={state.cyberScanlines}
            onChange={(cyberScanlines) => onPatch({ cyberScanlines })}
            label="Cyber scanlines"
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[13px] text-slate-200">Chevrons</span>
            <span className="block text-[11px] text-slate-500">Three marks behind the text</span>
          </div>
          <Switch
            on={state.cyberChevrons}
            onChange={(cyberChevrons) => onPatch({ cyberChevrons })}
            label="Cyber chevrons"
          />
        </div>

      </Section>

      <Section
        title="Header and footer"
        hint="The strip across the top, and the tagline below"
        summary={`${state.cyberHeader ? "Header on" : "No header"} · ${
          state.cyberFooter.trim() ? "tagline set" : "no tagline"
        }`}
        defaultOpen
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[13px] text-slate-200">NOW PLAYING header</span>
            <span className="block text-[11px] text-slate-500">Play mark, label and slashes</span>
          </div>
          <Switch
            on={state.cyberHeader}
            onChange={(cyberHeader) => onPatch({ cyberHeader })}
            label="Cyber header"
          />
        </div>

        <label className="mt-3 block border-t border-white/5 pt-3">
          <span className="mb-1.5 block text-[11px] uppercase tracking-wide text-slate-500">
            Footer tagline
          </span>
          <input
            value={state.cyberFooter}
            maxLength={48}
            spellCheck={false}
            aria-label="Cyber footer tagline"
            onChange={(event) => onPatch({ cyberFooter: event.target.value })}
            className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[12px] text-white outline-none placeholder:text-slate-600 focus:border-violet-500/60"
          />
          <span className="mt-1 block text-[11px] text-slate-500">Empty hides the line.</span>
        </label>
      </Section>

      <Section
        title="Layout, type and colour"
        hint="Cyber borrows these from the card panels"
        summary="Appearance, Typography, Card content"
      >
        <p className="text-[11px] leading-relaxed text-slate-400">
          <strong className="text-slate-200">Appearance → Colours</strong> is the neon palette: the
          title and frame take the title text colour, the artist and slashes the detail colour, and
          the bloom the accent. <strong className="text-slate-200">Layout</strong> puts the artwork
          left, right, top or bottom, sizes it and justifies the text;{" "}
          <strong className="text-slate-200">Typography</strong> sets the sizes and{" "}
          <strong className="text-slate-200">Card content</strong> picks the fields. The card plate
          backgrounds are not drawn here, so that panel is hidden.
        </p>
      </Section>
    </div>
  );
}
