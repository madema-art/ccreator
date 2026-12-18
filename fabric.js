import { braPattern, bustAnchor } from "./foundation.js";
import { briefCut } from "./fit.js";
import { nightiePanel, waist } from "./nightie.js";
import { liningOpacity, nightie, selection } from "./intimates.js";

const tau = 2 * Math.PI;
const clamp = (n) => Math.max(0, Math.min(1, n));
function rgb(color) {
  return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
}
export function dye(item) {
  if (!item) return;
  const main = rgb(item.color);
  return {
    ...item,
    main,
    edge: item.nightie
      ? main
      : item.trim
        ? rgb(item.trim)
        : main.map((x) => x * 0.76 + 42),
  };
}
// A repeating tile in body space keeps the motifs continuous across UV islands.
export function weave(fabric, x, y) {
  if (fabric === "Dotted mesh")
    return Math.hypot(x * 2 - Math.round(x * 2), y * 2 - Math.round(y * 2)) <
      0.206
      ? 1
      : 0.36;
  if (fabric === "Rib knit") return 0.77 + 0.23 * Math.cos(x * 23) ** 2;
  if (fabric === "Diamond")
    return (
      0.29 +
      0.71 * clamp(1.5 - 6 * Math.abs(Math.cos(tau * x) + Math.cos(tau * y)))
    );
  if (fabric === "Lace") {
    const u = x - Math.round(x),
      v = y - Math.round(y);
    const angle = Math.atan2(u, v),
      radius = Math.hypot(u, v);
    const petal = Math.abs(radius - 0.258 - 0.105 * Math.cos(5 * angle));
    const vine = Math.abs(Math.cos(tau * x) + Math.cos(tau * y));
    return (
      0.21 +
      0.7 * clamp((0.094 - petal) * 20) +
      0.52 * clamp((0.28 - vine) * 5) +
      0.65 * clamp((0.12 - radius) * 18)
    );
  }
  if (fabric === "Fishnet") {
    const a = (x + y) * 2,
      b = (x - y) * 2;
    return (
      0.04 +
      0.95 *
        clamp(
          1.22 -
            9 *
              Math.min(
                Math.abs(a - Math.round(a)),
                Math.abs(b - Math.round(b)),
              ),
        )
    );
  }
  if (fabric === "Chiffon")
    return 0.62 + 0.16 * Math.sin(12 * x + Math.sin(3 * y)) ** 2;
  if (fabric === "Polyester")
    return 0.91 + 0.09 * Math.cos(18 * x + 8 * y) ** 2;
  if (fabric === "Nylon") return 0.84 + 0.11 * Math.cos(x * 13) ** 2;
  return 1;
}
// Mark the panels on the original body so a wider stance, different heel
// height or larger abdomen cannot slide the seams around the surface.
export function vintagePanel(side, t, z, y, leg = 0) {
  const rise = waist + 0.028 - t;
  if (rise < 0) return;
  if (rise < 0.017) return rise < 0.002 || rise > 0.015 ? "binding" : "waist";
  if (y < 0.055 && z > 0.076) return z < 0.079 ? "binding" : "toe";
  const end = Math.abs(z - 0.032) / 0.057;
  if (end < 1 && t > -0.094 && t < -0.019) {
    const width = 0.017 * (1 - end ** 2) - 0.03 * Math.abs(leg);
    if (side < width) return side > width - 0.002 ? "gusset seam" : "gusset";
  }
  const top = t + 0.079 - (0.022 * side) / 0.12;
  if (Math.abs(top) < 0.0018 || (top > 0 && side < 0.0015)) return "binding";
  return top > 0 ? "reinforced" : "leg";
}

