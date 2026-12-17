// The MakeHuman skin topology stays fixed while body morphs and stance move
// the vertices. Landmarks are in the same 2048-unit UV chart as surface.js.
// The centre of the pad is on the midline between the inguinal folds.
const midline = 779.33;
const centre = 1224;
const seam = 1265.59;
const along = (v) => -0.069 + (centre - v) * 0.0007;
const clamp = (x) => Math.max(0, Math.min(1, x));

// Return coordinates intrinsic to the mound. The underside continues on
// two mirrored UV islands. Rotate those so growth follows the same path.
export function monsVertex(u, v, leg = 0) {
  const x = u * 2048 - midline,
    y = v * 2048;
  if (Math.abs(x) < 150 && y > 1060 && y < 1360)
    return [x * 0.00093, along(y), u, v, leg];
  const a = 556.675 - Math.abs(x),
    b = y - 1115.81;
  if (Math.abs(a) > 100 || Math.abs(b) > 100) return null;
  const across = Math.max(0, b + a * (0.47 + 0.0045 * a));
  const depth = 0.895 * a - 0.445 * b;
  return [
    Math.sign(x) * across * 0.00105,
    along(seam) - 0.00097 * depth,
    u,
    v,
    leg,
  ];
}

// Smooth local displacement with zero slope at its perimeter. Applied to
// welded points before the brief is tailored, independently of hair settings.
export function monsPad(u, v, tissue, gender) {
  const width = tissue?.["Mons width"] ?? 0.5;
  const fullness = tissue?.["Mons fullness"] ?? 0.5;
  const projection = tissue?.["Mons projection"] ?? 0.5;
  const x = (2048 * u - midline) / (29 + 20 * width);
  const y = (2048 * v - centre) / (34 + 7 * fullness);
  const radius = clamp(1 - x * x - y * y);
  return (
    radius *
    radius *
    (0.0035 + 0.009 * fullness + 0.005 * projection) *
    (1 - 0.65 * gender)
  );
}

// The upper pad sits on the slope between the apron fold and lower mound.
// A depth-based hollow fill alone misses this slope on low-projection builds.
// Add broad volume in atlas space, after fitting the underside, so contact
// with the apron cannot flatten it. Leave midpoint and older saves neutral.
export const moundLift = (tissue) =>
  clamp(2 * (tissue?.["Mons fullness"] ?? 0.5) - 1);
export function pubicMound(tissue, weight = 0.5, gender = 0) {
  const fullness = moundLift(tissue);
  if (!fullness) return;
  const width = tissue?.["Mons width"] ?? 0.5;
  const radius = 42 + 43 * width;
  const mass = clamp((weight - 0.55) / 1.15);
  const volume = fullness * (0.014 + 0.019 * mass) * (1 - 0.65 * gender);
  return (u, v) => {
    const x = (u * 2048 - midline) / radius;
    const y = (v * 2048 - 1205) / 44;
    return volume * clamp(1 - x * x - y * y) ** 2;
  };
}

