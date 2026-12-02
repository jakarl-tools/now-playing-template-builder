import type { AnimationPhase } from "./animations";
import { PLACEHOLDERS } from "./placeholders";
import { CHIP_FIELDS, defaultState, type BuilderState } from "./presets";
import { DEFAULT_SURFACE_EFFECTS } from "./surfaces";

/**
 * The finished themes shipped with the builder. They are compiled-in constants:
 * the deployed page can copy one into the working design, but it can never save
 * over them, so every visitor always sees the same examples.
 * Loading one is an ordinary state change — tweak it, then export your own HTML.
 */

function fieldMap(on: string[]): Record<string, boolean> {
  return Object.fromEntries(PLACEHOLDERS.map((p) => [p.token, on.includes(p.token)]));
}

/** Only chip-capable fields live in chipFields, matching the defaults. */
function chipMap(on: string[]): Record<string, boolean> {
  return Object.fromEntries(CHIP_FIELDS.map((token) => [token, on.includes(token)]));
}

function phase(
  effect: AnimationPhase["effect"],
  direction: AnimationPhase["direction"],
  duration: number,
  sequence: AnimationPhase["sequence"] = "together",
  stagger = 70
): AnimationPhase {
  return { effect, direction, duration, sequence, stagger };
}


const ORDER: string[] = ["title", "artist", "label", "remix", "comment", "bpm", "key", "rating", "length"];

/* Vinyl, hot pink, pulsing card and a centred spectrum. */
const afterhours: BuilderState = {
  ...defaultState,
  fontId: "space",
  textColor: "#ffffff",
  mutedColor: "#ffb4d0",
  accentColor: "#ff2d78",
  chipColor: "#2a0d1c",
  showCardBackground: true,
  cardColor: "#0b0410",
  cardOpacity: 78,
  cardPadding: 26,
  cardCorner: "rounded",
  cardEffects: {
    ...DEFAULT_SURFACE_EFFECTS.card,
    borderEnabled: true,
    borderColor: "#ff2d78",
    borderOpacity: 34,
    borderWidth: 1,
    shadowEnabled: true,
    shadowColor: "#000000",
    shadowOpacity: 55,
    shadowDistance: 26,
    shadowBlur: 64,
    shadowAngle: 30,
  },
  cardPulse: true,
  cardPulseDirection: "cw",
  showArtwork: true,
  artPosition: "left",
  artAlignY: "center",
  artworkScale: 1.05,
  artworkCorner: 18,
  artworkShape: "rounded",
  showArtworkDivider: true,
  artworkDividerWidth: 4,
  artStyle: "vinyl",
  align: "left",
  titleVariant: "uppercase",
  titleWeight: 900,
  titleSize: 40,
  titleTracking: -0.005,
  artistVariant: "uppercase",
  artistWeight: 700,
  artistSize: 15,
  artistTracking: 0.2,
  metaSize: 13,
  artistDash: false,
  showBar: true,
  livePlacement: "nested",
  showSpectrum: true,
  spectrumHeight: 34,
  spectrumSpeed: 1.2,
  spectrumStyle: "center",
  ratingStyle: "stars",
  combineTitleArtist: false,
  showPrevious: true,
  animation: {
    entrance: phase("slide", "bottom", 520, "staggered", 80),
    exit: phase("fade", "left", 300),
    exitMode: "reverse",
    animateTrackChanges: true,
  },
  shownFields: fieldMap(["title", "artist", "label", "bpm", "key", "rating"]),
  chipFields: chipMap(["bpm", "key", "rating"]),
  fieldOrder: ORDER,
};

/* Square sleeve, acid accent, everything in mono, NOW PLAYING above the card. */
const warehouse: BuilderState = {
  ...defaultState,
  fontId: "mono",
  textColor: "#f5f5f4",
  mutedColor: "#a8a29e",
  accentColor: "#d9ff3d",
  chipColor: "#1c1917",
  showCardBackground: false,
  showTitleBackground: true,
  titleBgColor: "#000000",
  titleBgOpacity: 90,
  titleBgCorner: "square",
  showArtistBackground: false,
  showArtwork: true,
  artPosition: "left",
  artAlignY: "bottom",
  artworkScale: 1,
  artworkCorner: 0,
  artworkShape: "square",
  showArtworkDivider: true,
  artworkDividerWidth: 2,
  artStyle: "sleeve",
  align: "left",
  titleVariant: "uppercase",
  titleWeight: 800,
  titleSize: 32,
  titleTracking: 0.02,
  artistVariant: "uppercase",
  artistWeight: 600,
  artistSize: 13,
  artistTracking: 0.28,
  metaSize: 12,
  artistDash: false,
  showBar: true,
  livePlacement: "above",
  showSpectrum: false,
  ratingStyle: "numeric",
  combineTitleArtist: false,
  showPrevious: false,
  animation: {
    entrance: phase("fade", "left", 260),
    exit: phase("fade", "right", 200),
    exitMode: "custom",
    animateTrackChanges: true,
  },
  shownFields: fieldMap(["title", "artist", "label", "bpm", "key"]),
  chipFields: chipMap([]),
  fieldOrder: ORDER,
};

