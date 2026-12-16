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
