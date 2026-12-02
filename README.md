# Now Playing Custom Theme Builder

A browser-only builder that generates a single self-contained `custom_html_template.html`
for [Now Playing](https://www.triode.app/)'s **Custom HTML** theme slot — the overlay you put
in an OBS browser source.

- **Live builder:** <https://jakarl-tools.github.io/now-playing-template-builder/>
- **Repository:** <https://github.com/jakarl-tools/now-playing-template-builder>

## What it does

You set colours, typography, layout, the fields that show on the card and how they animate.
The app paints the result in a live preview that runs the **real** generated theme (same
runtime, sample track), then exports one `.html` file containing all markup, CSS and JS.

- Nothing is sent anywhere. The current design and up to three templates are saved in this
  browser's `localStorage` (see [Where your work is saved](#where-your-work-is-saved)).
- The exported file is self-contained (~40 KB). Only a Google/custom font adds a
  `fonts.googleapis.com` (or your own) `@import`.

## Requirements

| Where | Needs |
| --- | --- |
| Building locally | Node **20.19+** or **22.12+** (Vite 7) and npm |
| Builder UI | Any current Chrome, Edge or Firefox |
| Overlay in OBS | **OBS 31 or newer** recommended (CEF 127). OBS 33 ships CEF 150. The generated CSS uses `color-mix()`, so OBS 30 and older (Chromium 103) drop chip borders, the star bar's grey base and the border pulse. |

## Quick start

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

## Using the builder

1. **Theme** — the switcher pinned at the top of the rail picks the composition, because it
   decides which panels exist. **Classic card** is the artwork-and-text stack the other panels
   describe; **Cassette** replaces it with a blank tape whose label is written in Gochi Hand:
   the artist and title take the top and bottom lines (in either order), the running time
   shares the bottom line at whichever end you pick, and a long artist or title shrinks to stay
   on the label rather than running off it. Its own **Tape** panel leads the rail, straight under
   the theme switcher. It sets the artwork, the label
   lines and order, the running time side, the tape's size (10–100%), the pen colour and the
   optional torn **Now Playing sticker**, lettered in that same pen colour. The card panels
   stay listed but disabled while the cassette is active. **Cyber** lays the same artwork,
   title, artist and chips out in a neon frame: the card's Layout, Typography, Card content
   and Colours panels drive it (art side, sizes, justification, the neon palette), while its
   own **Cyber** panel sets the overall scale, the frame's corners, glow, scanlines,
   chevrons, the NOW PLAYING header and the footer tagline.
2. **Card content** — switch each field on or off, choose chip or plain text, arrange the order
   and pick how the rating renders (numeric or five stars).
3. **Appearance** — four colours, the card's width (hug the content, a maximum, or a fixed
   width that keeps the same footprint on every track), the full-card / title / artist plates
   (fill, transparency, corners, border, glow, drop shadow, optional border pulse), layout
   (artwork position, shape, sleeve or vinyl, divider, text justification) and the decorative
   spectrum wave.
4. **Animations** — entrance and exit effect, direction, duration, staging and the track-change
   transition, whether the overlay is the card or the tape.
5. **Typography** — preset, Google or custom fonts, plus size, weight, tracking and case for
   the title, artist and detail text. The title's line budget (1–3 lines) decides where a
   long title ends in an ellipsis; the artist line is always one line, ellipsised to fit.
   An overall scale (50–150%) zooms the whole card — type, padding, art and wave —
   while the width fields keep their card-px meaning: 520px at 70% draws 364px.
6. **Templates** — four read-only examples and three slots saved in this browser, first in the rail
   under the theme switcher and only while the classic card is active. Each example is one compact row: **Use** loads it, and a
   local build (`npm run dev`, `npm run preview`, a `file://` copy) adds **Save** and **Reset**
   so you can author the examples on your own machine.
7. **Live Preview** — `Backdrop` switches the canvas behind the overlay between dark, white and
   a transparency checker (view-only: the export stays transparent for OBS). `Show`, `Hide` and
   `Replay Cycle` call the same `onShow` / `onHide` /
   track-change path Now Playing uses. `HTML Source` shows the exact bytes you export; the copy
   and download buttons both produce `custom_html_template.html`.


## Installing the theme

1. In Now Playing, open the app settings folder — it ships a read-only
   `custom_html_template.html` starter. Never edit it in place.
2. Download (or copy) this builder's output and use the same filename.
3. Now Playing → **Settings → Theme editor → Custom HTML** (Pro) → **Select HTML file**.
4. Use the app's test-track buttons and check the artwork appears.
5. In OBS add a **Browser Source** pointing at the overlay URL (usually
   `http://localhost:9000`; the port is shown at the bottom of the Now Playing window).

Enable Now Playing's **Hide After** setting if you want the theme's exit animation to play
automatically between tracks.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Single-file build → `dist/index.html` |
| `npm run preview` | Serve the built file at <http://localhost:4173> |
| `npm test` | Unit tests for the generator and the two embedded runtimes (~1 s) |
| `npm run typecheck` | `tsc --noEmit` over `src/` |

`npm run build` does not typecheck on its own; CI runs `npm run typecheck` before it builds,
so a type error blocks a deploy. The suite is local only — CI does not run it.

## Project layout