// Fit a rounded underside to the actual depth of the deformed pelvis.
// The front and rear of the pad straddle a UV seam, so measure the anchors
// on the chart once and sculpt in continuous body coordinates afterwards.
export function moundProfile(vertices, height, tissue, gender = 0) {
  let front,
    rear,
    frontDistance = 64,
    rearDistance = 64;
  for (const v of vertices) {
    if (!v) continue;
    const x = v.tex.x * 2048 - midline;
    if (Math.abs(x) > 8) continue;
    const y = v.tex.y * 2048;
    const a = x * x + (y - centre) ** 2;
    const b = x * x + (y - seam) ** 2;
    if (a < frontDistance) {
      frontDistance = a;
      front = v.point.p;
    }
    if (b < rearDistance) {
      rearDistance = b;
      rear = v.point.p;
    }
  }
  if (!front || !rear || front.z <= rear.z) return () => 0;
  const fullness = tissue?.["Mons fullness"] ?? 0.5;
  const width = tissue?.["Mons width"] ?? 0.5;
  const projection = tissue?.["Mons projection"] ?? 0.5;
  const start = front.z / height;
  const level = front.y / height;
  const length = Math.max(0.026, Math.min(0.085, start - rear.z / height));
  const radius = 0.021 + width * 0.02;
  const amount = (1 - 0.65 * gender) * (0.58 * fullness + 0.42 * projection);
  const smooth = (n) => {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
  };
  return (x, y, z) => {
    const t = (start - z) / length;
    if (t <= -0.22 || t >= 2.6 || Math.abs(x) >= radius) return 0;
    const side = clamp(1 - (x / radius) ** 2);
    const arc = level - 0.023 * projection + 0.03 * (t - 0.64) ** 2;
    const blend = smooth((t + 0.22) / 0.53) * smooth((2.6 - t) / 1.0);
    return Math.min(0.092, Math.max(0, y - arc)) * amount * side * side * blend;
  };
}

// Independent sculpting regions, ordered from the abdomen toward the seat.
// Use the same two-sided chart as grooming. Edits are local corrections to
// the existing contour, so saved characters at neutral retain their shape.
export const tissueRegions = {
  "Lower mound": [
    "Lower mound fullness",
    "Lower mound width",
    "Lower mound projection",
  ],
  Clitoris: [
    "Clitoris prominence",
    "Clitoris width",
    "Clitoris length",
    "Clitoris position",
    "Clitoral glans size",
    "Clitoral hood coverage",
  ],
  Labia: ["Labia fullness", "Labia width", "Labia length", "Labia definition"],
  Perineum: ["Perineum padding", "Perineum width"],
  Anus: ["Anus depth", "Anus width", "Anus length", "Anus position"],
  "Inner seat": ["Inner seat fullness", "Seat crease depth"],
};
export const localFields = Object.values(tissueRegions).flat();
export const customRegions = (tissue) =>
  localFields.some((k) => (tissue?.[k] ?? 0.5) !== 0.5);

// A single covered profile on the welded surface. Both fabric tension and
// the shadow in the fitted brief use the same centre, width and falloff.
// The product of a broad envelope and one centre dip has at most one
// shoulder per side, even at maximum tension.
export function coveredProfile(tissue, tension = 0) {
  const value = (key) => tissue?.[key] ?? 0.5;
  const volume =
    0.011 * value("Pelvic contour") * (0.25 + 1.5 * value("Labia fullness"));
  const width = 0.012 + 0.012 * value("Labia width");
  const length = 0.023 + 0.019 * value("Labia length");
  const definition = value("Labia definition") * (0.91 + 0.64 * tension);
  return (spread, depth) => {
    const t = (depth - 0.079) / length;
    const x = spread / width;
    if (Math.abs(t) >= 1 || Math.abs(x) >= 2) return;
    const envelope = (1 - t * t) ** 2 * (1 - (x * x) / 4) ** 4;
    const dip = definition * Math.exp(-((x / 0.36) ** 2));
    return {
      lift: volume * envelope * (1 - dip),
      shade: 32 * volume * envelope * dip,
    };
  };
}

// These fields are independent of covered garment fitting. The inner
// folds start at zero so older saves don't acquire extra volume.
export const previewDefaults = {
  "Glans definition": 0.75,
  "Inner labia fullness": 0,
  "Inner labia length": 0.5,
  "Inner labia spacing": 0.5,
  "Inner labia asymmetry": 0.5,
};

