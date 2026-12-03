import { byToken } from "../data/placeholders";
import { effectiveExit, resolveAnimationSettings } from "../data/animations";
import { resolveSurfaceEffects, type BackgroundSurface, type SurfaceEffects } from "../data/surfaces";
import overlayMotionRuntime from "./overlayMotion.js?raw";
import cassetteHubL from "../assets/cassette-hub-l.webp?inline";
import cassetteHubR from "../assets/cassette-hub-r.webp?inline";
import cassette1Blank from "../assets/cassette-1-blank.webp?inline";
import cassette1Mask from "../assets/cassette-1-tape-mask.webp?inline";
import cassette2Blank from "../assets/cassette-2-blank.webp?inline";
import cassette2Mask from "../assets/cassette-2-tape-mask.webp?inline";
import cassette3Blank from "../assets/cassette-3-blank.webp?inline";
import cassette3Mask from "../assets/cassette-3-tape-mask.webp?inline";
import cassette4Blank from "../assets/cassette-4-blank.webp?inline";
import cassette4Mask from "../assets/cassette-4-tape-mask.webp?inline";
import cassette5Blank from "../assets/cassette-5-blank.webp?inline";
import cassette5Mask from "../assets/cassette-5-tape-mask.webp?inline";
import { CASSETTE_GEOMETRY as CASSETTE_1 } from "../assets/cassette-1-geometry";
import { CASSETTE_GEOMETRY as CASSETTE_2 } from "../assets/cassette-2-geometry";
import { CASSETTE_GEOMETRY as CASSETTE_3 } from "../assets/cassette-3-geometry";
import { CASSETTE_GEOMETRY as CASSETTE_4 } from "../assets/cassette-4-geometry";
import { CASSETTE_GEOMETRY as CASSETTE_5 } from "../assets/cassette-5-geometry";
import exampleArtwork from "../assets/example-artwork.webp?inline";
import overlaySpectrumRuntime from "./overlaySpectrum.js?raw";
import {
  BuilderState,
  fontById,
  FONT_IMPORTS,
  googleFontUrl,
} from "../data/presets";

/**
 * Emits a Now Playing "Custom HTML" theme.
 *
 * The app injects jQuery + socket.io when serving the file and calls
 * `window.onTrackUpdate(track)` on every track change; optional `onHide()` /
 * `onShow()` drive the "Hide After" behaviour. There is no token substitution,
 * so the generated file paints the track object into the DOM itself.
 *
 * Mock mode (live preview) ships the same runtime plus one bootstrap call with
 * a sample track, so the preview exercises the exact production code path.
 */

const UNIT: Record<string, string> = { bpm: "BPM" };

/** Gochi Hand is the cassette label's face: a texta pen, not the overlay font. */
const CASSETTE_FONT_IMPORT =
  "@import url('https://fonts.googleapis.com/css2?family=Gochi+Hand&display=swap');";

/** True when a specialised theme has replaced the classic card composition. */
export function isCassette(state: BuilderState): boolean {
  return state.overlayTheme === "cassette";
}
/** True when the cyber frame has replaced the classic card composition. */
export function isCyber(state: BuilderState): boolean {
  return state.overlayTheme === "cyber";
}

/** Orbitron is the cyber frame's face: a techno display, not the overlay font. */
const CYBER_FONT_IMPORT =
  "@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@500;600;700;800;900&display=swap');";

/** The footer line is free text, so it must never break out of the document. */
function escHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * The cyber theme: the same artwork, title, artist and chips as the card, held
 * in a neon frame with a NOW PLAYING header and a tagline. Layout, type and
 * colours stay the card's own settings, so art side, sizes and justification
 * work exactly as they do there; only the frame is cyber's own.
 */
function cyberBody(state: BuilderState): string {
  const pos = state.artPosition;
  const alignClass =
    state.align === "center" ? " align-center" : state.align === "right" ? " align-right" : "";
  const vecClass = state.align === "center" ? " ctr" : state.align === "right" ? " end" : "";

  const textBlock = `<div class="np-txt${alignClass}${state.showSpectrum ? " has-spectrum" : ""}">${orderedBlocks(
    state
  )}${spectrumBlock(state)}</div>`;
  const art = state.showArtwork
    ? coverBlock(state, "dock--" + pos.charAt(0), pos.charAt(0), pos === "right" ? "l" : "r")
    : "";
  const dir =
    pos === "right" ? "row-reverse" : pos === "top" ? "column" : pos === "bottom" ? "column-reverse" : "row";

  const header = state.cyberHeader
    ? `<div class="np-cyber-head" aria-hidden="true">
      <span class="np-cyber-play"></span>
      <span class="np-cyber-now">Now Playing</span>
      <span class="np-cyber-rule"></span>
      <span class="np-cyber-mark"><i></i><i></i><i></i></span>
    </div>`
    : "";
  const footer = state.cyberFooter.trim()
    ? `<div class="np-cyber-foot" aria-hidden="true">${escHtml(state.cyberFooter.trim())}</div>`
    : "";
  const scan = state.cyberScanlines ? '<span class="np-cyber-scan" aria-hidden="true"></span>' : "";
  const sweep = '<span class="np-cyber-sweep" aria-hidden="true"></span>';
  const chevrons = state.cyberChevrons
    ? '<span class="np-cyber-chevrons" aria-hidden="true"><i></i><i></i><i></i></span>'
    : "";
  return `<div class="np-vec${vecClass} is-hidden" id="np-root">
  <div class="np-cyber-glow">
    <div class="np-cyber-motion" id="np-composition" data-np-motion-backdrop>
      <div class="np-cyber" style="--np-cyber-dir:${dir}">
        ${sweep}${scan}${chevrons}${header}
        <div class="np-cyber-core">${art}${textBlock}</div>
        ${footer}
      </div>
    </div>
  </div>
</div>`;
}

export type CssVars = Record<string, string>;

/* ------------------------------- resolved UI ----------------------------- */

/** The font-family stack actually used, honouring preset / Google / custom. */
export function resolveFontStack(state: BuilderState): string {
  if (state.fontMode === "google" && state.googleFamily.trim()) {
    return `'${state.googleFamily.trim()}', 'Inter', system-ui, sans-serif`;
  }
  if (state.fontMode === "custom" && state.customStack.trim()) {
    return state.customStack.trim();
  }
  return fontById(state.fontId).stack;
}