```
src/
  App.tsx                 shell, tabs, theme state
  components/             one panel per tab + shared UI primitives
  data/presets.ts         BuilderState, defaults, fonts
  data/placeholders.ts    Now Playing track fields and their samples
  data/animations.ts      entrance/exit settings, reverse-exit resolution
  data/surfaces.ts        background plate effects with defaults
  data/examples.ts        the four read-only example themes
  lib/makeTemplate.ts     the generator: CSS vars, markup, runtime, document
  lib/overlayMotion.js    entrance/exit runtime, inlined into the export
  assets/example-artwork.webp  cover shown in the builder's own preview (inlined at build time)
  lib/overlaySpectrum.js  spectrum runtime, inlined only when enabled
  lib/storage.ts          draft autosave + template slots, with validated reads
  assets/cassette-*.webp  tapes, the shared hub sprites and the pack masks (generated, see below)
tests/                    node:test suites — local only, run with `npm test`
```

## Rebuilding the cassette artwork

Each cassette drawing is `theme-pics/cassette-<design>-blank.png`, and every one in that
folder is offered in the builder. Everything else about them is derived, and one command
redoes the derivation:

```bash
npm run assets:cassette                       # every design
python tools/build-cassette-assets.py --design 2   # just one
```

| Output | What it is |
| --- | --- |
| `cassette-<design>-blank.webp` | the tape: printed hub erased out to its own pale ring, and the pale stretch between the packs left at 45 % |
| `cassette-<design>-tape-mask.webp` | alpha mask of the two brown packs, so the moving highlight only lights tape |
| `cassette-hub-{l,r}.webp` | the hub every tape spins, one square per side, cropped from cassette 5's drawing with its middle cut out so the gear centre is a hole |
| `cassette-<design>-geometry.ts` | hub centres and sizes, the window, the highlight discs, the label box with its three rows, the handwriting sizes, the drawing's left and top margins, and its shape |

The hub is a drawing's own, not a lookalike: cassette 5's is cropped as a square sprite and
its middle emptied along the rim's inner edge, so the pale ring and the black teeth are
exactly as drawn and the gear centre is a hole. Every tape spins that one sprite at its own
hub size, so all five reels read the same.

`makeTemplate.ts` interpolates that last file straight into the cassette stylesheet, so a
redraw needs no CSS edits: the reels, the window, the highlight, the label box and the
handwriting all follow it. The label is the drawing's light face plate, whatever colour it is
(white paper on one, a printed cream-and-red face on another); its three rows come from where
that plate is interrupted by the dark block holding the reels, and the type is a share of the
band it sits in (`TYPE_OF_ROW` in the script, in the order artist, title, running time).

It does need the usual cassette layout: two round rims either side of a window holding the
tape packs. The rims are found by following their dark-to-light edge and fitting a trimmed
circle, which survives a scruffy drawing; if it can't settle, give it the centres:

```bash
python tools/build-cassette-assets.py --design 1 --left 418,462 --right 1097,461
```

Python with Pillow and numpy (`pip install pillow numpy`) is the only requirement. The
generated files are committed, so building and deploying never need Python.

## The generated theme's contract

Now Playing injects jQuery + socket.io into `<head>` when it serves the file and calls, on the
window:

- `onTrackUpdate(track)` — every track change, after the configured delay
- `onHide()` / `onShow()` — the **Hide After** setting

There is **no** `{{ token }}` substitution; the theme paints the track object itself. Fields
read: `title`, `artist`, `label`, `comment`, `remix` (falls back to `remixer` / `remixedBy` /
`mix`), `bpm`, `key`, `rating` (normalised to 5) and `length` (seconds, milliseconds or an
already formatted `m:ss`). Empty or missing fields hide their element, so optional tags never
leave gaps or stray separators. The overlay stays invisible until the first track arrives, and
reduced-motion preferences are respected.

## Where your work is saved

| What | Stored in | Survives |
| --- | --- | --- |
| Current draft | `localStorage` → `np-builder.draft.v1` | reloads and crashes; gone when site data is cleared |
| Up to 3 templates | `localStorage` → `np-builder.templates.v1` | same |
| Local example edits | `localStorage` → `np-builder.examples.v1` | local builds only; the deployed page ignores them |
| The 3 examples | compiled into `src/data/examples.ts` | always; read-only unless the builder is local |

Nothing is uploaded and there is no account, so saved slots are private to the browser that
made them. Two visitors see independent slots, the same person on a second device starts
empty, and unreadable or outdated saved data is dropped on load instead of breaking the panels.

## Deploying

Pushing to `main` of **jakarl-tools/now-playing-template-builder** runs
`.github/workflows/deploy.yml`, which typechecks, then builds and publishes `dist/index.html` to GitHub Pages
(~30 s). That repository is the only deploy target; its Pages source is **GitHub Actions**.

To confirm a deploy landed, check that the response's `Last-Modified` moved:

```bash
curl -sI https://jakarl-tools.github.io/now-playing-template-builder/ | grep -i last-modified
```

See `DEPLOY.md` for the one-time setup and the Netlify/Vercel alternatives.

## Notes and limits

- The design autosaves to this browser and can be kept in three named slots. **Reset** clears the
  draft; saved slots are untouched. Export anything you want to keep outside this browser.
- The preview reloads its iframe only for structural changes (artwork position, field order,
  chips vs text, plates, spectrum, vinyl, motion settings). Colour, size and effect tweaks are
  patched into the running frame as CSS variables, so they do not replay the entrance.
- The spectrum is decorative motion, not audio analysis — it needs no microphone.
- `dist/` is generated by CI and never committed.
