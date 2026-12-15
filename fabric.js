import { selection } from "./intimates.js";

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
    edge: item.trim ? rgb(item.trim) : main.map((x) => x * 0.76 + 42),
  };
}
// A repeating tile in body space keeps the motifs continuous across UV islands.
export function weave(fabric, x, y) {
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
  if (fabric === "Nylon") return 0.84 + 0.11 * Math.cos(x * 13) ** 2;
  return 1;
}
// Rasterize the fitted layers onto the export's existing atlas before body
// deformation. A pixel stores the composited fabric, never a duplicated shell.
export function knit(settings, hero, { idx, pos, uv, armWeight, hip, cup }) {
  const pick = (slot) => dye(selection(settings, slot));
  const body = pick("body"),
    hose = pick("hose"),
    belt = pick("belt"),
    bra = hero.params.top === "bikini_top" && pick("bra"),
    brief = hero.params.bottom === "bikini_bottom" && pick("brief");
  if (!body && !hose && !belt && !bra && !brief) return;
  const { width: w, height: h } = hero.atlas.canvas;
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const ctx = layer.getContext("2d"),
    image = ctx.createImageData(w, h),
    pixels = image.data;
  const H = hero.height;
  let under = 0.166;
  if (cup?.length) {
    let min = Infinity;
    for (const i of cup) min = Math.min(min, pos[i * 3 + 1] / H - hip);
    under = Math.min(0.193, Math.max(0.07, min + 0.004));
  }
  const stocking = hose?.knee ? -0.285 : -0.11;
  let red, green, blue, alpha, u, v;
  function paint(item, edge = false, pattern = item.fabric) {
    const a = item.opacity * (edge ? 1 : clamp(weave(pattern, u, v)));
    if (a <= 0) return;
    const c = edge ? item.edge : item.main;
    const sheen =
      pattern === "Satin"
        ? 1 + 0.18 * Math.cos(4 * u)
        : pattern === "Velvet"
          ? 0.83
          : 1;
    const prev = alpha * (1 - a);
    alpha = a + prev;
    red = (prev * red + a * c[0] * sheen) / alpha;
    green = (prev * green + a * c[1] * sheen) / alpha;
    blue = (prev * blue + a * c[2] * sheen) / alpha;
  }
  function stitch(pixel, x, y, z, arm) {
    const t = y - hip,
      side = Math.abs(x);
    red = green = blue = alpha = 0;
    u = (x + 0.32 * z) * 29;
    v = y * 29;
    if (body) {
      const neckline = body.bare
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
      if (t < neckline && (arm ? sleeve : t < 0.13 || sleeve || armhole))
        paint(
          body,
          neckline - t < 0.005 || (arm && side > (body.cap ? 0.14 : 0.245)),
        );
    }
    if (arm) return write(pixel);
    if (hose) {
      const limit = hose.full ? 0.066 : stocking;
      const band = limit - t;
      if (band >= 0)
        paint(
          hose,
          band < 0.005 ||
            Math.abs(band - 0.03) < 0.003 ||
            (hose.seam && z < 0 && Math.abs(side - 0.064) < 0.002),
          hose.lace && band < 0.03 ? "Lace" : hose.fabric,
        );
    }
    if (brief && !brief.minimal) {
      const low = brief.short ? -0.08 : -0.068 + Math.min(0.077, side * 0.88);
      const high = brief.high
        ? 0.093
        : brief.v
          ? 0.014 + Math.min(0.055, side * 0.58)
          : 0.055;
      if (t >= low && t <= high)
        paint(brief, t > high - 0.006 || t < low + 0.004);
    }
    if (bra) {
      const bottom = under - (bra.long ? 0.063 : bra.corset ? 0.117 : 0.019);
      const top =
        under + (bra.long ? 0.027 : 0.014) + Math.min(0.027, 0.23 * side);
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
      const low = 0.033 + Math.min(0.019, side * 0.22),
        high = belt.wide ? 0.137 : 0.081;
      const end = hose?.knee ? stocking : Math.min(-0.114, stocking);
      if (t >= low && t < high)
        paint(belt, t > high - 0.005 || t < low + 0.005);
      if (t < low && t > end) {
        const d = (low - t) / (low - end);
        const strap = Math.min(
          Math.abs(side - (0.037 + 0.011 * d)),
          belt.six && z > 0 ? Math.abs(side - 0.083) : 1,
        );
        if (strap < (t < end + 0.011 ? 0.006 : 0.0037))
          paint(belt, t < end + 0.011 || strap > 0.002, "Satin");
      }
    }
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
    if (arm && !body) continue;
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
        const coord = (n) =>
          ((1 - s - t) * pos[3 * a + n] +
            s * pos[3 * b + n] +
            t * pos[3 * c + n]) /
          H;
        const pixel = j * w + i;
        covered[pixel] = 1;
        stitch(pixel * 4, coord(0), coord(1), coord(2), arm);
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