// Diffuse preview only. Work in the welded chart rather than leg weights:
// the latter collapse toward the centre when the thighs touch. The narrowest
// footprint still spans several rows of the refined mesh. A single, fixed
// direction over each patch keeps adjacent rows from crossing at high lift.
export function stylizedProfile(tissue) {
  const value = (key) => clamp(tissue?.[key] ?? previewDefaults[key] ?? 0.5);
  const definition = value("Glans definition");
  const folds = value("Inner labia fullness");
  const spacing = value("Inner labia spacing");
  const length = value("Inner labia length");
  const bias = 2 * value("Inner labia asymmetry") - 1;
  const size = value("Clitoral glans size");
  const hood = value("Clitoral hood coverage");
  const fullness = moundLift(tissue);
  const center =
    0.061 + 0.008 * fullness + 0.009 * (value("Clitoris position") - 0.5);
  const across = 0.007 + 0.006 * value("Clitoris width") + 0.006 * size;
  const along = 0.006 + 0.005 * value("Clitoris length") + 0.004 * size;
  // Keep fine adjustment near the midpoint and reserve extra travel for
  // the high end. Never subtract a reference bump at the zero endpoint.
  const height =
    (0.003 * size + 0.016 * size ** 3) *
    (0.56 + 0.56 * value("Clitoris prominence")) *
    (0.75 + 0.5 * value("Pelvic contour"));
  const opening = clamp(tissue?.["Vaginal opening"] ?? 0);
  // Taper at both ends and stop before the rear chart seam. As the
  // opening widens the folds travel along its margins rather than across it.
  const start = center + (0.081 - center) * (0.69 - 0.66 * length);
  const end = 0.09 + 0.007 * length;
  const slope = 0.52 - 0.6 * fullness;
  const down = 1 / Math.hypot(1, slope);
  const oval = (x, y) => clamp(1 - x * x - y * y) ** 2;
  return (x, depth) => {
    const u = x / across,
      v = (depth - center) / along;
    const peak = oval(u, v);
    const cover = oval(u / 1.18, (v + 0.53) / 0.91);
    // Give the cap its own curvature and a shallow transition into the
    // hood. Fade that boundary with coverage, independently of size.
    const radius = Math.hypot(u / 0.55, v / 0.62);
    const cap = clamp(1 - radius ** 3) ** 2;
    const border = oval((radius - 0.88) / 0.33, 0);
    const visible = definition * (1 - hood * hood);
    const shaped = peak + visible * (0.64 * (cap - peak) - 0.075 * border);
    const lift =
      height *
      ((1 - 0.83 * hood + 0.38 * hood * visible) * shaped +
        0.42 * hood * cover);
    const edgeShade = size * visible * border * (0.13 + 0.23 * clamp(0.5 - v));
    // Widen the existing central recess and redistribute its edge, keeping
    // a continuous surface. The footprint ends before the rear UV seam.
    const a = x / (0.003 + 0.009 * opening);
    const b = (depth - 0.087) / (0.005 + 0.005 * opening);
    const hollow = opening * oval(a, b);
    const rim = opening * oval((Math.abs(a) - 1) / 0.58, b);
    const t = (depth - start) / (end - start);
    const taper = clamp(4 * t * (1 - t));
    const arc = taper * (0.003 + 0.004 * spacing);
    const path = 0.0025 + arc + 0.008 * opening * oval(0, b);
    const halfWidth = Math.min(path, 0.0024 + 0.002 * folds);
    const side = (Math.abs(x) - path) / halfWidth;
    const weight = folds * taper ** 2 * (1 + 0.35 * Math.sign(x) * bias);
    const ridge = oval(side, 0);
    const groove = oval((side - 1) / 0.78, 0);
    const foldLift = weight * (0.007 * ridge - 0.001 * groove);
    return {
      y: -down * lift + 0.007 * hollow - 0.0018 * rim - foldLift,
      z: slope * down * lift,
      shade: clamp(0.55 * hollow + edgeShade + 0.21 * weight * groove),
    };
  };
}