// Rasterize the fitted layers on the existing atlas after body deformation.
// A pixel stores the composited fabric, never a duplicated shell.
export function knit(
  settings,
  hero,
  { idx, pos, fitted, uv, armWeight, thighBalance, hip, cup, brief: cut },
) {
  const pick = (slot) => dye(selection(settings, slot));
  const slip = dye(nightie(settings, hero.params));
  const body = pick("body"),
    hose = pick("hose"),
    gusset =
      hose?.pantyhose &&
      dye({
        color: hose.gussetColor,
        opacity: hose.gussetOpacity,
        fabric: "Nylon",
      }),
    belt = pick("belt"),
    bra = hero.params.top === "bikini_top" && pick("bra"),
    brief = dye(cut);
  if (!body && !hose && !belt && !bra && !brief && !slip) return;
  const { width: w, height: h } = hero.atlas.canvas;
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const ctx = layer.getContext("2d"),
    image = ctx.createImageData(w, h),
    pixels = image.data;
  const H = hero.height;
  const pattern =
    bra?.fittedCup && bra.id !== "pasties"
      ? braPattern(bra, bustAnchor(idx, pos, uv, H, hip), settings.breastSize)
      : null;
  let under = 0.166;
  if (cup?.length) {
    let min = Infinity;
    for (const i of cup) min = Math.min(min, pos[i * 3 + 1] / H - hip);
    under = Math.min(0.193, Math.max(0.07, min + 0.004));
  }
  const stocking = hose?.height ?? (hose?.knee ? -0.285 : -0.11);
  let depth = 0.062;
  if (brief)
    for (const i of idx) {
      const y = pos[i * 3 + 1] / H - hip;
      if (Math.abs(pos[3 * i]) < H * 0.003 && y > -0.071)
        depth = Math.max(depth, -y + 0.007);
    }
  const width = settings.gusset ?? 0.5;
  let red, green, blue, alpha, u, v;
  function paint(
    item,
    edge = false,
    pattern = item.fabric,
    opacity = item.opacity,
    brightness = 1,
  ) {
    const a = opacity * (edge ? 1 : clamp(weave(pattern, u, v)));
    if (a <= 0) return;
    const c = edge ? item.edge : item.main;
    const sheen =
      brightness *
      (pattern === "Satin"
        ? 1 + 0.18 * Math.cos(4 * u)
        : pattern === "Velvet"
          ? 0.83
          : 1);
    const prev = alpha * (1 - a);
    alpha = a + prev;
    red = (prev * red + a * c[0] * sheen) / alpha;
    green = (prev * green + a * c[1] * sheen) / alpha;
    blue = (prev * blue + a * c[2] * sheen) / alpha;
  }
  function sewNightie(side, t, z, arm) {
    const panel = nightiePanel(side, t, z, arm);
    if (!panel) return;
    if (panel.bind) return paint(slip, true, "Solid");
    // The lining is part of the garment. Fade it out below the standard
    // chiffon opacity and keep the waist and free hem sheer.
    if (panel.lining) {
      const backing = clamp(slip.opacity / liningOpacity);
      paint(slip, false, "Solid", backing * panel.lining);
    }
    paint(slip, false, slip.fabric, slip.opacity * (t < waist ? 0.32 : 1));
  }
  function stitch(pixel, x, y, z, arm, X, Y, Z, leg) {
    const t = y - hip,
      side = Math.abs(x);
    red = green = blue = alpha = 0;
    // Sample the pattern on the final surface while locating cut lines on
    // the rest body. The same motif repeats more often on a larger garment.
    u = (X + 0.52 * Z) * 31;
    v = (Y - 0.35 * Z) * 31;
    if (body) {
      const neckline = body.high
        ? 0.309
        : body.bare
          ? 0.24
          : body.halter
            ? 0.305
            : 0.256 + Math.min(0.055, side * 0.7);
      const sleeve = body.sleeve
        ? side < 0.252
        : body.cap
          ? side < 0.147
          : false;
      const armhole = body.halter ? side < 0.123 - 0.58 * (t - 0.15) : !arm;
      const hem = body.leotard
        ? -0.088 + Math.min(0.102, side * 1.04)
        : body.short
          ? -0.145
          : -1;
      if (
        t >= hem &&
        t < neckline &&
        (arm ? sleeve : t < 0.13 || sleeve || armhole)
      )
        paint(
          body,
          t - hem < 0.004 ||
            neckline - t < 0.005 ||
            (arm && side > (body.cap ? 0.14 : 0.245)),
        );
    }
    if (pattern) {
      const seam = pattern(side, t, z, arm);
      if (seam)
        paint(
          bra,
          seam === 2,
          "Solid",
          bra.opacity,
          seam === 2 ? 1 : 0.72 + 0.28 * clamp(weave(bra.fabric, u, v)),
        );
    }
    if (arm) {
      if (slip) sewNightie(side, t, z, arm);
      return write(pixel);
    }
    if (hose && !hose.pantyhose) {
      const limit = hose.full ? 0.066 : stocking;
      const band = limit - t;
      if (band >= 0)
        paint(
          hose,
          band < 0.005 ||
            (hose.stripe && Math.abs(band - 0.015) < 0.003) ||
            Math.abs(band - 0.03) < 0.003 ||
            (hose.seam && z < 0 && Math.abs(side - 0.064) < 0.002),
          hose.lace && band < 0.03 ? "Lace" : hose.fabric,
        );
    }
    if (brief) {
      const seam = briefCut(brief, side, t, z > 0.01, width, depth, z);
      if (seam) {
        const edge = seam === 2;
        const grain = edge ? 1 : clamp(weave(brief.fabric, u, v));
        paint(brief, edge, "Solid", brief.opacity, 0.62 + 0.38 * grain);
      }
    }
    // Composite the stockings over any selected brief. The insert replaces
    // the nylon here, so either dye can go fully clear independently.
    if (gusset) {
      const panel = vintagePanel(side, t, z, y, leg);
      if (panel) {
        const insert = panel === "gusset" || panel === "gusset seam";
        const cloth = insert ? gusset : hose;
        const edging = panel === "binding" || panel === "gusset seam";
        const density =
          insert || panel === "leg"
            ? 1
            : panel === "reinforced"
              ? 1.5
              : panel === "binding"
                ? 3
                : 2.45;
        const opacity = 1 - (1 - cloth.opacity) ** density;
        const weaveType = panel === "waist" ? "Rib knit" : "Nylon";
        const grain = edging ? 1 : weave(weaveType, u, v);
        paint(
          cloth,
          edging,
          "Solid",
          opacity * (grain + (1 - grain) * opacity),
          // Thread contrast is separate from coverage so opaque nylon
          // still has a weave and a clear panel leaves no tint behind.
          edging
            ? 0.93
            : 1 + 0.28 * (grain - 0.9) + 0.026 * Math.sin(18 * u + 7 * v),
        );
      }
    }
    if (bra && !bra.fittedCup) {
      const bottom = under - (bra.long ? 0.063 : bra.corset ? 0.117 : 0.019);
      const top =
        under +
        (bra.sport ? 0.081 : bra.long ? 0.027 : 0.014) +
        Math.min(0.027, 0.23 * side) +
        (bra.sweet ? 0.043 * Math.exp(-(((side - 0.061) / 0.039) ** 2)) : 0);
      if (
        bra.cross &&
        z > 0 &&
        t >= under &&
        t < under + 0.125 &&
        Math.abs(side - Math.abs(t - under - 0.041) * 0.9) < 0.005
      )
        paint(bra, true);
      if (t >= bottom && t < top)
        paint(
          bra,
          t < bottom + 0.004 ||
            t > top - 0.004 ||
            (bra.corset && Math.abs(Math.sin(x * 130)) < 0.2),
        );
      if (bra.straps && t > top && t < top + 0.018 && t > top + 0.012)
        paint(bra, true);
    }
    if (belt) {
      const low =
          0.033 +
          Math.min(0.019, side * 0.22) -
          (belt.dip ? 0.028 * Math.exp(-((side / 0.055) ** 2)) : 0),
        high = belt.wide ? 0.137 : 0.081;
      const end = hose?.knee ? stocking : Math.min(-0.114, stocking);
      if (
        t >= low &&
        t < high &&
        (!belt.double || t < low + 0.009 || t > high - 0.009)
      )
        paint(belt, t > high - 0.005 || t < low + 0.005);
      if (t < low && t > end) {
        const d = (low - t) / (low - end);
        const strap = Math.min(
          Math.abs(side - (0.037 + 0.011 * d)),
          belt.eight ? Math.abs(side - 0.102) : 1,
          belt.six && z > 0 ? Math.abs(side - 0.083) : 1,
        );
        if (strap < (t < end + 0.011 ? 0.006 : 0.0037))
          paint(belt, t < end + 0.011 || strap > 0.002, "Satin");
      }
    }
    if (slip) sewNightie(side, t, z, arm);
    write(pixel);
  }
  function write(i) {
    pixels[i] = red;
    pixels[i + 1] = green;
    pixels[i + 2] = blue;
    pixels[i + 3] = 255 * alpha;
  }
  // Rasterize once, including sub-pixel triangles. Fill the UV margin
  // separately to prevent the background from bleeding into mip levels.
  const covered = new Uint8Array(w * h);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k],
      b = idx[k + 1],
      c = idx[k + 2];
    const y = pos[3 * a + 1] / H;
    if (y > hip + 0.34 || (!body && !hose && y < hip - 0.31)) continue;
    const arm = armWeight(a) + armWeight(b) + armWeight(c) > 1.5;
    if (arm && !body && !slip && !pattern) continue;
    const x0 = uv[2 * a] * w - 0.5,
      y0 = uv[2 * a + 1] * h - 0.5,
      dx = uv[2 * b] * w - 0.5 - x0,
      dy = uv[2 * b + 1] * h - 0.5 - y0,
      ex = uv[2 * c] * w - 0.5 - x0,
      ey = uv[2 * c + 1] * h - 0.5 - y0;
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-7) continue;
    const left = Math.max(0, Math.ceil(x0 + Math.min(0, dx, ex))),
      right = Math.min(w - 1, x0 + Math.max(0, dx, ex));
    const bottom = Math.min(h - 1, y0 + Math.max(0, dy, ey));
    for (
      let j = Math.max(0, Math.ceil(y0 + Math.min(0, dy, ey)));
      j <= bottom;
      j++
    )
      for (let i = left; i <= right; i++) {
        const s = ((i - x0) * ey - (j - y0) * ex) / det,
          t = ((j - y0) * dx - (i - x0) * dy) / det;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const coord = (n, pos) =>
          ((1 - s - t) * pos[3 * a + n] +
            s * pos[3 * b + n] +
            t * pos[3 * c + n]) /
          H;
        const pixel = j * w + i;
        covered[pixel] = 1;
        stitch(
          pixel * 4,
          coord(0, pos),
          coord(1, pos),
          coord(2, pos),
          arm,
          coord(0, fitted),
          coord(1, fitted),
          coord(2, fitted),
          thighBalance &&
            (1 - s - t) * thighBalance[a] +
              s * thighBalance[b] +
              t * thighBalance[c],
        );
      }
  }
  const rgba = new Uint32Array(pixels.buffer);
  for (let i = w; i < rgba.length - w; i++)
    if (!covered[i]) {
      if (covered[i - 1]) rgba[i] = rgba[i - 1];
      else if (covered[i + 1]) rgba[i] = rgba[i + 1];
      else if (covered[i - w]) rgba[i] = rgba[i - w];
      else if (covered[i + w]) rgba[i] = rgba[i + w];
    }
  ctx.putImageData(image, 0, 0);
  hero.atlas.knit = layer;
}