/* Centred serif, circular artwork above the text, warm sunset palette. */
const sunset: BuilderState = {
  ...defaultState,
  fontId: "serif",
  textColor: "#fff7ed",
  mutedColor: "#fed7aa",
  accentColor: "#ff9f45",
  chipColor: "#3b2416",
  showCardBackground: true,
  cardColor: "#1a0f0a",
  cardOpacity: 65,
  cardPadding: 28,
  cardCorner: "rounded",
  cardEffects: {
    ...DEFAULT_SURFACE_EFFECTS.card,
    borderEnabled: true,
    borderColor: "#ff9f45",
    borderOpacity: 26,
    borderWidth: 1,
    shadowEnabled: true,
    shadowColor: "#000000",
    shadowOpacity: 40,
    shadowDistance: 20,
    shadowBlur: 50,
    shadowAngle: 40,
  },
  showArtwork: true,
  artPosition: "top",
  artAlignX: "center",
  artworkScale: 1.1,
  artworkShape: "circle",
  artworkCorner: 0,
  showArtworkDivider: false,
  artStyle: "sleeve",
  align: "center",
  titleVariant: "regular",
  titleWeight: 700,
  titleSize: 46,
  titleTracking: -0.02,
  artistVariant: "italic",
  artistWeight: 500,
  artistSize: 21,
  artistTracking: 0.005,
  metaSize: 14,
  artistDash: true,
  showBar: true,
  livePlacement: "nested",
  showSpectrum: true,
  spectrumHeight: 26,
  spectrumSpeed: 0.8,
  spectrumStyle: "bottom",
  ratingStyle: "stars",
  combineTitleArtist: true,
  showPrevious: true,
  animation: {
    entrance: phase("scale", "left", 460, "staggered", 60),
    exit: phase("fade", "left", 240),
    exitMode: "reverse",
    animateTrackChanges: true,
  },
  shownFields: fieldMap(["title", "artist", "label", "remix", "bpm", "key", "rating"]),
  chipFields: chipMap(["rating"]),
  fieldOrder: ["title", "artist", "label", "bpm", "key", "rating", "remix", "length", "comment"],
};

/* A tall starting point: artwork above centred text, no bar or spectrum, so
   the composition reads as a poster rather than a strip. Its settings are a
   placeholder until the design is filled in. */
const portrait: BuilderState = {
  ...defaultState,
  accentColor: "#5389df",
  showCardBackground: true,
  cardColor: "#0d0d12",
  cardOpacity: 78,
  cardPadding: 11,
  cardEffects: {
    ...DEFAULT_SURFACE_EFFECTS.card,
    borderEnabled: true,
    borderColor: "#5389d3",
    borderOpacity: 40,
    borderWidth: 3,
    shadowEnabled: false,
    shadowColor: "#5389d3",
    shadowOpacity: 26,
    shadowDistance: 13,
    shadowBlur: 0,
    shadowAngle: 0,
    glowEnabled: true,
    glowColor: "#5389d3",
    glowOpacity: 100,
    glowSize: 20,
  },
  cardPulse: true,
  showArtwork: true,
  artPosition: "top",
  artworkScale: 1.6,
  artworkCorner: 8,
  titleSize: 36,
  titleWeight: 800,
  artistSize: 19,
  artistVariant: "regular",
  artistWeight: 100,
  artistTracking: 0.14,
  artistDash: true,
  metaSize: 12,
  fieldOrder: ORDER,
  chipFields: chipMap(["bpm", "key"]),
  animation: {
    entrance: phase("fade", "bottom", 520),
    exit: phase("fade", "bottom", 260),
    exitMode: "reverse",
    animateTrackChanges: true,
  },
};

export interface ExampleTemplate {
  id: string;
  name: string;
  state: BuilderState;
}

export const EXAMPLES: ExampleTemplate[] = [
  {
    id: "afterhours",
    name: "Afterhours",
    state: afterhours,
  },
  {
    id: "warehouse",
    name: "Warehouse Mono",
    state: warehouse,
  },
  {
    id: "sunset",
    name: "Sunset Radio",
    state: sunset,
  },
  {
    id: "portrait",
    name: "Portrait",
    state: portrait,
  },
];