function hexToRgba(hex: string, alpha: number): string {
  const raw = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(raw)) return `rgba(8,10,16,${alpha})`;
  const n = Number.parseInt(raw, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function surfaceCssVars(surface: BackgroundSurface, value: SurfaceEffects | undefined): CssVars {
  const effects = resolveSurfaceEffects(value, surface);
  // Both are box-shadow layers on the same plate. The glow goes first: the earlier
  // layer paints on top, so the drop shadow stays readable over its own halo.
  const layers: string[] = [];
  if (effects.glowEnabled && effects.glowSize > 0) {
    layers.push(`0 0 ${effects.glowSize}px ${hexToRgba(effects.glowColor, effects.glowOpacity / 100)}`);
  }
  if (effects.shadowEnabled) {
    layers.push(
      `${shadowOffsetX(effects)} ${shadowOffsetY(effects)} ${effects.shadowBlur}px ${hexToRgba(effects.shadowColor, effects.shadowOpacity / 100)}`
    );
  }
  return {
    [`--np-${surface}-border`]: effects.borderEnabled
      ? `${effects.borderWidth}px solid ${hexToRgba(effects.borderColor, effects.borderOpacity / 100)}`
      : "0px solid transparent",
    [`--np-${surface}-shadow`]: layers.length ? layers.join(", ") : "none",
  };
}

/** Horizontal shadow offset in px. 0° = down, 90° = right → uses sin. */
function shadowOffsetX(effects: SurfaceEffects): string {
  const rad = (effects.shadowAngle * Math.PI) / 180;
  return `${Math.round(Math.sin(rad) * effects.shadowDistance * 100) / 100}px`;
}
/** Vertical shadow offset in px. 0° = down, 180° = up → uses cos. */
function shadowOffsetY(effects: SurfaceEffects): string {
  const rad = (effects.shadowAngle * Math.PI) / 180;
  return `${Math.round(Math.cos(rad) * effects.shadowDistance * 100) / 100}px`;
}

/** Card width in px, bounded so a saved or pasted value cannot break the card. */
function cardWidthPx(state: BuilderState): number {
  return Math.round(Math.max(240, Math.min(1200, state.cardWidth || 460)));
}

export function resolveCssVars(state: BuilderState): CssVars {
  const f = { stack: resolveFontStack(state) };

  return {
    ...surfaceCssVars("card", state.cardEffects),
    ...surfaceCssVars("title", state.titleBgEffects),
    ...surfaceCssVars("artist", state.artistBgEffects),
    "--np-text": state.textColor,
    "--np-muted": state.mutedColor,
    "--np-accent": state.accentColor,
    "--np-spectrum-low": shadeHex(state.accentColor, -0.5),
    "--np-spectrum-high": shadeHex(state.accentColor, 0.42),
    "--np-spectrum-height": `${Math.max(16, Math.min(80, state.spectrumHeight || 30))}px`,
    "--np-chip": state.chipColor,
    "--np-card": hexToRgba(state.cardColor, state.cardOpacity / 100),
    "--np-card-pad": `${state.cardPadding}px`,
    // Overall scale: one zoom on the overlay, so every px value inside it
    // (type, padding, art, the wave) shrinks in step. Width fields stay in
    // card px, so they are measured before this scale.
    "--np-scale": (Math.max(40, Math.min(200, state.cardScale || 100)) / 100).toFixed(3),
    "--np-card-radius": state.cardCorner === "square" ? "0px" : "18px",
    // Card width: hug the content, hug up to a cap, or an exact width. Both
    // bounded forms clamp to 100% so the card can never overflow a small source.
    "--np-card-w": state.cardWidthMode === "fixed"
      ? `min(${cardWidthPx(state)}px,100%)` : "fit-content",
    "--np-card-maxw": state.cardWidthMode === "max"
      ? `min(${cardWidthPx(state)}px,100%)` : "100%",
    "--np-title-bg": hexToRgba(state.titleBgColor, state.titleBgOpacity / 100),
    "--np-title-radius": state.titleBgCorner === "square" ? "0px" : "10px",
    "--np-artist-bg": hexToRgba(state.artistBgColor, state.artistBgOpacity / 100),
    "--np-artist-radius": state.artistBgCorner === "square" ? "0px" : "8px",
    "--np-artist-case": state.artistVariant === "uppercase" ? "uppercase" : "none",
    "--np-artist-style": state.artistVariant === "italic" ? "italic" : "normal",
    // Stroke weight is always explicit.
    "--np-title-weight": String(state.titleWeight),
    "--np-artist-weight": String(state.artistWeight),
    // Tracking: an explicit value wins, otherwise the treatment's own default
    // (wide for uppercase artist lines, tight everywhere else).
    "--np-title-spacing": state.titleTracking === null || state.titleTracking === undefined
      ? "-.018em" : `${state.titleTracking}em`,
    "--np-artist-spacing": state.artistTracking === null || state.artistTracking === undefined
      ? (state.artistVariant === "uppercase" ? ".12em" : "-.01em")
      : `${state.artistTracking}em`,
    "--np-font": f.stack,
    "--np-title": `${state.titleSize}px`,
    // Title line budget: a longer title is cut with an ellipsis at the last line.
    "--np-title-lines": String(Math.max(1, Math.min(3, state.titleMaxLines || 2))),
    "--np-artist": `${state.artistSize}px`,
    "--np-meta": `${state.metaSize}px`,
    "--np-radii": state.artworkShape === "circle" ? "50%"
      : state.artworkShape === "square" ? "0px" : `${state.artworkCorner}px`,
    // Divider mirrors the artwork footprint: square bar for square art,
    // pill bar for rounded art or a circular crop.
    "--np-divider-radius": state.artworkShape === "square" ? "0px" : "999px",
    "--np-art-scale": String(state.artworkScale),
    "--np-art-size": "150px",
    "--np-case": state.titleVariant === "uppercase" ? "uppercase" : "none",
    "--np-style": state.titleVariant === "italic" ? "italic" : "normal",
    // Cassette theme: the pen colour and how much of the overlay the tape fills.
    ...(isCassette(state)
      ? {
          "--np-cass-ink": state.cassetteInk,
          "--np-cass-scale": String(Math.min(1, Math.max(0.1, state.cassetteScale || 0.92))),
        }
      : {}),
    ...(isCyber(state)
      ? {
          "--np-cyber-glow": String(Math.max(0, Math.min(3, state.cyberGlow))),
          "--np-cyber-scale": String(Math.min(1, Math.max(0.5, state.cyberScale || 1))),
        }
      : {}),
  };
}

/**
 * The @import / @font-face block that loads the chosen face.
 * - preset  → the bundled Google family for that preset
 * - google  → any family name typed by the user
 * - custom  → either a bare stylesheet URL (wrapped in @import) or raw CSS
 *             such as a full @font-face rule the user pasted in.
 */
export function fontImportFor(state: BuilderState): string {
  if (state.fontMode === "google") {
    const url = googleFontUrl(state.googleFamily, state.googleWeights);
    return url ? `@import url('${url}');` : "";
  }
  if (state.fontMode === "custom") {
    const raw = state.customCss.trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return `@import url('${raw}');`;
    // Raw CSS is embedded in a <style> element, so a pasted closing tag would
    // end the block early and break the exported document.
    return raw.replace(/<\/style/gi, "<\\/style");
  }
  return FONT_IMPORTS[state.fontId] ?? "";
}

/* ------------------------------ markup nuts ------------------------------ */

/** Tokens whose value can be presented as a rounded chip. */
function isChipKind(token: string): boolean {
  const k = byToken(token)?.kind;
  return !!k && k !== "text";
}

/**
 * Whether a token actually renders as a chip. Chip-capable tokens default to
 * chip styling; the user can switch any of them to plain tagline text.
 */
function rendersAsChip(state: BuilderState, token: string): boolean {
  if (!isChipKind(token)) return false;
  return state.chipFields?.[token] !== false;
}

function chipIcon(token: string): string {
  const kind = byToken(token)?.kind;
  if (kind === "bpm")
    return `<svg class="np-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M3 13h3l2.5-7 4 11L15 7l2 6h4"/></svg>`;
  if (kind === "key")
    return `<svg class="np-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 4v9"/><path d="M17 4v2"/><circle cx="7" cy="16" r="3"/><circle cx="17" cy="14" r="3"/></svg>`;
  if (kind === "length")
    return `<svg class="np-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>`;
  if (kind === "rating")
    return `<svg class="np-ico" width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>`;
  return "";
}

const STAR_PATH = "m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z";

/**
 * Five-star rating bar. A grey base row sits underneath a gold row clipped to
 * the rated fraction, so whole and half stars (and anything in between) fill
 * naturally. The inner strip owns the clipping so chip padding never shifts
 * the filled stars away from their grey counterparts.
 */
function ratingStars(withChip: boolean): string {
  const star =
    `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;
  const row = star.repeat(5);
  return `<span class="np-rating${withChip ? " np-chip" : ""}" id="np-rating" data-np-motion role="img" aria-label="Not rated">` +
    `<span class="np-stars" aria-hidden="true">` +
    `<span class="np-stars-base" aria-hidden="true">${row}</span>` +
    `<span class="np-stars-fill" data-np-stars-fill aria-hidden="true">` +
    `<span class="np-stars-fill-inner">${row}</span></span></span></span>`;
}

/**
 * Cover slot. The shipped starter uses the exact `artwork` id.
 * Vinyl mode adds a record that slides out from behind the sleeve and spins,
 * mirroring the community "vinyl" themes — the disc reserves its slide-out
 * space up front so nothing jumps when a track lands.
 */
function coverBlock(
  state: BuilderState,
  roleClass: string,
  pad: string,
  slide: "l" | "r",
  alignClass = ""
): string {
  const img = `<img id="artwork" src="">`;
  if (state.artStyle !== "vinyl") {
    return `<div class="np-dock ${roleClass} ${alignClass}" data-np-motion>
  <div class="np-art pad-${pad}" id="cover">
    ${img}
  </div>
</div>`;
  }
  return `<div class="np-dock ${roleClass} ${alignClass}" data-np-motion>
  <div class="np-vinyl-wrap vinyl-${slide}" id="np-vinyl">
    <div class="np-vinyl-disc">
      <div class="np-vinyl-spin">
        <div class="np-vinyl-label" id="np-vinyl-label"></div>
      </div>
    </div>
    <div class="np-sleeve" id="cover">
      ${img}
    </div>
  </div>
</div>`;
}

function liveRow(state: BuilderState): string {
  if (!state.showBar) return "";
  const above = state.livePlacement === "above" ? " np-live--above" : "";
  return `<div class="np-live${above}" data-np-motion><i></i>NOW PLAYING</div>`;
}

/** The example's spectrum sits below the metadata, not in place of artwork. */
function spectrumBlock(state: BuilderState): string {
  if (!state.showSpectrum) return "";
  // First-paint seed for the ~400px default row: floor((400 + 3) / 7) bars at
  // the fixed 4px + 3px pitch. The runtime re-seats the count to the measured
  // row width immediately, so the seed only needs to avoid a stretched-gap flash.
  const bars = '<span class="np-spectrum-bar"></span>'.repeat(57);
  // "center" only swaps the transform origin, so the runtime stays identical.
  const grow = state.spectrumStyle === "center" ? " np-spectrum-center" : "";
  return `<div class="np-spectrum-row" data-np-motion aria-hidden="true"><div class="np-spectrum${grow}" id="np-spectrum">${bars}</div></div>`;
}

function titleBlock(state: BuilderState, motion = true): string {
  if (!state.shownFields.title) return "";
  const bg = state.showTitleBackground ? " has-bg" : "";
  return `<h1 class="np-title${bg}" id="np-title"${motion ? " data-np-motion" : ""}><span data-np-text></span></h1>`;
}

function artistRow(state: BuilderState, motion = true, combined = false): string {
  if (!state.shownFields.artist) return "";
  // In a combined line the accent dash is dropped — the separator takes its
  // place — and CSS unifies the artist type with the title.
  const dash = state.artistDash && !combined ? '<span class="np-mark"></span>' : "";
  const bg = state.showArtistBackground ? " has-bg" : "";
  const combCls = combined ? " is-combined" : "";
  return `<div class="np-artist-row${bg}${combCls}" id="np-artist"${motion ? " data-np-motion" : ""}>${dash}<h2><span data-np-text></span></h2></div>`;
}

/**
 * Title + artist sharing one baseline-aligned line, separated by an accent
 * rule. The runtime hides the separator whenever either side is empty.
 */
function combinedBlock(state: BuilderState, titleFirst: boolean): string {
  const first = titleFirst ? titleBlock(state, false) : artistRow(state, false, true);
  const second = titleFirst ? artistRow(state, false, true) : titleBlock(state, false);
  return `<div class="np-combined" id="np-combined" data-np-motion>
      ${first}
      <span class="np-combined-sep" aria-hidden="true"></span>
      ${second}
    </div>`;
}

/**
 * Previously played track, styled like the community example themes. The single
 * "artist — title" reading mirrors the current track's order: whichever of the
 * two leads the stacked card (the arranged field order) also leads this line,
 * the same rule the combined title+artist line uses.
 */
function previousBlock(state: BuilderState): string {
  if (!state.showPrevious) return "";
  const idxTitle = state.fieldOrder.indexOf("title");
  const idxArtist = state.fieldOrder.indexOf("artist");
  const titleFirst = idxTitle >= 0 && (idxArtist < 0 || idxTitle < idxArtist);
  const first = titleFirst
    ? "<span data-np-prev-title></span>"
    : "<span data-np-prev-artist></span>";
  const second = titleFirst
    ? "<span data-np-prev-artist></span>"
    : "<span data-np-prev-title></span>";
  return `<div class="np-prev" id="np-prev" data-np-motion aria-live="polite">
      <span class="np-prev-label">Previous</span>
      <span id="np-prev-tune">${first}<i class="np-prev-sep">—</i>${second}</span>
    </div>`;
}

function chipItem(state: BuilderState, token: string): string {
  const p = byToken(token);
  if (!p) return "";
  if (token === "rating" && state.ratingStyle === "stars") return ratingStars(true);
  const unit = UNIT[token] ? `<small>${UNIT[token]}</small>` : "";
  // Rating reads numeric-first: "4 ★".
  if (token === "rating")
    return `<span class="np-chip" id="np-${token}" data-np-motion><span data-np-text></span>${chipIcon(token)}${unit}</span>`;
  return `<span class="np-chip" id="np-${token}" data-np-motion>${chipIcon(token)}<span data-np-text></span>${unit}</span>`;
}

function textMetaItem(state: BuilderState, token: string): string {
  const p = byToken(token);
  if (!p) return "";
  if (token === "rating" && state.ratingStyle === "stars") return ratingStars(false);
  const prefix = token === "label" ? '<em class="np-on">ON</em>' : "";
  // Chip-capable tokens shown as text keep their unit (e.g. "126 BPM").
  const unit = UNIT[token] ? `<small>${UNIT[token]}</small>` : "";
  // Rating reads numeric-first: "4 ★".
  const icon = token === "rating" ? chipIcon(token) : "";
  return `<span class="np-m" id="np-${token}" data-np-motion>${prefix}<b data-np-text></b>${unit}${icon}</span>`;
}

/**
 * Renders every enabled field in the exact order the user arranged them.
 *
 * Title, artist, label, comment and remix each get their own row. Every
 * chip-capable field (BPM, Key, Rating, Length) joins one shared row —
 * whether it renders as a chip or plain text — placed where the first of
 * those fields sits in the order.
 */
function orderedBlocks(state: BuilderState): string {
  const seq = state.fieldOrder.filter((t) => state.shownFields[t]);
  const out: string[] = [];

  const renderItem = (token: string): string =>
    rendersAsChip(state, token) ? chipItem(state, token) : textMetaItem(state, token);

  const group = seq.filter((t) => isChipKind(t));
  let groupEmitted = false;

  // Combine title + artist onto one line when they sit next to each other.
  const idxTitle = seq.indexOf("title");
  const idxArtist = seq.indexOf("artist");
  const combine =
    state.combineTitleArtist &&
    idxTitle >= 0 &&
    idxArtist >= 0 &&
    Math.abs(idxTitle - idxArtist) === 1;
  let combinedEmitted = false;

  for (const token of seq) {
    if (combine && (token === "title" || token === "artist")) {
      if (!combinedEmitted) {
        out.push(combinedBlock(state, idxTitle < idxArtist));
        combinedEmitted = true;
      }
      continue;
    }
    if (token === "title") {
      out.push(titleBlock(state));
    } else if (token === "artist") {
      out.push(artistRow(state));
    } else if (isChipKind(token)) {
      if (!groupEmitted) {
        out.push(`<div class="np-inline">${group.map(renderItem).join("")}</div>`);
        groupEmitted = true;
      }
    } else {
      out.push(`<div class="np-meta-muted">${textMetaItem(state, token)}</div>`);
    }
  }

  out.push(previousBlock(state));

  return out.filter(Boolean).join("\n      ");
}

/* --------------------------------- body ---------------------------------- */

/**
 * The cassette theme: a blank tape fills the overlay and the artist, title and
 * running time are written on its label in Gochi Hand. The label box is a
 * percentage of the artwork, so the handwriting tracks the tape at any size.
 *
 * The ids are the classic ones, so the shipped runtime fills this theme with
 * no extra code: np-title, np-artist and np-length.
 */
function cassetteBody(state: BuilderState): string {
  const art = cassetteArt(state);
  const title = state.shownFields.title
    ? '<span class="np-cass-title" id="np-title" data-np-text></span>'
    : "";
  const artist = state.shownFields.artist
    ? '<span class="np-cass-artist" id="np-artist" data-np-text></span>'
    : "";
  const length = state.shownFields.length
    ? `<span class="np-cass-length np-cass-length--${state.cassetteLengthSide}" id="np-length" data-np-text></span>`
    : "";
  const top = state.cassetteTitleTop ? title : artist;
  const bottom = state.cassetteTitleTop ? artist : title;

  return `<div class="np-vec np-scene is-hidden" id="np-root">
  <div class="np-cass" id="np-composition" data-np-motion-backdrop>
    <img class="np-cass-art" src="${art.blank}" alt="" aria-hidden="true" />
    <span class="np-cass-film" aria-hidden="true">
      <span class="np-cass-coil np-cass-coil--l"></span>
      <span class="np-cass-coil np-cass-coil--r"></span>
    </span>
    <span class="np-cass-reel np-cass-reel--l" aria-hidden="true"></span>
    <span class="np-cass-reel np-cass-reel--r" aria-hidden="true"></span>
    <div class="np-cass-label">
      <div class="np-cass-line">${top}</div>
      <div class="np-cass-window" aria-hidden="true"></div>
      <div class="np-cass-line np-cass-line--bottom">${state.cassetteLengthSide === "left" ? length : ""}${bottom}${state.cassetteLengthSide === "left" ? "" : length}</div>
    </div>
    ${state.cassetteSticker ? '<span class="np-cass-sticker" aria-hidden="true">Now playing</span>' : ""}
  </div>
</div>`;

}

export function bodyHtml(state: BuilderState): string {
  if (isCassette(state)) return cassetteBody(state);
  if (isCyber(state)) return cyberBody(state);
  const pos = state.artPosition;
  const showArt = state.showArtwork;

  // Map text alignment → the classes the stylesheet understands.
  const alignClass =
    state.align === "center" ? " align-center" : state.align === "right" ? " align-right" : "";
  // The .np-vec justifies the whole composition; center/right keeps the block
  // sitting under the chosen edge.
  const vecClass =
    state.align === "center" ? " ctr" : state.align === "right" ? " end" : "";
  const columnAlignClass =
    state.align === "center"
      ? " align-center"
      : state.align === "right"
        ? " align-right"
        : " align-left";

  const panel = state.showCardBackground
    ? ` np-panel${state.cardPulse ? ` np-pulse${state.cardPulseDirection === "ccw" ? " np-pulse--ccw" : ""}` : ""}`
    : "";
  const backdrop = state.showCardBackground
    ? '<div class="np-panel-backdrop" data-np-motion-backdrop aria-hidden="true"></div>'
    : '';

  // "Above" lifts the live indicator out of the card so it reads as its own
  // title; the card then stacks beneath it inside #np-root. Both variants keep
  // data-np-motion so the indicator still takes part in the overlay animation.
  const aboveLive = state.showBar && state.livePlacement === "above";
  const nestedLive = aboveLive ? "" : liveRow(state);

  const textBlock = `
    <div class="np-txt${alignClass}${state.showSpectrum ? " has-spectrum" : ""}">
      ${nestedLive}
      ${orderedBlocks(state)}
      ${spectrumBlock(state)}
    </div>`;

  // The record slides away from the text block: for left artwork it slides
  // right, for right artwork it slides left; for top/bottom it slides right.
  const slide = pos === "right" ? "l" : "r";
  // Vertical alignment for left/right artwork → the row's align-items.
  const rowAlignClass =
    pos === "left" || pos === "right"
      ? " art-y-" + state.artAlignY
      : "";
  // Horizontal alignment for top/bottom artwork → align-self on the dock.
  const dockAlignClass =
    pos === "top" || pos === "bottom" ? " art-x-" + state.artAlignX : "";
  const art = showArt
    ? coverBlock(state, "dock--" + pos.charAt(0), pos.charAt(0), slide, dockAlignClass)
    : "";
  const hasDivider = showArt && state.showArtworkDivider && (pos === "left" || pos === "right");
  const divider = hasDivider
    ? `<div class="np-artwork-divider" data-np-motion aria-hidden="true" style="width:${state.artworkDividerWidth}px;flex-basis:${state.artworkDividerWidth}px"></div>`
    : '';
  const dividerClass = hasDivider ? " has-artwork-divider" : "";

  let composition: string;
  if (!showArt) {
    composition = `<div class="np-center${panel}" id="np-composition">${backdrop}${textBlock}</div>`;
  } else if (pos === "top") {
    composition = `<div class="np-col${columnAlignClass}${panel}" id="np-composition">${backdrop}${art}${textBlock}</div>`;
  } else if (pos === "bottom") {
    composition = `<div class="np-col${columnAlignClass}${panel}" id="np-composition">${backdrop}${textBlock}${art}</div>`;
  } else if (pos === "right") {
    composition = `<div class="np-row rev${rowAlignClass}${dividerClass}${panel}" id="np-composition">${backdrop}${art}${divider}${textBlock}</div>`;
  } else {
    composition = `<div class="np-row${rowAlignClass}${dividerClass}${panel}" id="np-composition">${backdrop}${art}${divider}${textBlock}</div>`;
  }

  // The root starts hidden and is revealed once the first track update arrives.
  const stackClass = aboveLive ? " np-vec--above" : "";
  const outsideLive = aboveLive ? liveRow(state) : "";
  return `<div class="np-vec${vecClass}${stackClass} is-hidden" id="np-root">${outsideLive}${composition}</div>`;
}

/* Every tape the theme offers: the drawings and the numbers measured from them
   by tools/build-cassette-assets.py. A redrawn cassette needs one command rather
   than a hunt through this stylesheet. */
const CASSETTE_ART = {
  "tape-1": {
    blank: cassette1Blank,
    mask: cassette1Mask,
    hubL: cassetteHubL,
    hubR: cassetteHubR,
    geometry: CASSETTE_1,
  },
  "tape-2": {
    blank: cassette2Blank,
    mask: cassette2Mask,
    hubL: cassetteHubL,
    hubR: cassetteHubR,
    geometry: CASSETTE_2,
  },
  "tape-3": {
    blank: cassette3Blank,
    mask: cassette3Mask,
    hubL: cassetteHubL,
    hubR: cassetteHubR,
    geometry: CASSETTE_3,
  },
  "tape-4": {
    blank: cassette4Blank,
    mask: cassette4Mask,
    hubL: cassetteHubL,
    hubR: cassetteHubR,
    geometry: CASSETTE_4,
  },
  "tape-5": {
    blank: cassette5Blank,
    mask: cassette5Mask,
    hubL: cassetteHubL,
    hubR: cassetteHubR,
    geometry: CASSETTE_5,
  },
} as const;

function cassetteArt(state: BuilderState) {
  return CASSETTE_ART[state.cassetteArt] ?? CASSETTE_ART["tape-1"];
}

/** The far edge of a box, as the inset its stylesheet rule wants. */
const inset = (edge: number): string => (100 - edge).toFixed(2);

/* ----------------------- cassette label fitting --------------------------- */

/**
 * Long artist names and titles shrink to stay on the label instead of running
 * off it: each line starts at its designed size and is scaled down (never
 * enlarged) until it fits the room it has, down to a floor that keeps the
 * handwriting legible. Re-runs whenever the runtime rewrites the text, when the
 * web font arrives, and on resize.
 */
function cassetteFit(state: BuilderState): string {
  const { type } = cassetteArt(state).geometry;
  return `
var npCassFitBase = { artist: ${type.artist}, title: ${type.title} };
var npCassFitFloor = { artist: 0.45, title: 0.55 };

function npCassFitLine(el, base, floor) {
  if (!el) return;
  el.style.fontSize = base + 'cqw';
  if (!el.textContent) return;
  var cs = window.getComputedStyle(el);
  var pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  // A line that shares its row (the title, next to the running time) is only
  // given what is left; a centred one may use the whole row.
  var grown = (parseFloat(cs.flexGrow) || 0) > 0;
  var room = (grown ? el.clientWidth : el.parentNode.clientWidth) - pad;
  if (room <= 0) return;
  var was = el.style.whiteSpace;
  el.style.whiteSpace = 'nowrap';
  var natural = el.scrollWidth - pad;
  el.style.whiteSpace = was;
  var ratio = room / natural;
  if (ratio >= 0.999) return; // the designed size already fits, leave it be
  // A hair under the exact fit: sub-pixel rounding must not leave an ellipsis.
  var scale = ratio * 0.99;
  if (scale < floor) scale = floor;
  el.style.fontSize = (base * scale).toFixed(2) + 'cqw';
}

function npCassFit() {
  var label = document.querySelector('.np-cass-label');
  if (!label) return;
  var artist = label.querySelector('.np-cass-artist');
  var title = label.querySelector('.np-cass-title');
  if (artist) npCassFitLine(artist, npCassFitBase.artist, npCassFitFloor.artist);
  if (title) npCassFitLine(title, npCassFitBase.title, npCassFitFloor.title);
}

function npCassFitWatch() {
  var label = document.querySelector('.np-cass-label');
  if (!label) return;
  var queued = false;
  function run() {
    if (queued) return;
    queued = true;
    // A timer rather than rAF: OBS and background tabs can pause animation
    // frames, and the label still has to be fitted before the source is drawn.
    window.setTimeout(function () {
      queued = false;
      npCassFit();
    }, 16);
  }
  npCassFit();
  if (window.MutationObserver) {
    new MutationObserver(run).observe(label, { childList: true, characterData: true, subtree: true });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  window.addEventListener('resize', run);
}
npCassFitWatch();
`;
}

/* ------------------------------- runtime JS ------------------------------ */

/** Mix a hex colour toward black (amt < 0) or white (amt > 0). */
function shadeHex(hex: string, amt: number): string {
  const raw = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(raw)) return hex;
  const n = parseInt(raw, 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const target = amt < 0 ? 0 : 255;
  const t = Math.abs(Math.max(-1, Math.min(1, amt)));
  r = Math.round((target - r) * t + r);
  g = Math.round((target - g) * t + g);
  b = Math.round((target - b) * t + b);
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

/**
 * The cover the builder shows in its own preview, so a fresh visit looks like a
 * real overlay. Inlined at build time (the output stays one self-contained
 * file) and never written into the generated document — Now Playing supplies
 * track.artwork, and the preview receives this one through the live patch.
 * Swap src/assets/example-artwork.webp to change it.
 */
export function mockArtwork(): string {
  return exampleArtwork;
}

function mockPayload(): string {
  const track: Record<string, unknown> = {
    id: "mock-1",
    title: "At Night",
    artist: "Shakedown",
    // Supplied by the builder's live patch (mockArtwork) instead.
    artwork: "",
    label: "Defected Records",
    bpm: 126,
    key: "8A",
    rating: 4,
    length: 485,
    comment: "Peak time weapon",
    remix: "Kid Crème Remix",
  };
  return JSON.stringify(track);
}

/**
 * The script Now Playing requires. Structured to mirror the official starter
 * and known-working community themes exactly:
 *
 *  - ONE top-level <script>, no IIFE wrapper
 *  - onTrackUpdate / onHide / onShow are plain `function` declarations so they
 *    are hoisted globals (Now Playing's injected loader probes for them)
 *  - artwork is revealed on the <img> `load` event, not on src assignment
 *  - console.log(track) so the payload can be inspected in the OBS/browser
 *    console (the tutorial explicitly tells you to check the console)
 */
function runtimeScript(state: BuilderState, mock: boolean): string {
  const resolved = resolveAnimationSettings(state.animation);
  // Bake the effective exit in so the exported theme carries concrete values
  // and never needs to know about the "reverse entrance" mode at runtime.
  // The tape is one object with nothing to stage inside it, so both phases play
  // as a unit whatever the card's sequencing is set to.
  const onePiece = isCassette(state);
  const entrance = onePiece ? { ...resolved.entrance, sequence: "together" as const } : resolved.entrance;
  const exit = onePiece
    ? { ...effectiveExit(resolved), sequence: "together" as const }
    : effectiveExit(resolved);
  const animation = {
    entrance,
    exit,
    animateTrackChanges: resolved.animateTrackChanges,
  };
  return `
<script>
var npHasTrack = false;
var npHiddenByApp = false;
var npLatestTrack = null;
var npRenderedTrack = null;
var npCurrentTrackKey = '';
var npTrackRevision = 0;
var npMotionSettings = ${JSON.stringify(animation)};

function npEl(id) { return document.getElementById(id); }

${isCassette(state) ? cassetteFit(state) : ""}
${overlayMotionRuntime}
${state.showSpectrum ? `
${overlaySpectrumRuntime}
var npSpectrum = npCreateSpectrum({ speed: ${Math.max(0.5, Math.min(2, state.spectrumSpeed || 1))} });
function npSpectrumMotionState(phase) {
  npSpectrum.setVisible(phase !== 'hidden');
  ${mock ? "npPreviewState(phase);" : ""}
}
` : ""}
var npMotion = npCreateMotionController(npMotionSettings, ${state.showSpectrum ? "npSpectrumMotionState" : mock ? "npPreviewState" : "null"});

function npTrackKey(track) {
  return track.id !== undefined && track.id !== null && track.id !== ''
    ? String(track.id)
    : JSON.stringify([track.artist || '', track.title || '']);
}

function npStopVinyl() {
  window.clearTimeout(window.npVinylTimer);
  var vinyl = npEl('np-vinyl');
  if (vinyl) vinyl.classList.remove('show-vinyl');
}

function npShowOverlay() {
  if (!npHasTrack || npHiddenByApp) return Promise.resolve(false);
  npSyncSideArtwork();
  npScheduleSideArtwork();
  var entering = npMotion.state() === 'hidden' || npMotion.state() === 'exiting';
  var shown = npMotion.show();
  if (entering) {
    shown.then(function (completed) {
      if (!completed || npHiddenByApp || npMotion.state() !== 'visible') return;
      var vinyl = npEl('np-vinyl');
      if (vinyl) vinyl.classList.add('show-vinyl');
    });
  }
  return shown;
}

/*
 * Side artwork should begin and end on the same horizontal lines as the full
 * text stack. Measure only .np-txt so changing the artwork size cannot feed
 * back into its own measurement. Stacked/top artwork keeps the normal size.
 */
function npSyncSideArtwork() {
  var root = npEl('np-root');
  var row = root ? root.querySelector('.np-row') : null;
  var text = row ? row.querySelector('.np-txt') : null;
  if (!row || !text) return;
  // Spectrum bars transform within a fixed-height row; measure layout, not motion.
  var height = text.offsetHeight;
  var divider = row.querySelector('.np-artwork-divider');
  if (divider) divider.classList.toggle('np-hide', height <= 0);
  if (height > 0) row.style.setProperty('--np-side-art-size', height + 'px');
}

var npSideArtworkFrame = 0;
function npScheduleSideArtwork() {
  if (npSideArtworkFrame) cancelAnimationFrame(npSideArtworkFrame);
  npSideArtworkFrame = requestAnimationFrame(function () {
    // A second frame catches DOM visibility changes and late font layout.
    npSideArtworkFrame = requestAnimationFrame(function () {
      npSideArtworkFrame = 0;
      npSyncSideArtwork();
    });
  });
}

/* Fills [data-np-text] inside the element and hides it when empty. */
function npSetText(id, value) {
  var node = npEl(id);
  if (!node) return;
  var empty = value === undefined || value === null || String(value).trim() === '';
  node.classList.toggle('np-hide', empty);
  var target = node.querySelector('[data-np-text]') || node;
  target.textContent = empty ? '' : String(value);
}

function npSyncOptionalRows() {
  document.querySelectorAll('.np-inline, .np-meta-muted').forEach(function (row) {
    var visible = Array.prototype.some.call(row.children, function (item) {
      return !item.classList.contains('np-hide');
    });
    row.classList.toggle('np-hide', !visible);
  });
}

function npFmtLength(sec) {
  if (sec === undefined || sec === null || sec === '') return '';

  // Now Playing documents track.length as seconds. Some sources/plugins use
  // duration/durationMs/duration_ms instead, so this formatter is deliberately
  // strict about accepting only duration-like values.
  if (typeof sec === 'string') {
    var raw = sec.trim();
    if (!raw) return '';
    // Already formatted as m:ss / h:mm:ss. Do not convert this to a clock.
    if (/^[0-9]{1,3}:[0-9]{2}(:[0-9]{2})?$/.test(raw)) return raw;
    sec = raw;
  }

  var n = Number(sec);
  if (!isFinite(n) || n <= 0) return '';

  // If the value is clearly milliseconds, convert to seconds. Track durations
  // in seconds are usually < 7200; in ms they are usually > 60000.
  if (n > 60000) n = n / 1000;

  // Ignore timestamp-like numbers. That is not a track duration.
  if (n > 24 * 60 * 60) return '';

  n = Math.max(0, Math.round(n));
  var h = Math.floor(n / 3600);
  var m = Math.floor((n % 3600) / 60);
  var s = n % 60;
  var mm = (h > 0 && m < 10 ? '0' : '') + m;
  var ss = (s < 10 ? '0' : '') + s;
  return h > 0 ? h + ':' + mm + ':' + ss : m + ':' + ss;
}

function npTrackLength(track) {
  if (!track) return '';
  return npFmtLength(
    track.length !== undefined && track.length !== null ? track.length :
    track.duration !== undefined && track.duration !== null ? track.duration :
    track.durationSeconds !== undefined && track.durationSeconds !== null ? track.durationSeconds :
    track.durationMs !== undefined && track.durationMs !== null ? track.durationMs :
    track.duration_ms
  );
}

function npTrackRemix(track) {
  if (!track) return '';
  // ID3 TPE4 ("remixed by") surfaces under different names per source.
  var keys = ['remix', 'remixer', 'remixedBy', 'mix'];
  for (var i = 0; i < keys.length; i++) {
    var v = track[keys[i]];
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return '';
}

function npRatingValue(value) {
  if (value === undefined || value === null) return NaN;
  var m = String(value).match(/-?[0-9]*[.]?[0-9]+/);
  if (!m) return NaN;
  var n = Number(m[0]);
  if (!isFinite(n)) return NaN;
  // Normalise common rating scales to 0–5.
  if (n > 5 && n <= 10) n = n / 2;
  else if (n > 10 && n <= 100) n = n / 20;
  else if (n > 100 && n <= 255) n = (n / 255) * 5;
  else if (n > 255) return NaN;
  if (n < 0) n = 0;
  if (n > 5) n = 5;
  return n;
}

function npSetRating(id, value) {
  var node = npEl(id);
  if (!node) return;
  var fill = node.querySelector('[data-np-stars-fill]');
  if (fill) {
    var n = npRatingValue(value);
    var empty = !isFinite(n) || n <= 0;
    node.classList.toggle('np-hide', empty);
    if (empty) {
      fill.style.width = '0%';
      node.setAttribute('aria-label', 'Not rated');
      return;
    }
    // Include only the gaps preceding the filled stars, not a fraction of every gap.
    fill.style.width = 'calc(' + n + ' * var(--np-star-size) + ' +
      Math.max(0, Math.ceil(n) - 1) + ' * var(--np-star-gap))';
    node.setAttribute('aria-label', 'Rated ' + (Math.round(n * 10) / 10) + ' out of 5');
    return;
  }
  var missing = value === undefined || value === null || String(value).trim() === '';
  node.classList.toggle('np-hide', missing);
  var target = node.querySelector('[data-np-text]') || node;
  target.textContent = missing ? '' : String(value).trim();
}

/* Reveal the cover only once the browser has actually decoded it. */
(function () {
  var img = npEl('artwork');
  if (!img) return;
  img.addEventListener('load', function () {
    if (img.getAttribute('src')) img.classList.add('showArtwork');
  });
  img.addEventListener('error', function () {
    img.classList.remove('showArtwork');
    console.warn('[np-theme] artwork failed to load:', img.getAttribute('src'));
  });
})();

/* The last track before the current one, for the optional "Previous" block. */
var npPreviousTrack = null;

function npSyncCombined() {
  var wrap = npEl('np-combined');
  if (!wrap) return;
  var title = npEl('np-title');
  var artist = npEl('np-artist');
  var sep = wrap.querySelector('.np-combined-sep');
  if (!sep) return;
  var show = !!(title && artist &&
    !title.classList.contains('np-hide') && !artist.classList.contains('np-hide'));
  sep.classList.toggle('np-hide', !show);
}

function npSyncPrevious() {
  var row = npEl('np-prev');
  if (!row) return;
  var p = npPreviousTrack;
  var a = row.querySelector('[data-np-prev-artist]');
  var t = row.querySelector('[data-np-prev-title]');
  var hasArtist = !!(p && p.artist && String(p.artist).trim() !== '');
  var hasTitle = !!(p && p.title && String(p.title).trim() !== '');
  var has = hasArtist || hasTitle;
  row.classList.toggle('np-hide', !has);
  row.classList.toggle('np-prev--title-only', hasTitle && !hasArtist);
  row.classList.toggle('np-prev--artist-only', hasArtist && !hasTitle);
  if (a) a.textContent = hasArtist ? String(p.artist) : '';
  if (t) t.textContent = hasTitle ? String(p.title) : '';
}

function npApplyTrack(track) {
  // Remember the outgoing track as "previous" only on a real change.
  if (npRenderedTrack && npTrackKey(npRenderedTrack) !== npTrackKey(track)) {
    npPreviousTrack = npRenderedTrack;
  }
  npHasTrack = true;
  npRenderedTrack = track;
  npCurrentTrackKey = npTrackKey(track);

  npSetText('np-title', track.title);
  npSetText('np-artist', track.artist);
  npSetText('np-label', track.label);
  npSetText('np-comment', track.comment);
  npSetText('np-remix', npTrackRemix(track));
  npSetText('np-bpm', track.bpm);
  npSetText('np-key', track.key);
  npSetRating('np-rating', track.rating);
  npSetText('np-length', npTrackLength(track));
  npSyncOptionalRows();
  npSyncCombined();
  npSyncPrevious();

  var url = typeof track.artwork === 'string' ? track.artwork : '';
  var img = npEl('artwork');
  if (img) {
    /* Preserve the existing same-origin workaround for stale artwork host IPs. */
    try {
      if (url.indexOf('http://') === 0 || url.indexOf('https://') === 0) {
        var u = new URL(url);
        var samePort =
          (u.port || (u.protocol === 'http:' ? '80' : '443')) ===
          (location.port || (location.protocol === 'http:' ? '80' : '443'));
        if (samePort) url = u.pathname + u.search + u.hash;
      }
    } catch (e) {
      /* keep original */
    }

    if (url) {
      if (img.getAttribute('src') !== url) {
        img.classList.remove('showArtwork');
        img.setAttribute('src', url);
      }
      if (img.complete && img.naturalWidth > 0) img.classList.add('showArtwork');
    } else {
      img.classList.remove('showArtwork');
      img.removeAttribute('src');
    }
  }

  var lab = npEl('np-vinyl-label');
  if (lab) lab.style.backgroundImage = url ? 'url(' + JSON.stringify(url) + ')' : '';
  npSyncSideArtwork();
  npScheduleSideArtwork();
}

/** Called by Now Playing after its configured track delay. */
function onTrackUpdate(track) {
  if (!track || typeof track !== 'object') return;
  console.log('[np-theme] onTrackUpdate', track);
  var revision = ++npTrackRevision;
  var changed = npHasTrack && npTrackKey(track) !== npCurrentTrackKey;
  npLatestTrack = track;

  if (npHiddenByApp) {
    npApplyTrack(track);
    return;
  }

  if (changed && npMotionSettings.animateTrackChanges && !npMotion.isHidden()
      && (npMotionSettings.entrance.effect !== 'none' || npMotionSettings.exit.effect !== 'none')) {
    // Only tuck the record away when a visible swap will follow. With both
    // phases at "None" the transition is an instant text swap, so the vinyl
    // stays slid out instead of tucking in and back for no reason.
    npStopVinyl();
    return npMotion.hide().then(function (completed) {
      // Only the newest payload may start an entrance after the old track exits.
      if (!completed || revision !== npTrackRevision || npHiddenByApp) return false;
      npApplyTrack(npLatestTrack);
      return npShowOverlay();
    });
  }

  npApplyTrack(track);
  return npShowOverlay();
}

/** Called when "Hide After" wants the overlay hidden. */
function onHide() {
  npHiddenByApp = true;
  npTrackRevision += 1;
  npStopVinyl();
  return npMotion.hide();
}

/** Called when "Hide After" wants the overlay shown again. */
function onShow() {
  npHiddenByApp = false;
  npTrackRevision += 1;
  if (npLatestTrack && npLatestTrack !== npRenderedTrack) npApplyTrack(npLatestTrack);
  return npShowOverlay();
}

/* Belt-and-braces: some loaders look these up on window explicitly. */
window.onTrackUpdate = onTrackUpdate;
window.onHide = onHide;
window.onShow = onShow;

/* Keep side artwork locked to the text stack as fields wrap or fonts load. */
(function () {
  var root = npEl('np-root');
  var text = root ? root.querySelector('.np-row .np-txt') : null;
  if (!text) return;

  if (window.ResizeObserver) {
    var observer = new ResizeObserver(npScheduleSideArtwork);
    observer.observe(text);
  }
  window.addEventListener('resize', npScheduleSideArtwork);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(npScheduleSideArtwork);
  }
  npScheduleSideArtwork();
})();
${
    mock
      ? `
/* The sandboxed builder preview alone accepts playback commands. */
var npPreviewRevision = 0;
var npPreviewTimer = 0;
function npPreviewState(phase) {
  if (window.parent !== window) {
    window.parent.postMessage({ type: 'np-preview-state', phase: phase }, '*');
  }
}
window.addEventListener('message', function (event) {
  if (event.source !== window.parent || !event.data) return;
  /* Live CSS-variable patch: the frame stays mounted, so a colour or size
     tweak cannot replay the entrance or lose the previewed motion state. */
  if (event.data.type === 'np-preview-vars') {
    var patch = event.data.vars || {};
    var rootStyle = document.documentElement.style;
    for (var key in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) rootStyle.setProperty(key, patch[key]);
    }
    if (typeof event.data.artwork === 'string') {
      var cover = npEl('artwork');
      if (cover && cover.getAttribute('src') !== event.data.artwork) {
        cover.setAttribute('src', event.data.artwork);
        if (cover.complete && cover.naturalWidth > 0) cover.classList.add('showArtwork');
      }
      var label = npEl('np-vinyl-label');
      if (label) label.style.backgroundImage = event.data.artwork
        ? 'url(' + JSON.stringify(event.data.artwork) + ')' : '';
    }
    npScheduleSideArtwork();
    return;
  }
  if (event.data.type !== 'np-preview-command') return;
  var action = event.data.action;
  if (action === 'status') { npPreviewState(npMotion.state()); return; }
  if (action !== 'show' && action !== 'hide' && action !== 'replay') return;
  var revision = ++npPreviewRevision;
  window.clearTimeout(npPreviewTimer);
  if (action === 'show') {
    npStopVinyl();
    npMotion.reset();
    onShow();
  } else if (action === 'hide') {
    onHide();
  } else {
    onHide().then(function (completed) {
      if (!completed || revision !== npPreviewRevision) return;
      npPreviewTimer = window.setTimeout(function () {
        if (revision === npPreviewRevision) onShow();
      }, 350);
    });
  }
});

/* Sample data uses exactly the same callbacks as the exported theme. */
onTrackUpdate(${mockPayload()});
/* Fabricate a previous track so the preview demonstrates the feature. */
npPreviousTrack = { artist: 'Ferreck Dawn ft Caroline Byrne', title: 'Make Me Weak' };
npSyncPrevious();
`
      : ""
  }
</script>`;
}

/* -------------------------------- document ------------------------------- */

export function cssText(state?: BuilderState): string {
  if (!state) return ART;
  if (isCassette(state)) return `${ART}\n${cassetteCss(state)}`;
  if (isCyber(state)) return `${ART}\n${cyberCss(state)}`;
  return ART;
}

export interface TemplateParts {
  /** The @import / @font-face block (only changes with the font settings). */
  importBlock: string;
  /** CSS variables: the only piece the preview can patch into a live frame. */
  vars: CssVars;
  /** The generated stylesheet, shipped verbatim. */
  css: string;
  /** Body markup; changing it is structural and needs a reloaded frame. */
  body: string;
  /** The overlay runtime script. */
  script: string;
}

/**
 * The generated document split into the pieces the builder's preview updates
 * independently. Colour, size, spacing and effect tweaks only move CSS
 * variables, so they can be patched into a mounted frame without reloading it
 * (which would replay the entrance and lose the previewed motion state).
 * Anything that changes the markup or the runtime is baked in and needs a
 * fresh frame.
 */
/**
 * Preview-only canvas. The shipped overlay leaves the page transparent so OBS
 * composites it over a scene; the builder shows the same document on a chosen
 * backdrop (dark, white, or a transparency checker) by patching this variable.
 */
/** The transparency checker: the preview canvas default, and its first-paint fallback. */
export const CHECKER_CANVAS =
  "repeating-conic-gradient(#2b323d 0% 25%, #1b2028 0% 50%) 0 0 / 24px 24px";

const MOCK_CANVAS = `html{background:var(--np-preview-canvas,${CHECKER_CANVAS})}`;

export function templateParts(
  state: BuilderState,
  opts: { mock?: boolean } = {}
): TemplateParts {
  return {
    // Gochi Hand is the cassette label's face; the overlay font is untouched.
    importBlock: [
      isCassette(state) ? CASSETTE_FONT_IMPORT : "",
      isCyber(state) ? CYBER_FONT_IMPORT : "",
      fontImportFor(state),
    ]
      .filter(Boolean)
      .join("\n"),
    vars: resolveCssVars(state),
    css: opts.mock ? `${cssText(state)}\n${MOCK_CANVAS}` : cssText(state),
    body: bodyHtml(state),
    script: runtimeScript(state, !!opts.mock),
  };
}

export function assembleTemplate(parts: TemplateParts): string {
  const varBlock = Object.entries(parts.vars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Now Playing · Custom HTML Theme</title>
${parts.importBlock ? `<style data-imports>${parts.importBlock}</style>` : ""}
<style>
:root {
${varBlock}
}
${parts.css}
</style>
</head>
<body>
${parts.body}
${parts.script}
</body>
</html>`;
}

export function fullTemplateHtml(
  state: BuilderState,
  opts: { mock?: boolean } = {}
): string {
  return assembleTemplate(templateParts(state, opts));
}

/** The generated stylesheet, shipped verbatim. */
const ART = `*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{font-family:var(--np-font);background:transparent;overflow:hidden}
.np-vec{position:fixed;inset:0;display:flex;align-items:center;justify-content:flex-start;
  padding:clamp(12px,3vw,34px);pointer-events:none}
/* Overall scale: zooming the root shrinks the card, its type, art and wave in
   one step, and the root keeps filling the frame so the card stays anchored
   where the alignment puts it. Width fields measure before this scale. */
#np-root{zoom:var(--np-scale,1)}
.np-vec.is-hidden{opacity:0;visibility:hidden}
.np-vec.ctr{justify-content:center}
.np-vec.end{justify-content:flex-end}
/* "Live indicator above": the root stacks, so the separate NOW PLAYING title
   sits above the card without becoming part of the card's box. In a column the
   root's justify-content centres the stack and align-items carries the text
   alignment that .ctr/.end express horizontally in row mode. */
.np-vec.np-vec--above{flex-direction:column;justify-content:center;align-items:flex-start;
  gap:clamp(10px,1.6vw,16px)}
.np-vec.np-vec--above.ctr{align-items:center}
.np-vec.np-vec--above.end{align-items:flex-end}
.np-row{display:flex;flex-direction:row;align-items:center;gap:clamp(16px,2.4vw,26px)}
.np-row.rev{flex-direction:row-reverse}
.np-row.has-artwork-divider{column-gap:clamp(10px,1.4vw,18px)}
.np-artwork-divider{flex:0 0 auto;width:3px;height:var(--np-side-art-size,150px);
  border-radius:var(--np-divider-radius,999px);background:var(--np-accent);align-self:stretch}
/* artwork vertical alignment when it sits left/right of the text */
.np-row.art-y-top{align-items:flex-start}
.np-row.art-y-bottom{align-items:flex-end}
.np-col{display:flex;flex-direction:column;gap:clamp(14px,2vw,22px)}
.np-col.align-left{align-items:flex-start}
.np-col.align-center{align-items:center}
.np-col.align-right{align-items:flex-end}
.np-center{display:flex}
/* Grow into the panel's free width: with a fixed card the text column then
   spans the card, so the spectrum row (inset 0) reaches both card edges even
   when the track's words are shorter than the card. Hug modes have no free
   width, so the column still shrink-wraps the text there. */
.np-txt{display:flex;flex-direction:column;min-width:0;position:relative;flex-grow:1}
/* Stacked artwork makes the panel itself the flex column, and its alignment
   shrink-wraps the text. Stretching the column keeps a fixed card's wave on
   both edges; hug modes have no spare width, so nothing grows there. */
.np-col > .np-txt{align-self:stretch}
/* The spectrum row is out of the text flow (absolute), so the column's
   intrinsic width is the text's alone: the wave can never feed its own bar
   sum back into the panel width (the ratchet that made it overshoot). The
   padding reserves the wave's vertical space in normal flow instead. */
.np-txt.has-spectrum{padding-bottom:calc(12px + var(--np-spectrum-height,30px))}
/* text justification */
.np-txt.align-center{align-items:center;text-align:center}
.np-txt.align-right{align-items:flex-end;text-align:right}
.np-panel{position:relative;isolation:isolate;
  width:var(--np-card-w,fit-content);max-width:var(--np-card-maxw,100%);
  padding:var(--np-card-pad,24px);
  border-radius:var(--np-card-radius,18px)}
.np-panel-backdrop{position:absolute;inset:0;z-index:-1;pointer-events:none;
  border-radius:inherit;background:var(--np-card);
  border:var(--np-card-border,0px solid transparent);box-shadow:var(--np-card-shadow,none)}
/* Clockwise light pulse travelling around the outside of the card border.
   A conic gradient masked down to a 2px ring, swept by an animated angle. */
@property --np-pulse-angle{syntax:'<angle>';initial-value:0deg;inherits:false}
.np-panel.np-pulse{overflow:visible}
.np-panel.np-pulse::before{content:"";position:absolute;inset:-3px;border-radius:inherit;
  z-index:4;pointer-events:none;padding:2px;
  background:conic-gradient(from var(--np-pulse-angle,0deg),
    transparent 0 55%,color-mix(in srgb,var(--np-accent) 45%,transparent) 74%,
    var(--np-accent) 88%,#fff 94%,transparent 100%);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  -webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  mask-composite:exclude;
  filter:drop-shadow(0 0 6px color-mix(in srgb,var(--np-accent) 65%,transparent));
  animation:np-pulse-spin 3.2s linear infinite}
.np-panel.np-pulse--ccw::before{animation-direction:reverse}
@keyframes np-pulse-spin{to{--np-pulse-angle:360deg}}
#np-composition,[data-np-motion],[data-np-motion-backdrop]{transform-box:border-box}
.np-hide{display:none!important}

/* ---------- cover ---------- */
 .np-dock{flex:0 0 auto;--np-art-size:calc(150px * var(--np-art-scale,1))}
 .np-row .np-dock{--np-art-size:calc(var(--np-side-art-size,150px) * var(--np-art-scale,1))}
#cover,.np-art{position:relative;width:var(--np-art-size,150px);height:var(--np-art-size,150px);
  border-radius:var(--np-radii,14px);overflow:hidden;flex:0 0 auto;
  background:linear-gradient(135deg, var(--np-accent), color-mix(in srgb, var(--np-accent) 32%, #000));
  box-shadow:0 18px 46px -18px rgba(0,0,0,.55)}
#cover::after,.np-art::after{content:"";position:absolute;inset:0;z-index:2;
  border:1px solid rgba(255,255,255,.12);border-radius:inherit;pointer-events:none}
#artwork{display:block;width:100%;height:100%;max-width:100%;max-height:100%;
  object-fit:cover;border:0;padding:0;margin:0;opacity:0;transition:opacity .6s ease-out}
#artwork.showArtwork{opacity:1}
/* artwork horizontal alignment when it sits top/bottom of the text */
.np-dock.art-x-left{align-self:flex-start}
.np-dock.art-x-center{align-self:center}
.np-dock.art-x-right{align-self:flex-end}

/* ---------- vinyl ---------- */
.np-vinyl-wrap{--np-vinyl-out:calc(var(--np-art-size,150px) * .52);position:relative}
.np-vinyl-wrap.vinyl-r{padding-right:var(--np-vinyl-out)}
.np-vinyl-wrap.vinyl-l{padding-left:var(--np-vinyl-out)}
.np-sleeve{position:relative;z-index:2;width:var(--np-art-size,150px);height:var(--np-art-size,150px);
  border-radius:var(--np-radii,14px);overflow:hidden;
  background:linear-gradient(135deg, var(--np-accent), color-mix(in srgb, var(--np-accent) 32%, #000));
  box-shadow:0 18px 46px -18px rgba(0,0,0,.6)}
.np-vinyl-disc{position:absolute;top:0;left:0;z-index:1;
  width:var(--np-art-size,150px);height:var(--np-art-size,150px);
  transform:translateX(0);transition:transform .9s cubic-bezier(.22,.9,.28,1.02);
  filter:drop-shadow(0 10px 24px rgba(0,0,0,.45))}
.np-vinyl-wrap.vinyl-l .np-vinyl-disc{left:auto;right:0}
.np-vinyl-wrap.show-vinyl.vinyl-r .np-vinyl-disc{transform:translateX(var(--np-vinyl-out))}
.np-vinyl-wrap.show-vinyl.vinyl-l .np-vinyl-disc{transform:translateX(calc(var(--np-vinyl-out) * -1))}
.np-vinyl-spin{position:absolute;inset:0;border-radius:50%;overflow:hidden;
  background:
    conic-gradient(from 20deg, rgba(255,255,255,.10) 0 6%, transparent 6% 44%,
      rgba(255,255,255,.07) 48% 54%, transparent 54% 100%),
    repeating-radial-gradient(circle at 50% 50%, #0a0a0d 0 1.5px, #17171d 1.5px 3.5px);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);
  animation:np-spin 2.6s linear infinite;animation-play-state:paused}
.np-vinyl-wrap.show-vinyl .np-vinyl-spin{animation-play-state:running}
.np-vinyl-label{position:absolute;top:50%;left:50%;width:38%;height:38%;
  transform:translate(-50%,-50%);border-radius:50%;
  background-color:var(--np-accent);background-size:cover;background-position:center;
  box-shadow:inset 0 0 0 1px rgba(0,0,0,.4)}
.np-vinyl-label::after{content:"";position:absolute;top:50%;left:50%;width:16%;height:16%;
  transform:translate(-50%,-50%);border-radius:50%;background:#0a0a0d;
  box-shadow:0 0 0 1px rgba(255,255,255,.15)}
@keyframes np-spin{to{transform:rotate(360deg)}}

/* ---------- type ---------- */
.np-title{margin:0;font-size:var(--np-title,44px);line-height:.98;font-weight:var(--np-title-weight,900);
  letter-spacing:var(--np-title-spacing,-.018em);color:var(--np-text);text-transform:var(--np-case,none);
  font-style:var(--np-style,normal);text-wrap:pretty;
  display:-webkit-box;-webkit-box-orient:vertical;
  -webkit-line-clamp:var(--np-title-lines,2);overflow:hidden}
/* The line clamp clips at the padding box, and a .98 line-height leaves the
   glyphs hanging over both edges of their line box: the cap tops above it and
   the tails of g, y and j below. Em-based padding inside the clip box gives
   them room, and the equal negative margin returns that space to the layout,
   so the gaps above and below the title are unchanged. The plate variant has
   its own padding. */
.np-title:not(.has-bg){padding:.16em 0;margin:-.16em 0}
/* background plate hugging just the title text */
.np-title.has-bg{width:fit-content;max-width:100%;padding:.16em .34em .18em;
  background:var(--np-title-bg);border-radius:var(--np-title-radius,10px);
  border:var(--np-title-border,0px solid transparent);box-shadow:var(--np-title-shadow,none);
  margin-bottom:-.02em}
.np-artist-row{display:flex;align-items:center;gap:9px;margin-top:clamp(7px,1.1vw,12px);
  min-width:0;max-width:100%}
/* background plate hugging just the artist line */
.np-artist-row.has-bg{width:fit-content;max-width:100%;padding:.32em .55em;
  background:var(--np-artist-bg);border-radius:var(--np-artist-radius,8px);
  border:var(--np-artist-border,0px solid transparent);box-shadow:var(--np-artist-shadow,none)}
.np-mark{width:22px;height:2px;background:var(--np-accent);border-radius:2px;flex:none}
.np-artist-row h2{font-size:var(--np-artist,17px);font-weight:var(--np-artist-weight,600);
  letter-spacing:var(--np-artist-spacing,.12em);text-transform:var(--np-artist-case,uppercase);
  font-style:var(--np-artist-style,normal);color:var(--np-muted);margin:0;
  /* The artist line never wraps: a long name ends in an ellipsis so the
     card keeps its height and the row stays on the title's baseline. */
  min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* combined title + artist on one baseline-aligned line. The artist adopts the
   title's size, weight and tracking so the pair reads as a single line; the
   accent dash is dropped by the markup and the separator does the dividing. */
.np-combined{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 14px}
.np-combined .np-artist-row{margin-top:0}
.np-combined .np-mark{display:none}
.np-combined .np-artist-row h2{font-size:var(--np-title,44px);font-weight:var(--np-title-weight,900);
  letter-spacing:var(--np-title-spacing,-.018em);line-height:.98}
.np-combined-sep{flex:none;width:16px;height:2px;border-radius:2px;background:var(--np-accent);
  align-self:center}
/* previously played track */
.np-prev{display:flex;align-items:baseline;gap:10px;margin-top:clamp(10px,1.4vw,16px);
  font-size:var(--np-meta,15px);color:var(--np-muted);opacity:.8}
.np-prev-label{flex:none;font-size:.72em;font-weight:800;letter-spacing:.24em;
  text-transform:uppercase;color:var(--np-accent)}
#np-prev-tune{display:inline-flex;align-items:baseline;gap:8px;font-weight:600;min-width:0}
#np-prev-tune span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.np-prev-sep{font-style:normal;opacity:.55}
.np-prev--title-only .np-prev-sep,.np-prev--artist-only .np-prev-sep{display:none}

/* meta (everything that isn't the title or artist) */
.np-live{display:flex;align-items:center;gap:8px;font-size:var(--np-meta,15px);
  font-weight:800;letter-spacing:.3em;text-transform:uppercase;color:var(--np-accent);
  margin-bottom:clamp(8px,1.3vw,14px)}
.np-live i{width:8px;height:8px;border-radius:50%;background:var(--np-accent);
  animation:pl 1.6s infinite}
/* Stacked above the card the root's gap handles the spacing, so the in-card
   bottom margin would double up. */
.np-live--above{margin-bottom:0}
.np-meta-muted{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;
  margin-top:clamp(6px,1vw,12px);font-size:var(--np-meta,15px);color:var(--np-muted)}
.np-txt.align-center .np-meta-muted{justify-content:center}
.np-txt.align-right .np-meta-muted{justify-content:flex-end}
/* shared row for every chip-capable field: chips + plain text on one line */
.np-inline{display:flex;flex-wrap:wrap;align-items:center;gap:8px;
  margin-top:clamp(8px,1.2vw,14px);font-size:var(--np-meta,15px);color:var(--np-muted)}
.np-inline .np-m{gap:2px}
.np-inline .np-m::before{content:none!important}
.np-txt.align-center .np-inline{justify-content:center}
.np-txt.align-right .np-inline{justify-content:flex-end}
.np-txt > :first-child{margin-top:0}
.np-meta-muted.np-hide,.np-inline.np-hide{margin:0}
/* The spectrum row's width feeds the runtime's bar count (fixed 7px pitch:
   4px bar + 3px gap), so the gap never stretches — extra width means more
   bars, not wider gaps. space-between seats the end bars on the row edges
   and spreads the sub-pixel leftover across the gaps, so the wave reaches
   the text edges exactly. Absolute + both insets keeps it out of the text
   stack's intrinsic sizing, so its width is exactly the rendered text width
   and can never ratchet the panel wider than the words above it. */
.np-spectrum-row{position:absolute;left:0;right:0;bottom:0;
  height:var(--np-spectrum-height,30px)}
.np-spectrum{display:flex;align-items:flex-end;justify-content:space-between;
  column-gap:3px;height:100%;width:100%;overflow:hidden;direction:ltr}
.np-spectrum-bar{display:block;flex:0 0 4px;width:4px;height:100%;
  border-radius:2px;background:linear-gradient(to top,var(--np-spectrum-low),var(--np-accent) 55%,var(--np-spectrum-high));
  transform:scaleY(.1);transform-origin:center bottom;transition:transform .1s ease}
/* Centre style: the same scaleY grows each bar outwards from the middle line, with the
   gradient mirrored so both tips stay highlighted and the axis end stays shaded. */
.np-spectrum-center{align-items:center}
.np-spectrum-center .np-spectrum-bar{transform-origin:center center;
  background:linear-gradient(to top,var(--np-spectrum-high),var(--np-accent) 42%,var(--np-spectrum-low) 50%,var(--np-accent) 58%,var(--np-spectrum-high))}
.np-m{display:inline-flex;align-items:center;gap:2px;font-size:var(--np-meta,15px)}
.np-m:not(.np-hide) ~ .np-m:not(.np-hide)::before{content:"\\00B7";opacity:.5;margin:0 8px 0 2px}
.np-m b{font-weight:600;color:var(--np-muted)}
.np-m small{opacity:.55;font-size:.72em;font-weight:700;letter-spacing:.08em;margin-left:3px}
.np-on{color:var(--np-accent);font-style:normal;font-weight:700;margin-right:4px}
.np-chip{display:inline-flex;align-items:center;gap:6px;background:var(--np-chip);
  color:var(--np-text);font-size:var(--np-meta,15px);font-weight:700;
  letter-spacing:.03em;padding:5px 10px;border-radius:100px;white-space:nowrap;
  border:1px solid color-mix(in srgb, var(--np-text) 12%, transparent)}
.np-chip small{opacity:.5;font-size:.72em;font-weight:800;letter-spacing:.08em;margin-left:2px}
.np-ico{opacity:.75;flex:none}
/* five-star rating bar: grey base row with a gold row clipped to the rated fraction */
.np-rating{display:inline-flex;align-items:center;flex:none;font-size:var(--np-meta,15px)}
.np-stars{--np-star-size:1.05em;--np-star-gap:3px;position:relative;display:inline-flex;align-items:center;line-height:0;flex:none}
.np-stars-base{display:inline-flex;align-items:center;gap:var(--np-star-gap);color:color-mix(in srgb, var(--np-text) 24%, transparent)}
.np-stars-base svg,.np-stars-fill-inner svg{width:var(--np-star-size);height:var(--np-star-size);display:block;flex:none}
.np-stars-fill{position:absolute;left:0;top:0;bottom:0;overflow:hidden;width:0%}
.np-stars-fill-inner{display:inline-flex;align-items:center;gap:var(--np-star-gap);height:100%;color:#fbbf24}

@keyframes pl{0%{box-shadow:0 0 0 0 color-mix(in srgb, var(--np-accent) 55%, transparent)}70%{box-shadow:0 0 0 9px transparent}100%{box-shadow:0 0 0 0 transparent}}

@media (max-width:560px){
  .np-row{flex-direction:column!important;align-items:center;text-align:center}
  .np-row.rev{flex-direction:column!important}
  .np-artwork-divider{display:none}
  .np-txt{align-items:center}
}
@media (prefers-reduced-motion:reduce){
  .np-live i,.np-vinyl-spin{animation:none!important}
  #artwork,.np-vinyl-disc,.np-spectrum-bar{transition:none!important}
  .np-panel.np-pulse::before{animation:none}
}
`;


/* ----------------------- specialised theme: cassette ---------------------- */
/* A blank tape fills the overlay and the track is written on its label. The
   label box is a percentage of the artwork, so the handwriting tracks the tape
   at every size. Sizes are container units, so they follow --np-cass-scale. */

/**
 * The cyber frame. Three boxes, and the split matters: the bloom is a filter on
 * the outer box, the motion runtime only ever touches the middle one, and the
 * notched shell is clipped on the inner one — a filter and a clip-path on the
 * same element would clip the glow away, and a clip-path on the motion node
 * would be reset to `none` while the deck animates, squaring the corners.
 */
function cyberCss(state: BuilderState): string {
  const cut = state.cyberCorner === "square" ? "0px" : "26px";
  return `
.np-cyber-glow{display:flex;transform:scale(var(--np-cyber-scale,1));
  transform-origin:left center;
  filter:drop-shadow(0 0 calc(1px + var(--np-cyber-glow,2) * 9px)
      color-mix(in srgb,var(--np-accent) 62%,transparent))
    drop-shadow(0 0 calc(1px + var(--np-cyber-glow,2) * 2px)
      color-mix(in srgb,var(--np-text) 32%,transparent))}
/* Scaling the bloom wrapper keeps the frame's own relay out of it: the motion
   runtime owns the node in between and would overwrite a transform there. */
.np-vec.ctr .np-cyber-glow{transform-origin:center}
.np-vec.end .np-cyber-glow{transform-origin:right center}
.np-cyber-motion{position:relative;display:flex}
.np-cyber{--np-cyber-cut:${cut};
  --np-cyber-shape:polygon(var(--np-cyber-cut) 0,100% 0,
    100% calc(100% - var(--np-cyber-cut)),calc(100% - var(--np-cyber-cut)) 100%,
    0 100%,0 var(--np-cyber-cut));
  position:relative;display:flex;flex-direction:column;gap:18px;
  width:fit-content;min-width:520px;max-width:96vw;
  padding:18px 22px 16px;
  background:linear-gradient(100deg,var(--np-text) 0%,var(--np-accent) 48%,var(--np-muted) 100%);
  clip-path:var(--np-cyber-shape)}
.np-cyber::before{content:"";position:absolute;inset:3px;z-index:0;
  background:linear-gradient(158deg,#070b16 0%,#05070d 58%,#0a0614 100%);
  clip-path:var(--np-cyber-shape)}
.np-cyber-head,.np-cyber-core,.np-cyber-foot{position:relative;z-index:1}
.np-cyber-head{display:flex;align-items:center;gap:14px;font-family:'Orbitron',var(--np-font);
  font-size:11px;font-weight:700;letter-spacing:.34em;text-transform:uppercase;
  color:var(--np-text);
  text-shadow:0 0 calc(4px + var(--np-cyber-glow,2) * 5px)
    color-mix(in srgb,var(--np-text) 62%,transparent)}
.np-cyber-play{flex:none;width:0;height:0;border-left:10px solid var(--np-text);
  border-top:6px solid transparent;border-bottom:6px solid transparent}
.np-cyber-now{white-space:nowrap}
.np-cyber-rule{flex:1;height:1px;background:linear-gradient(90deg,
  color-mix(in srgb,var(--np-text) 58%,transparent),transparent)}
.np-cyber-mark{display:flex;flex:none;gap:4px}
.np-cyber-mark i{width:5px;height:15px;background:var(--np-muted);transform:skewX(-22deg);
  box-shadow:0 0 calc(3px + var(--np-cyber-glow,2) * 4px) var(--np-muted)}
.np-cyber-core{display:flex;flex-direction:var(--np-cyber-dir,row);align-items:center;gap:22px}
.np-cyber .np-txt{gap:10px;min-width:0}
.np-cyber .np-art{padding:6px;border:2px solid var(--np-muted);border-radius:12px;
  background:rgba(4,7,14,.75);
  box-shadow:0 0 calc(6px + var(--np-cyber-glow,2) * 5px)
      color-mix(in srgb,var(--np-muted) 42%,transparent),
    inset 0 0 22px rgba(0,0,0,.55)}
.np-cyber .np-art img{border-radius:8px}
.np-cyber .np-title{font-family:'Orbitron',var(--np-font);color:var(--np-text);
  line-height:1.05;letter-spacing:.005em;
  text-shadow:0 0 calc(6px + var(--np-cyber-glow,2) * 7px)
    color-mix(in srgb,var(--np-text) 58%,transparent)}
.np-cyber .np-artist-row h2{font-family:'Orbitron',var(--np-font);color:var(--np-muted);
  text-shadow:0 0 calc(4px + var(--np-cyber-glow,2) * 5px)
    color-mix(in srgb,var(--np-muted) 60%,transparent)}
.np-cyber .np-mark{display:none}
.np-cyber .np-m{color:color-mix(in srgb,var(--np-text) 74%,transparent)}
.np-cyber .np-m .np-on{color:var(--np-muted)}
.np-cyber .np-chip{background:transparent;border:1px solid color-mix(in srgb,var(--np-muted) 58%,transparent);
  color:var(--np-text);border-radius:5px}
.np-cyber .np-spectrum{gap:2px}
.np-cyber .np-spectrum-bar{border-radius:1px}
/* Background life: a soft band sweeping down the panel, a drifting scanline
   texture and chevrons that breathe. All of it sits behind the artwork. */
.np-cyber-sweep{position:absolute;inset:3px;z-index:0;pointer-events:none}
.np-cyber-sweep::after{content:"";position:absolute;left:-10%;width:120%;height:36%;
  background:linear-gradient(180deg,transparent,rgba(122,232,255,.15),transparent);
  animation:np-cyber-sweep 6.8s cubic-bezier(.45,0,.55,1) infinite}
@keyframes np-cyber-sweep{0%{transform:translateY(-70%)}100%{transform:translateY(280%)}}
.np-cyber-scan{position:absolute;inset:3px;z-index:0;pointer-events:none;
  background:repeating-linear-gradient(180deg,rgba(150,225,255,.10) 0 1px,transparent 1px 4px);
  animation:np-cyber-scan 9s linear infinite}
@keyframes np-cyber-scan{to{background-position:0 4px}}
.np-cyber-chevrons{position:absolute;z-index:0;right:5%;top:50%;
  display:flex;gap:12px;opacity:.15;
  animation:np-cyber-chevrons 9s ease-in-out infinite}
.np-cyber-chevrons i{width:30px;height:132px;background:var(--np-text);
  clip-path:polygon(0 0,42% 0,100% 50%,42% 100%,0 100%,58% 50%)}
@keyframes np-cyber-chevrons{0%,100%{transform:translate(0,-50%);opacity:.15}
  50%{transform:translate(-10px,-50%);opacity:.24}}
.np-cyber-foot{display:flex;justify-content:flex-end;font-family:'Orbitron',var(--np-font);
  font-size:9px;letter-spacing:.46em;text-transform:uppercase;
  color:color-mix(in srgb,var(--np-text) 52%,transparent)}
@media (prefers-reduced-motion:reduce){
  .np-cyber-sweep::after,.np-cyber-scan,.np-cyber-chevrons{animation:none}
}
`;
}

function cassetteCss(state: BuilderState): string {
  const { mask, geometry, hubL, hubR } = cassetteArt(state);
  const [CASS_REEL_L, CASS_REEL_R] = geometry.reels;
  const CASS_WINDOW = geometry.window;
  const [CASS_COIL_L, CASS_COIL_R] = geometry.coils;
  const CASS_LABEL = geometry.label;
  const CASS_ROWS = geometry.rows;
  const CASS_TYPE = geometry.type;
  const CASS_TRIM = geometry.trim;
  const CASS_TOP_TRIM = geometry.topTrim;
  return `
/* Flush left, so the tape's travel starts at the overlay's own edge. */
.np-vec.np-scene{justify-content:flex-start;align-items:center;padding:0}
.np-cass{--np-cass-w:calc(min(96vw,calc(96vh * ${geometry.aspect})) * var(--np-cass-scale,.92));
  position:relative;width:var(--np-cass-w);
  /* The drawing keeps a transparent margin on its left; pull it off the edge. */
  margin-left:calc(var(--np-cass-w) * -${CASS_TRIM});
  container-type:inline-size}
.np-cass-art{display:block;width:100%;height:auto;pointer-events:none}
/* The teeth are erased from the artwork and the hub drawn back in one style, so
   every tape reads the same and the disc stays crisp at any size. */
.np-cass-reel{position:absolute;aspect-ratio:1;transform:translate(-50%,-50%);
  border-radius:50%;background-position:center;background-size:100% 100%;
  background-repeat:no-repeat;animation:np-cass-reel-spin 5s linear infinite}
.np-cass-reel--l{left:${CASS_REEL_L.left}%;top:${CASS_REEL_L.top}%;width:${CASS_REEL_L.width}%}
.np-cass-reel--r{left:${CASS_REEL_R.left}%;top:${CASS_REEL_R.top}%;width:${CASS_REEL_R.width}%}
.np-cass-reel--l{background-image:url("${hubL}")}
.np-cass-reel--r{background-image:url("${hubR}")}
@keyframes np-cass-reel-spin{
  from{transform:translate(-50%,-50%) rotate(0deg)}
  to{transform:translate(-50%,-50%) rotate(-360deg)}
}
/* The window between the reels. It clips the sweeps to the tape you can see and
   masks them to the brown packs, so the pale stretch between the spools and the
   window frame stay untouched. */
.np-cass-film{position:absolute;left:${CASS_WINDOW.left}%;top:${CASS_WINDOW.top}%;width:${CASS_WINDOW.width}%;height:${CASS_WINDOW.height}%;
  overflow:hidden;mix-blend-mode:screen;
  -webkit-mask-image:url("${mask}");mask-image:url("${mask}");
  -webkit-mask-size:100% 100%;mask-size:100% 100%;
  -webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
/* The wound tape turning: the vinyl's moving highlight, repeated on each spool and
   sized to the pack so the sweep runs across the brown, not the whole window. */
.np-cass-coil{position:absolute;aspect-ratio:1;border-radius:50%;
  background:conic-gradient(from 20deg,
    rgba(255,255,255,.3) 0 5%, rgba(255,255,255,0) 5% 44%,
    rgba(255,255,255,.15) 47% 52%, rgba(255,255,255,0) 52% 100%);
  animation:np-cass-coil-spin 5s linear infinite}
.np-cass-coil--l{left:${CASS_COIL_L.left}%;top:${CASS_COIL_L.top}%;width:${CASS_COIL_L.width}%}
.np-cass-coil--r{left:${CASS_COIL_R.left}%;top:${CASS_COIL_R.top}%;width:${CASS_COIL_R.width}%}
@keyframes np-cass-coil-spin{
  from{transform:translate(-50%,-50%) rotate(0deg)}
  to{transform:translate(-50%,-50%) rotate(-360deg)}
}
/* The white label: the top line is centred in the band above the reels, the
   bottom line shares its band with the running time. */
.np-cass-label{position:absolute;left:${CASS_LABEL.left}%;right:${inset(CASS_LABEL.right)}%;
  top:${CASS_LABEL.top}%;bottom:${inset(CASS_LABEL.bottom)}%;
  display:grid;grid-template-rows:${CASS_ROWS[0]}% ${CASS_ROWS[1]}% ${CASS_ROWS[2]}%;
  align-items:center;
  font-family:'Gochi Hand',ui-rounded,cursive;text-align:center;
  color:var(--np-cass-ink,#23242a);line-height:1.02}
/* The reel window's band: keeps each line centred in its own stretch of label. */
.np-cass-window{height:100%}
/* A stroke behind the fill thickens the texta without eating the counters. It is
   set per line so the width follows that line's own font-size. */
.np-cass-artist,.np-cass-title,.np-cass-length{-webkit-text-stroke:.035em currentColor;
  paint-order:stroke fill}
.np-cass-line{display:flex;justify-content:center;align-items:center;min-width:0}
.np-cass-line--bottom{gap:2.5cqw;padding:0 2.5cqw;transform:translateY(${geometry.dip}cqw)}
.np-cass-line--bottom>.np-cass-title,
.np-cass-line--bottom>.np-cass-artist{flex:1 1 auto;text-align:center}
.np-cass-artist{display:inline-block;font-size:${CASS_TYPE.artist}cqw;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis;padding:0 1cqw;position:relative;top:-.05em;
  transform:rotate(-5deg)}
.np-cass-title{font-size:${CASS_TYPE.title}cqw;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis;padding:0 1cqw}
.np-cass-length{flex:none;font-size:${CASS_TYPE.length}cqw;line-height:1;opacity:.92;white-space:nowrap}
/* The torn paper sticker: cream strip, ragged edge, rotated over the label's
   top-left corner like something stuck on. The edge is a polygon rather than a
   border so no two corners look machine-cut, and the text takes the pen colour
   so the sticker and the handwriting always agree. */
.np-cass-sticker{position:absolute;left:${(CASS_LABEL.left + 1.2).toFixed(2)}%;top:${Math.max(CASS_LABEL.top - 6.6, CASS_TOP_TRIM * 100 + 6).toFixed(2)}%;
  padding:.75cqw 1.7cqw 1cqw;transform:rotate(-5.5deg);transform-origin:0 0;
  background:#4b4133;color:var(--np-cass-ink,#23242a);
  font-family:'Gochi Hand',ui-rounded,cursive;font-size:4.3cqw;line-height:1;
  letter-spacing:.05em;text-transform:uppercase;white-space:nowrap;pointer-events:none;
  clip-path:polygon(0.6% 7%,3% 2.4%,6.5% 5.2%,10% 1.2%,13.5% 4.6%,17.5% 0.8%,21.5% 3.8%,26% 1.4%,30.5% 4.6%,35% 0.9%,39.5% 3.4%,44.5% 1.1%,49% 4.2%,54% 0.8%,58.5% 3.9%,63.5% 1.3%,68% 4.4%,72.5% 0.7%,77% 3.6%,81.5% 1%,86% 4.5%,90.5% 0.9%,94.5% 3.7%,97.5% 1.6%,99.4% 7%,97% 11.5%,99.6% 16%,96.8% 21%,99.5% 26%,97.2% 31%,99.7% 36%,96.9% 41%,99.4% 46.5%,97.1% 52%,99.6% 57.5%,96.8% 63%,99.3% 68%,97% 73%,99.5% 78%,96.9% 83%,99.2% 88%,96.8% 92.5%,99% 97%,93.5% 99.4%,89% 96.4%,84% 99.6%,79% 96.8%,74% 99.5%,69% 96.6%,64% 99.7%,59% 96.9%,54% 99.4%,49% 96.7%,44% 99.6%,39% 96.8%,34% 99.5%,29% 96.6%,24% 99.3%,19% 96.9%,14% 99.4%,9.5% 97%,5% 99.5%,1.2% 94.5%,3.4% 89%,0.7% 84%,3.2% 78.5%,0.6% 73%,3.3% 67.5%,0.8% 62%,3.1% 56.5%,0.7% 51%,3.4% 45.5%,0.9% 40%,3.2% 34.5%,0.6% 29%,3.3% 23.5%,0.8% 18%,3.1% 12.5%);
  filter:drop-shadow(.3cqw .5cqw .55cqw rgba(0,0,0,.32))}
/* The paper sits a hair inside the dark base, so the remaining rim reads as the
   sticker's own printed edge on a pale face plate as well as a dark one. */
.np-cass-sticker::before{content:"";position:absolute;inset:.44cqw .46cqw .5cqw;z-index:-1;
  background:linear-gradient(#f8f1de,#e8dcc1);clip-path:polygon(0.6% 7%,3% 2.4%,6.5% 5.2%,10% 1.2%,13.5% 4.6%,17.5% 0.8%,21.5% 3.8%,26% 1.4%,30.5% 4.6%,35% 0.9%,39.5% 3.4%,44.5% 1.1%,49% 4.2%,54% 0.8%,58.5% 3.9%,63.5% 1.3%,68% 4.4%,72.5% 0.7%,77% 3.6%,81.5% 1%,86% 4.5%,90.5% 0.9%,94.5% 3.7%,97.5% 1.6%,99.4% 7%,97% 11.5%,99.6% 16%,96.8% 21%,99.5% 26%,97.2% 31%,99.7% 36%,96.9% 41%,99.4% 46.5%,97.1% 52%,99.6% 57.5%,96.8% 63%,99.3% 68%,97% 73%,99.5% 78%,96.9% 83%,99.2% 88%,96.8% 92.5%,99% 97%,93.5% 99.4%,89% 96.4%,84% 99.6%,79% 96.8%,74% 99.5%,69% 96.6%,64% 99.7%,59% 96.9%,54% 99.4%,49% 96.7%,44% 99.6%,39% 96.8%,34% 99.5%,29% 96.6%,24% 99.3%,19% 96.9%,14% 99.4%,9.5% 97%,5% 99.5%,1.2% 94.5%,3.4% 89%,0.7% 84%,3.2% 78.5%,0.6% 73%,3.3% 67.5%,0.8% 62%,3.1% 56.5%,0.7% 51%,3.4% 45.5%,0.9% 40%,3.2% 34.5%,0.6% 29%,3.3% 23.5%,0.8% 18%,3.1% 12.5%)}
/* The reels hold still for readers who ask for less motion. */
@media (prefers-reduced-motion:reduce){.np-cass-reel,.np-cass-coil{animation:none}}
`;
}
