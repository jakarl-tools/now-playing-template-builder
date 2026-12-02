#!/usr/bin/env python3
"""Rebuild everything the cassette theme derives from its artwork.

    npm run assets:cassette                 # every design
    python tools/build-cassette-assets.py --design 2

The input is `theme-pics/cassette-<design>-blank.png`. Three files come out of it:

  src/assets/cassette-<design>-blank.webp      the tape: the teeth erased, and
                                      the pale stretch between the packs left at
                                      45 % so the scene shows through it
  src/assets/cassette-<design>-tape-mask.webp  alpha mask of the two brown packs, so the
                                      rotating highlight only touches tape
  src/assets/cassette-<design>-geometry.ts     hub centres, sprite sizes, the window,
                                      the coil sizes, which makeTemplate.ts reads

Nothing in that list is hand-typed, so a redrawn cassette needs one command. The
drawing is expected to keep the usual cassette layout: two round rims either side
of a window with the tape packs inside it. If the rims land somewhere the detector
cannot follow, pass their centres explicitly:

    python tools/build-cassette-assets.py --design 1 --left 418,462 --right 1097,461

Requires Pillow and numpy (`pip install pillow numpy`).
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

try:
    from PIL import Image, ImageChops, ImageDraw, ImageFilter
except ImportError:  # pragma: no cover - environment problem, not a code path
    sys.exit("Pillow is required: pip install pillow")

try:
    import numpy as np
except ImportError:  # pragma: no cover
    sys.exit("numpy is required: pip install numpy")

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "src/assets"
# Every artwork the theme offers, by the number in its file name.
DESIGNS = {
    "1": "cassette-1-blank.png",
    "2": "cassette-2-blank.png",
    "3": "cassette-3-blank.png",
    "4": "cassette-4-blank.png",
    "5": "cassette-5-blank.png",
}

# Set by configure() for the design being built.
SOURCE = ROOT / "theme-pics" / DESIGNS["1"]
TAPE_OUT = ASSETS / "cassette-1-blank.webp"
MASK_OUT = ASSETS / "cassette-1-tape-mask.webp"
GEOMETRY_OUT = ASSETS / "cassette-1-geometry.ts"


def configure(design: str) -> None:
    """Point the outputs at one design before anything is measured."""
    global SOURCE, TAPE_OUT, MASK_OUT, GEOMETRY_OUT
    SOURCE = ROOT / "theme-pics" / DESIGNS[design]
    TAPE_OUT = ASSETS / f"cassette-{design}-blank.webp"
    MASK_OUT = ASSETS / f"cassette-{design}-tape-mask.webp"
    GEOMETRY_OUT = ASSETS / f"cassette-{design}-geometry.ts"

HUB_DESIGN = "5"         # every tape spins the hub drawn on this one
HUB_SPRITE = 128         # px of the square hub sprite the reels spin
TAPE_WIDTH = 1024        # every inlined asset is downscaled to roughly this
MASK_WIDTH = 320         # px of the pack mask
PALE_ALPHA = 0.45        # opacity of the pale stretch between the packs
HUB_CLEARANCE = 0.5      # px the hole under the drawn hub runs past the hub's edge
# How much of its band each line of handwriting fills: artist above the reels,
# then title and running time below them. A drawing whose bottom band is shallow
# takes a little less, so the descenders clear the frame instead of crowding it.
TYPE_OF_ROW = (0.83, 0.95, 0.86)
TYPE_OF_ROW_BY_DESIGN = {"5": (0.83, 0.79, 0.72)}
# Where the bottom line sits, as a dip below the middle of its band in cqw: the
# line box carries the font's descender space, so a centred line reads high.
DIP_BY_DESIGN = {"5": 0.55}


def lum(pixel) -> float:
    r, g, b = pixel[0], pixel[1], pixel[2]
    return (r * 299 + g * 587 + b * 114) / 1000


def is_warm(pixel) -> bool:
    """Brown tape, rather than the pale leader, the frame or a coloured label.

    Warmth alone says nothing: orange, red, pink and yellow faces are all warm.
    What separates the tape is that it is *dark* brown — red over green over blue,
    never brighter than 155 on any channel — where printed colours are bright and
    a coloured shell is a different hue entirely.
    """
    r, g, b = pixel[0], pixel[1], pixel[2]
    return 55 < r <= 155 and r > g > b and g - b >= 8


def warm_bounds(
    image: Image.Image, band: tuple[float, float]
) -> tuple[int, int, int, int]:
    """The bounding box of the tape packs: the window the packs are seen through.

    Counted per column and row rather than taken from min/max, so a stray warm
    pixel in the label grunge cannot stretch the window. The dense core is found
    first, then widened over the packs' ragged edges. Only the rows of the block
    holding the reels are searched, which keeps a warm label face out of it.
    """
    px = image.load()
    # The window's frame reads warm along its inner edge as a thin vertical line;
    # an opening wider than that line drops it and leaves the packs.
    mask = Image.new("L", (w, h), 0)
    mp = mask.load()
    top, bottom = int(band[0]), int(band[1])
    for y in range(max(0, top), min(h, bottom)):
        for x in range(int(w * 0.15), int(w * 0.85)):
            p = px[x, y]
            if p[3] > 200 and is_warm(p):
                mp[x, y] = 255
    mask = mask.filter(ImageFilter.MinFilter(9))
    mp = mask.load()
    cols = [0] * w
    rows = [0] * h
    for y in range(max(0, top), min(h, bottom)):
        for x in range(int(w * 0.15), int(w * 0.85)):
            if mp[x, y]:
                cols[x] += 1
                rows[y] += 1
    if not max(cols) or not max(rows):
        sys.exit(f"No brown tape found in {SOURCE.name}: is this the right drawing?")

    def span(counts: list[int], length: int) -> tuple[int, int]:
        peak = max(counts)
        hits = [i for i, v in enumerate(counts) if v > peak * 0.15]
        if not hits:
            sys.exit(f"No tape packs found in {SOURCE.name}: is this the right drawing?")
        # Both packs, and the pale leader's gap between them, are inside the window.
        low, high = hits[0], hits[-1]
        edge = max(2.0, peak * 0.01)
        while low > 0 and counts[low - 1] > edge:
            low -= 1
        while high < length - 1 and counts[high + 1] > edge:
            high += 1
        return low, high

    x0, x1 = span(cols, w)
    y0, y1 = span(rows, h)
    return x0, y0, x1, y1


def rim_points(centre: tuple[float, float]) -> np.ndarray:
    """Points where a ray leaving `centre` crosses the rim's dark-to-light edge."""
    points: list[tuple[float, float]] = []
    cx, cy = centre
    px = image.load()
    for step in range(0, 360, 2):
        th = math.radians(step)
        previous = None
        for r in range(55, 125):
            x, y = int(cx + math.cos(th) * r), int(cy + math.sin(th) * r)
            if x < 0 or y < 0 or x >= w or y >= h:
                break
            p = px[x, y]
            value = lum(p) if p[3] > 150 else -1
            if previous is not None and previous < 70 < 110 <= value:
                points.append((cx + math.cos(th) * r, cy + math.sin(th) * r))
                break
            previous = value
    return np.array(points, dtype=float)