// Closed fabric adjustments in the same welded coordinates as the main
// profile. Subtract the neutral footprint so a size or position edit works
// by itself and an old save has exactly zero displacement.
export function coveredDetails(tissue) {
  const scale = (tissue?.["Pelvic contour"] ?? 0.5) * 2;
  if (!scale) return;
  const envelope = (x, t) => clamp(1 - x * x - t * t) ** 2;
  function region(fields, center, radius, reach, amount) {
    const [level, width, length, shift, size = 0, hood = 0] = fields.map(
      (key) => (tissue?.[key] ?? 0.5) * 2 - 1,
    );
    if (!level && !width && !length && !shift && !size && !hood) return;
    const across = radius * (1 + 0.35 * width);
    const along = reach * (1 + 0.3 * length);
    const location = center + 0.0035 * shift;
    return (x, depth) => {
      const u = x / across,
        v = (depth - location) / along;
      let change =
        (1 + level) * envelope(u, v) -
        envelope(x / radius, (depth - center) / reach);
      // Both adjustments follow the existing front fit in its own coordinates.
      // Size changes the local peak. Coverage spreads it toward the upper edge.
      // Keep one closed fabric surface and preserve the old fit at midpoint.
      if (size || hood) {
        // At minimum width, retain enough samples across the cloth to
        // describe both adjustments. The underlay remains continuous.
        const a = x / (radius * (1.62 + 0.16 * width));
        const b = (depth - location) / (reach * (1.22 + 0.13 * length));
        const peak = (r) => envelope(a / r, (b - 0.19) / r);
        const neutral = peak(0.69);
        const scaled = (1 + 0.72 * size) * peak(0.69 + 0.18 * size);
        const cover = envelope(a / 1.04, (b + 0.28) / 0.83);
        change +=
          1.85 * (scaled - neutral) + 1.34 * hood * (cover - 0.94 * scaled);
      }
      // Ease into a limit when all strength controls are raised together.
      const lift = scale * amount * change;
      if (Math.abs(lift) <= 0.009) return lift;
      return (
        Math.sign(lift) *
        (0.009 + 0.003 * Math.tanh((Math.abs(lift) - 0.009) / 0.003))
      );
    };
  }
  // Keep the small adjustments below the crest of a full upper pad.
  const front = region(
    tissueRegions.Clitoris,
    0.054 + 0.012 * moundLift(tissue),
    0.009,
    0.01,
    0.0022,
  );
  const rear = region(tissueRegions.Anus, 0.135, 0.008, 0.008, -0.0019);
  if (!front && !rear) return;
  return (x, depth) => (depth < 0.1 ? front : rear)?.(x, depth) ?? 0;
}

export function regionalShape(tissue) {
  if (!customRegions(tissue)) return;
  const signed = (k) => 2 * (tissue[k] ?? 0.5) - 1;
  const full = signed("Lower mound fullness"),
    breadth = signed("Lower mound width"),
    projection = signed("Lower mound projection"),
    pad = signed("Perineum padding"),
    width = signed("Perineum width"),
    seat = signed("Inner seat fullness"),
    crease = signed("Seat crease depth");
  const bump = (t) => clamp(1 - t * t) ** 2;
  return (spread, depth) => {
    const x = Math.abs(spread);
    const lower = bump((depth - 0.09) / 0.018);
    const bridge = bump((depth - 0.111) / 0.014);
    const back = bump((depth - 0.134) / 0.021);
    const center = bump(x / (0.034 + 0.009 * breadth));
    const lift =
      lower *
        (center *
          (0.012 * full + 0.013 * projection * bump((depth - 0.085) / 0.012)) +
          0.008 * breadth * bump((x - 0.019) / 0.018)) +
      bridge *
        (0.012 * pad * bump(x / (0.026 + 0.008 * width)) +
          0.006 * width * bump((x - 0.015) / 0.014)) +
      back *
        (0.014 * seat * bump((x - 0.026) / 0.022) -
          0.008 * crease * bump(x / 0.014));
    return lift;
  };
}
