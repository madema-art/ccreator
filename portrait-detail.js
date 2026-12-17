// Skin-island coordinates follow the brow ridge and eye loops as they move.
// Stagger rows of tapered strokes, changing pigment strand by strand.
export function paintArch(ctx, d, line, side, shave) {
  if (!d?.brows || shave === "shaved") return;
  const {
    arch = 0.5,
    density = 0.5,
    taper = 0.5,
    browColor = "#76503c",
    browGray = 0.1,
    browSpacing = 0.5,
    browLevel = 0.5,
    browFullness = 0.5,
  } = d;
  let state = side === 1 ? 776 : 216;
  const rand = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const y = (t) =>
    171 -
    (browLevel - 0.5) * 44 -
    (7 + 21 * arch) * Math.sin(Math.PI * t * 0.91) +
    12 * t * t;
  for (
    let i = 0;
    i < (50 + 240 * density) * (0.32 + 1.36 * browFullness);
    i++
  ) {
    const t = rand(),
      root = 34 + t * 87,
      x = root + (browSpacing - 0.5) * 44 * (1 - 0.8 * t);
    if (
      (shave === "slit" || shave === "double-slit") &&
      (Math.abs(root - 98) < 3 ||
        (shave === "double-slit" && Math.abs(root - 107) < 3))
    )
      continue;
    const width = (0.37 + 0.63 * Math.min(1, t * 12)) * (1 - taper * t * t);
    const b = y(t) + (rand() - 0.45) * 12 * width;
    const length = 4 + rand() * 6;
    const end = t + length / 87;
    const col = rand() < browGray ? "#c0bab2" : browColor;
    line(
      x,
      b,
      x + length * 0.39,
      b - 4 * width,
      x + length,
      y(end) + (b - y(t)) * 0.75 - 1.4 * width,
      col,
      0.34 + 0.44 * rand(),
      (0.5 + 0.67 * width) * (0.64 + 0.72 * browFullness),
    );
  }
}
export function maturity(line, amt, visible) {
  for (let k = 0; k < 4; k++) {
    const a = amt("Crow’s feet") * visible;
    line(
      111,
      212 + k * 2,
      126,
      210 + k * 5,
      147 - k * 3,
      200 + 9 * k,
      "#753c2f",
      a * 0.53,
      1,
    );
    line(
      111,
      213 + k * 2,
      126,
      211 + k * 5,
      147 - k * 3,
      201 + 9 * k,
      "#ffe8c5",
      a * 0.31,
      0.85,
    );
    line(
      50,
      228 + k * 4,
      77,
      245 + k * 4,
      110,
      222 + k * 4,
      "#743a30",
      amt("Lower lid lines") * visible * 0.27,
      1,
    );
  }
  const a = amt("Smile creases") * visible;
  line(34, 289, 64, 314, 61, 358, "#7d3c2f", a * 0.34, 2.3);
  line(36, 289, 68, 315, 64, 355, "#ffe4cb", a * 0.32, 2);
}