def fit_circle(points: np.ndarray) -> tuple[float, float, float]:
    """Algebraic least-squares circle."""
    x, y = points[:, 0], points[:, 1]
    a = np.column_stack([x, y, np.ones(len(x))])
    b = x * x + y * y
    (d, e, f), *_ = np.linalg.lstsq(a, b, rcond=None)
    cx, cy = d / 2, e / 2
    return cx, cy, math.sqrt(f + cx * cx + cy * cy)


def find_hub(seed: tuple[float, float], label: str) -> tuple[float, float, float]:
    """Refine a rim seed into its true circle.

    The rim is grungy and partly hidden by the housing, so a plain fit lands a few
    pixels off. Refitting on the best-fitting 80 % of the rays throws those patches
    away and converges within about half a pixel on the clean artwork.
    """
    points = rim_points(seed)
    if len(points) < 40:
        sys.exit(
            f"Could not trace the {label} rim from {seed}: pass its centre with "
            f"--{label} x,y"
        )
    residual = math.inf
    for _ in range(4):
        cx, cy, radius = fit_circle(points)
        spread = np.abs(np.hypot(points[:, 0] - cx, points[:, 1] - cy) - radius)
        keep = spread <= np.quantile(spread, 0.8)
        residual = float(spread[keep].mean())
        points = points[keep]
    # A rim drawn with teeth reads a few pixels either side of the circle, so the
    # tolerance grows with the rim rather than being one number for every drawing.
    tolerance = max(2.5, radius * 0.06)
    if residual > tolerance:
        sys.exit(
            f"The {label} rim is not circular enough to fit ({residual:.1f}px mean "
            f"residual, {tolerance:.1f} allowed): pass its centre with --{label} x,y"
        )
    return cx, cy, radius


def measure_pack(window: tuple[int, int, int, int], hub: tuple[float, float, float]) -> float:
    """How far the tape pack reaches from its hub, out to where the brown ends.

    The packs are the brown columns of the window; the pale leader between them is
    the gap. Splitting on the nearer hub would cut at the window's middle, which is
    still brown on the left, so the highlight disc would run past the tape edge --
    the sweep has to stop exactly where the tape does.
    """
    x0, y0, x1, y1 = window
    px = image.load()
    counts = [0] * w
    for y in range(int(y0), int(y1)):
        for x in range(int(x0), int(x1)):
            p = px[x, y]
            if p[3] > 200 and is_warm(p):
                counts[x] += 1
    peak = max(counts) or 1
    brown = [x for x in range(int(x0), int(x1)) if counts[x] > peak * 0.15]
    gap = max(4, (x1 - x0) // 40)
    runs: list[list[int]] = [[brown[0], brown[0]]]
    for x in brown[1:]:
        if x - runs[-1][1] > gap:
            runs.append([x, x])
        else:
            runs[-1][1] = x
    cx, _, _ = hub
    if cx < (x0 + x1) / 2:            # left hub: its pack ends at the first run's end
        edge = min((run[1] for run in runs if run[1] > x0), default=x1)
        reach = edge - cx
    else:                             # right hub: its pack starts at the last run
        edge = max((run[0] for run in runs if run[0] < x1), default=x0)
        reach = cx - edge
    return reach if reach > 0 else (x1 - x0) / 2


def write_pack_mask(source: Image.Image, window: tuple[int, int, int, int]) -> Image.Image:
    """Alpha mask of the two brown packs, at mask resolution."""
    x0, y0, x1, y1 = window
    crop = source.crop((x0, y0, x1, y1)).convert("RGB")
    ww, wh = crop.size
    mask = Image.new("L", (ww, wh), 0)
    mp, cp = mask.load(), crop.load()
    for y in range(wh):
        for x in range(ww):
            if is_warm(cp[x, y]):
                mp[x, y] = 255
    # grow a little so the pack's darker shading is included, then soften the edge
    grown = mask.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(3))
    mask = grown.point(lambda v: 0 if v < 50 else min(255, int((v - 50) * 255 / 140)))
    rgba = crop.convert("RGBA")
    rgba.putalpha(mask)
    rgba.resize((MASK_WIDTH, round(wh * MASK_WIDTH / ww)), Image.LANCZOS).save(
        MASK_OUT, "WEBP", quality=88, method=6
    )
    return mask


def hub_outer(cx: float, cy: float, rim: float) -> float:
    """The hub's own outer edge: past the geared rim there is usually a pale ring
    before the block's dark border. Erasing only to the rim leaves that ring's own
    outlines showing inside the drawn hub, so measure where the pale run ends."""
    px = image.load()
    rays = []
    for step in range(36):
        angle = step * math.pi / 18
        outer = rim + HUB_CLEARANCE
        misses = 0
        r = rim + 1.0
        while r < rim + 16:
            x, y = int(cx + math.cos(angle) * r), int(cy + math.sin(angle) * r)
            pale = False
            if 0 <= x < w and 0 <= y < h:
                rr, gg, bb, aa = px[x, y]
                pale = aa > 0 and (0.2126 * rr + 0.7152 * gg + 0.0722 * bb) > 140
            if pale:
                outer, misses = r, 0
            else:
                misses += 1
                if misses >= 3:
                    break
            r += 0.5
        rays.append(outer)
    rays.sort()
    return rays[len(rays) // 2]


def erase_teeth(hubs: list[tuple[float, float, float]]) -> None:
    tp = image.load()
    for cx, cy, radius in hubs:
        cut = radius + HUB_CLEARANCE
        for y in range(int(cy - cut) - 1, int(cy + cut) + 2):
            for x in range(int(cx - cut) - 1, int(cx + cut) + 2):
                if 0 <= x < w and 0 <= y < h and math.hypot(x - cx, y - cy) <= cut:
                    tp[x, y] = (0, 0, 0, 0)


def strip_painted_background(img: Image.Image) -> None:
    """Drop a drawn checkerboard, so an artwork saved with a background still lays over the scene.

    A real transparent background is already alpha 0 at the border; a drawn one is
    opaque grey there. The drawing's body is the largest connected run of pixels
    that are not that grey, and everything reachable from the border *around* the
    body is cleared. Clearing by reach instead of by colour keeps the light detail
    inside the body -- the teeth on a rim, the leader in the window -- which is the
    same grey as the checkerboard.
    """
    ww, hh = img.size
    px = img.load()
    border = [(x, 0) for x in range(0, ww, 13)] + [(x, hh - 1) for x in range(0, ww, 13)]
    border += [(0, y) for y in range(0, hh, 13)] + [(ww - 1, y) for y in range(0, hh, 13)]
    if sum(1 for x, y in border if px[x, y][3]) < len(border) * 0.2:
        return

    def drawn_grey(x: int, y: int) -> bool:
        r, g, b, a = px[x, y]
        return a > 0 and min(r, g, b) >= 178 and max(r, g, b) - min(r, g, b) <= 14

    seen = bytearray(ww * hh)
    body: list[int] = []
    for start in range(ww * hh):
        if seen[start] or drawn_grey(start % ww, start // ww):
            continue
        seen[start] = 1
        stack = [start]
        run = []
        while stack:
            i = stack.pop()
            run.append(i)
            x, y = i % ww, i // ww
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < ww and 0 <= ny < hh:
                    j = ny * ww + nx
                    if not seen[j] and not drawn_grey(nx, ny):
                        seen[j] = 1
                        stack.append(j)
        if len(run) > len(body):
            body = run
    if len(body) < 0.25 * ww * hh:
        print(f"  note        {SOURCE.name} has no drawn background to drop")
        return

    inside = bytearray(ww * hh)
    for i in body:
        inside[i] = 1
    # Everything the border can reach without crossing the body is background.
    outside = bytearray(ww * hh)
    edges = list(range(0, ww)) + list(range((hh - 1) * ww, ww * hh))
    edges += [y * ww for y in range(hh)] + [y * ww + ww - 1 for y in range(hh)]
    stack = []
    for i in edges:
        if not inside[i] and not outside[i]:
            outside[i] = 1
            stack.append(i)
    while stack:
        i = stack.pop()
        x, y = i % ww, i // ww
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < ww and 0 <= ny < hh:
                j = ny * ww + nx
                if not inside[j] and not outside[j]:
                    outside[j] = 1
                    stack.append(j)
    for y in range(hh):
        base = y * ww
        for x in range(ww):
            if outside[base + x] and px[x, y][3]:
                px[x, y] = (0, 0, 0, 0)


def soften_pale_band(window: tuple[int, int, int, int], pack_mask: Image.Image) -> None:
    """Let the scene through the pale stretch between the packs, fading at their edges.

    Only the leader is softened, not every non-tape pixel of the window: the band
    between the packs is measured from the drawing, so a window that also holds a
    strip of frame shadow keeps its shadow opaque.
    """
    x0, y0, x1, y1 = window
    ww, wh = x1 - x0, y1 - y0
    px = image.load()
    cols = [0] * ww
    rows = [0] * wh
    for y in range(y0, y1):
        for x in range(x0, x1):
            p = px[x, y]
            if p[3] > 200 and is_warm(p):
                cols[x - x0] += 1
                rows[y - y0] += 1
    if not max(cols) or not max(rows):
        return
    col_peak, row_peak = max(cols), max(rows)
    # The leader is the widest column run with no tape in it, between the packs.
    sparse = [i for i, v in enumerate(cols) if v <= col_peak * 0.15]
    if not sparse:
        return
    runs: list[list[int]] = [[sparse[0], sparse[0]]]
    for i in sparse[1:]:
        if i == runs[-1][1] + 1:
            runs[-1][1] = i
        else:
            runs.append([i, i])
    # The leader sits in the middle of the window; a pale patch inside a pack
    # (the light cone where the tape is wound) can be just as wide.
    middle = ww / 2
    gap_low, gap_high = min(runs, key=lambda run: abs((run[0] + run[1]) / 2 - middle))
    band_rows = [i for i, v in enumerate(rows) if v > row_peak * 0.15]
    row_low, row_high = band_rows[0], band_rows[-1]

    span = Image.new("L", (ww, wh), 0)
    ImageDraw.Draw(span).rectangle((gap_low, row_low, gap_high, row_high), fill=255)
    keep = span.filter(ImageFilter.GaussianBlur(2))

    inverted = pack_mask.point(lambda v: 255 - v).resize((ww, wh), Image.LANCZOS)
    full = Image.new("L", (w, h), 0)
    full.paste(ImageChops.multiply(inverted, keep), (x0, y0))
    full = full.filter(ImageFilter.GaussianBlur(2))
    fp, tp = full.load(), image.load()
    for y in range(y0, y1):
        for x in range(x0, x1):
            weight = fp[x, y] / 255
            if weight <= 0:
                continue
            r, g, b, a = tp[x, y]
            if a:
                tp[x, y] = (r, g, b, int(a * (1 - (1 - PALE_ALPHA) * weight)))


def fmt(value: float, places: int) -> str:
    text = f"{value:.{places}f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text


def measure_label(
    source: Image.Image, band: tuple[float, float]
) -> tuple[float, float, float, float]:
    """The face plate the handwriting sits on, as left/top/right/bottom in pixels.

    That plate is the light field inside the shell, whatever it is printed with:
    white paper, a cream-and-red face, neon stripes. It is grown from two seeds on
    the middle column, above and below the reel block -- the block cuts the plate
    in two -- and stops at the dark frame, so a shell as bright as the plate but
    outside that frame is never part of the box.
    """
    ww, hh = source.size
    px = source.load()

    def lit(pixel) -> bool:
        return pixel[3] > 200 and lum(pixel) > 100

    visited = bytearray(ww * hh)
    boxes: list[tuple[int, int, int, int]] = []
    for anchor in (band[0] - 40, band[1] + 40):
        sx = ww // 2
        sy = None
        for step in range(0, 400):
            for candidate in (int(anchor) - step, int(anchor) + step):
                if 0 <= candidate < hh and lit(px[sx, candidate]):
                    sy = candidate
                    break
            if sy is not None:
                break
        if sy is None:
            sys.exit(f"No label plate found in {SOURCE.name}: is this the right drawing?")
        visited[sy * ww + sx] = 1
        stack = [(sx, sy)]
        minx = maxx = sx
        miny = maxy = sy
        while stack:
            x, y = stack.pop()
            minx, maxx = min(minx, x), max(maxx, x)
            miny, maxy = min(miny, y), max(maxy, y)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < ww and 0 <= ny < hh:
                    i = ny * ww + nx
                    if not visited[i] and lit(px[nx, ny]):
                        visited[i] = 1
                        stack.append((nx, ny))
        boxes.append((minx, miny, maxx, maxy))
    return (
        min(b[0] for b in boxes),
        min(b[1] for b in boxes),
        max(b[2] for b in boxes),
        max(b[3] for b in boxes),
    )


def measure_housing(source: Image.Image) -> tuple[int, int]:
    """The dark block holding the reels, which the label's type has to sit around.

    Read as the band of rows across the middle of the drawing that are mostly dark:
    the block is the only wide dark thing between the label's light bands, whether
    they are white paper or a printed face. Found before the window, so a warm label
    cannot be mistaken for tape.
    """
    px = source.load()
    x_from, x_to = int(w * 0.3), int(w * 0.7)
    rows: list[int] = []
    for y in range(int(h * 0.1), int(h * 0.9)):
        total = dark = 0
        for x in range(x_from, x_to, 3):
            total += 1
            p = px[x, y]
            if p[3] > 200 and lum(p) < 90:
                dark += 1
        if total and dark / total > 0.3:
            rows.append(y)
    if not rows:
        sys.exit(f"No reel block found in {SOURCE.name}: expected a dark bar across the middle")
    runs: list[list[int]] = [[rows[0]]]
    for y in rows[1:]:
        if y == runs[-1][-1] + 1:
            runs[-1].append(y)
        else:
            runs.append([y])
    band = max(runs, key=len)
    if len(band) < 40:
        sys.exit(
            f"The reel block in {SOURCE.name} is only {len(band)} px tall: check the drawing"
        )
    return band[0], band[-1]


def measure_label_trim(source: Image.Image) -> float:
    """The transparent margin left of the shell, as a share of the tape's width.

    The stylesheet shifts the tape by this so its shell, not its empty border, sits
    on the overlay's edge. A drawing with no margin measures zero.
    """
    alpha = source.getchannel("A").point(lambda v: 255 if v >= 8 else 0)
    box = alpha.getbbox()
    if not box:
        sys.exit(f"{SOURCE.name} is blank: every pixel is transparent")
    return box[0] / w


def measure_top_trim(source: Image.Image) -> float:
    """The transparent margin above the shell, as a share of the tape's height.

    The sticker is clamped below this, so it always looks stuck on the cassette
    instead of hanging off its top edge.
    """
    alpha = source.getchannel("A").point(lambda v: 255 if v >= 8 else 0)
    box = alpha.getbbox()
    if not box:
        sys.exit(f"{SOURCE.name} is blank: every pixel is transparent")
    return box[1] / source.size[1]


def write_hub_sprite(source: Image.Image, cx: float, cy: float,
                     outer: float, side: str) -> None:
    """The printed hub itself, cropped as a square sprite with its middle cut out.

    Drawing a hub from scratch never matched the artwork, so this keeps the drawing's
    own teeth and pale ring and only empties the gear-shaped middle. The cut follows
    the rim's inner edge rather than a colour: one tape's hub centre is white and
    another's is the same pale grey as its ring, so white alone would miss it.
    """
    box = int(round(2 * outer + 1))
    left, top = int(round(cx - box / 2)), int(round(cy - box / 2))
    crop = source.crop((left, top, left + box, top + box)).convert("RGBA")
    px = crop.load()
    mid = (box - 1) / 2

    # Where the black rim starts, going outward from the middle at each angle.
    steps = 360
    inner = []
    for step in range(steps):
        angle = step * 2 * math.pi / steps
        reach = 0.0
        for r in range(2, int(box * 0.9)):
            x, y = int(mid + math.cos(angle) * r), int(mid + math.sin(angle) * r)
            if not (0 <= x < box and 0 <= y < box):
                break
            p = px[x, y]
            if p[3] > 0 and 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] < 120:
                reach = r
                break
        inner.append(reach)
    if max(inner) < 4:
        inner = [0.0] * steps  # no rim found: leave the sprite alone

    for y in range(box):
        for x in range(box):
            dx, dy = x - mid, y - mid
            r = math.hypot(dx, dy)
            angle = (math.atan2(dy, dx) + 2 * math.pi) % (2 * math.pi)
            reach = inner[int(angle / (2 * math.pi) * steps) % steps]
            if reach > 2 and r < reach - 1:
                p = px[x, y]
                px[x, y] = (p[0], p[1], p[2], 0)

    crop.resize((HUB_SPRITE, HUB_SPRITE), Image.LANCZOS).save(
        ASSETS / f"cassette-hub-{side}.webp", "WEBP", quality=90, method=6
    )


def write_geometry(
    design: str,
    hubs: list[tuple[float, float, float]],
    window: tuple[int, int, int, int],
    packs: list[float],
    label: tuple[float, float, float, float],
    housing: tuple[float, float],
    trim: float,
    top_trim: float,
) -> None:
    x0, y0, x1, y1 = window
    win_w, win_h = x1 - x0, y1 - y0
    reels, coils = [], []

    for index, (cx, cy, radius) in enumerate(hubs):
        # One pixel wider than the hole it sits over, so the hub's own grey laps onto
        # the printed rim instead of leaving a hairline of backdrop at the seam.
        box = 2 * radius + 1  # the hub sprite is cropped to exactly this
        reels.append(
            f"    {{ left: {fmt(cx / w * 100, 3)}, top: {fmt(cy / h * 100, 3)}, "
            f"width: {fmt(box / w * 100, 2)} }},"
        )
        coils.append(
            f"    {{ left: {fmt((cx - x0) / win_w * 100, 1)}, "
            f"top: {fmt((cy - y0) / win_h * 100, 1)}, "
            f"width: {fmt(2 * packs[index] / win_w * 100, 1)} }},"
        )

    # The label is split into three rows: the band above the reel window, the window
    # itself, and the band below it. Each line of handwriting is centred in its band.
    left, top, right, bottom = label
    label_h = bottom - top
    h0, h1 = housing
    rows = [
        (h0 - top) / label_h * 100,
        (h1 - h0) / label_h * 100,
        (bottom - h1) / label_h * 100,
    ]
    # Type is a share of the band it sits in, expressed against the tape's width (the
    # unit the stylesheet uses), so a bigger or smaller label scales it with it.
    fill = TYPE_OF_ROW_BY_DESIGN.get(design, TYPE_OF_ROW)
    dip = DIP_BY_DESIGN.get(design, 0.0)

    def size(ratio: float, row: float) -> str:
        band = label_h * row / 100
        return fmt(band * ratio * 100 / w, 2)

    GEOMETRY_OUT.write_text(
        "\n".join(
            [
                "/**",
                " * Positions of the cassette artwork, in percent.",
                " *",
                " * Generated by tools/build-cassette-assets.py from",
                f" * theme-pics/{SOURCE.name}. Do not edit by hand: redraw the",
                " * artwork and run `npm run assets:cassette` instead.",
                " */",
                "export const CASSETTE_GEOMETRY = {",
                "  /** Width over height of the drawing, so the tape fits the overlay both ways. */",
                f"  aspect: {fmt(w / h, 4)},",
                "  /** Hub centres and teeth-sprite widths, as a share of the tape. */",
                "  reels: [",
                *reels,
                "  ],",
                "  /** The window the tape packs show through. */",
                "  window: {",
                f"    left: {fmt(x0 / w * 100, 2)},",
                f"    top: {fmt(y0 / h * 100, 2)},",
                f"    width: {fmt(win_w / w * 100, 2)},",
                f"    height: {fmt(win_h / h * 100, 2)},",
                "  },",
                "  /** Highlight discs: centre and diameter as a share of the window. */",
                "  coils: [",
                *coils,
                "  ],",
                "  /** The face plate the handwriting sits on, as edges of the tape. */",
                "  label: {",
                f"    left: {fmt(left / w * 100, 2)},",
                f"    top: {fmt(top / h * 100, 2)},",
                f"    right: {fmt(right / w * 100, 2)},",
                f"    bottom: {fmt(bottom / h * 100, 2)},",
                "  },",
                "  /** The label's three bands: above the reels, the reels, below them. */",
                f"  rows: [{fmt(rows[0], 2)}, {fmt(rows[1], 2)}, {fmt(rows[2], 2)}],",
                "  /**",
                "   * Transparent margin the drawing keeps on its left, as a share of the",
                "   * tape's width: the stylesheet pulls the tape by this so it sits on the",
                "   * overlay's edge.",
                "   */",
                f"  trim: {fmt(trim, 4)},",
                "  /** Transparent margin above the shell, as a share of the tape's height. */",
                f"  topTrim: {fmt(top_trim, 4)},",
                "  /** Handwriting size in cqw (percent of the tape's width). */",
                "  type: {",
                f"    artist: {size(fill[0], rows[0])},",
                f"    title: {size(fill[1], rows[2])},",
                f"    length: {size(fill[2], rows[2])},",
                "  },",
                "  /** How far the bottom line dips below the middle of its band, in cqw. */",
                f"  dip: {fmt(dip, 2)},",
                "} as const;",
                "",
            ]
        ),
        encoding="utf-8",
    )


def build(design: str, args: argparse.Namespace) -> None:
    global image, w, h

    configure(design)

    if not SOURCE.exists():
        sys.exit(f"Missing artwork: {SOURCE}")
    image = Image.open(SOURCE).convert("RGBA")
    strip_painted_background(image)
    w, h = image.size

    housing = measure_housing(image)
    window = warm_bounds(image, housing)
    x0, y0, x1, y1 = window
    if not (housing[0] < y0 and y1 < housing[1]):
        sys.exit(
            f"The tape window {window} does not sit inside the reel block {housing} "
            f"of {SOURCE.name}: check the drawing"
        )
    win_w, win_h = x1 - x0, y1 - y0
    middle = (y0 + y1) / 2

    # The rims sit either side of the window at its vertical middle; the exact
    # offset depends on the drawing, so this is a seed the edge fit refines.
    seeds = [
        tuple(float(v) for v in args.left.split(",")) if args.left
        else (x0 - 0.45 * win_w, middle),
        tuple(float(v) for v in args.right.split(",")) if args.right
        else (x1 + 0.45 * win_w, middle),
    ]
    hubs = [find_hub(seed, label) for seed, label in zip(seeds, ("left", "right"))]
    # The two rims are drawn symmetric and identical, so a matching pair is a good
    # sign and a mismatch means one of them lost the edge to its teeth. The wider
    # one is the true rim; trace the other from its mirror across the window.
    left_hub, right_hub = hubs
    if abs(left_hub[2] - right_hub[2]) > max(left_hub[2], right_hub[2]) * 0.06:
        if left_hub[2] >= right_hub[2]:
            good, index, side = left_hub, 1, "right"
        else:
            good, index, side = right_hub, 0, "left"
        hubs[index] = find_hub((2 * ((x0 + x1) / 2) - good[0], good[1]), side)

    # Erase and draw to the hub's own outer edge, not just the geared rim, so the
    # printed pale ring and its outlines do not poke out around the drawn hub.
    outer = max(hub_outer(cx, cy, radius) for cx, cy, radius in hubs)
    hubs = [(cx, cy, outer) for cx, cy, _ in hubs]

    packs = [measure_pack(window, hub) for hub in hubs]
    label = measure_label(image, housing)
    # Whatever transparent margin the drawing keeps on the left of the shell.
    trim = measure_label_trim(image)

    # The mask comes from the untouched drawing: by the time the tape is written
    # the rims have been emptied.
    pristine = Image.open(SOURCE).convert("RGBA")
    strip_painted_background(pristine)
    top_trim = measure_top_trim(pristine)
    pack_mask = write_pack_mask(pristine, window)
    if design == HUB_DESIGN:  # one hub serves every tape
        for side, (cx, cy, _) in zip(("l", "r"), hubs):
            write_hub_sprite(pristine, cx, cy, outer, side)
    erase_teeth(hubs)
    soften_pale_band(window, pack_mask)

    image.resize((TAPE_WIDTH, round(h * TAPE_WIDTH / w)), Image.LANCZOS).save(
        TAPE_OUT, "WEBP", quality=88, method=6
    )

    write_geometry(design, hubs, window, packs, label, housing, trim, top_trim)

    print(f"design {design}     {SOURCE.relative_to(ROOT).as_posix()} ({w}x{h})")
    for side, (cx, cy, radius), reach in zip(("left", "right"), hubs, packs):
        print(
            f"  {side:<11} hub ({cx:.1f}, {cy:.1f}) rim r={radius:.1f}px "
            f"pack r={reach:.1f}px"
        )
    print(f"  window      {x0},{y0} .. {x1},{y1}")
    print(f"  label       {label[0]:.0f},{label[1]:.0f} .. {label[2]:.0f},{label[3]:.0f}")
    print(f"  reel block  {housing[0]:.0f} .. {housing[1]:.0f}")
    print(f"  left trim   {trim * 100:.2f}% of the tape width")
    for path in (TAPE_OUT, MASK_OUT, GEOMETRY_OUT):
        print(f"  wrote       {path.relative_to(ROOT).as_posix()} ({path.stat().st_size} B)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--design",
        default="all",
        help=f"artwork to build: {', '.join(DESIGNS)} or all (default)",
    )
    parser.add_argument("--left", help="left hub centre as x,y in source pixels")
    parser.add_argument("--right", help="right hub centre as x,y in source pixels")
    args = parser.parse_args()

    if args.design == "all":
        if args.left or args.right:
            sys.exit("--left/--right are per design: pass --design N with them")
        designs = sorted(DESIGNS)
    elif args.design in DESIGNS:
        designs = [args.design]
    else:
        sys.exit(f"Unknown design {args.design!r}: choose {', '.join(DESIGNS)} or all")

    for design in designs:
        build(design, args)
        if design != designs[-1]:
            print()


if __name__ == "__main__":
    main()
