// All distances are fractions of stature. Work on the welded surface before
// fitting garments so UV splits and fabric edges get the same support.
const clamp = (x) => Math.max(0, Math.min(1, x));
function ease(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
const bell = (x) => Math.exp(-x * x);

export function pelvicContact(points, H, settings, apron) {
  const value = (k) => settings.tissue?.[k] ?? 0.5;
  const mass = ease(((settings.weight ?? 0.5) - 0.68) / 1.12);
  const upper = value("Mons fullness"),
    width = value("Mons width"),
    front = value("Mons projection");
  const lower = value("Lower mound fullness"),
    breadth = value("Lower mound width"),
    projection = value("Lower mound projection");
  // Keep the blend fixed while scrubbing a slider. Changing the solver
  // weight with fullness can make one pad shrink as the other grows.
  const load = Math.max(mass, apron);
  if (!load) return;
  // Measure the returning edge of the apron, the underside and the rear
  // transition on this character, before adding any of the regional pads.
  function sample(depth, side = 0) {
    let best = 0.00013,
      anchor;
    for (const q of points) {
      if (q.depth == null) continue;
      const d = (Math.abs(q.spread) - side) ** 2 + (q.depth - depth) ** 2;
      if (d < best) {
        best = d;
        anchor = q.p.clone().divideScalar(H);
      }
    }
    return anchor;
  }
  const root = sample(0.03),
    base = sample(0.068),
    rear = sample(0.103);
  if (!root || !base || !rear || root.z <= rear.z) return;
  const size = 1 - 0.65 * (settings.gender ?? 0);
  const softness = 0.65 + 0.35 * value("Pelvic softness");
  const compression = apron * ease((base.y - root.y + 0.018) / 0.06);
  // Sample the inside of the thigh before the pads change its distance.
  const thigh = sample(0.073, 0.046);
  const fullness = value("Upper inner thighs");
  const lateral = thigh
    ? 0.5 * (fullness + ease((0.062 - Math.abs(thigh.x)) / 0.042))
    : fullness;
  const pad =
    size * (0.002 + 0.026 * upper + 0.009 * front + 0.005 * mass * upper);
  const underside =
    size * (0.005 + 0.017 * lower + 0.009 * projection + 0.005 * upper);
  const level = root.y + Math.min(0.012, Math.max(0, base.y - root.y) * 0.26);
  const length = root.z - rear.z;
  const pressure = softness * (0.1 * compression + 0.09 * lateral);
  const radius = 0.024 + 0.017 * width + 0.006 * compression;
  const lowerRadius = 0.021 + 0.015 * breadth + 0.003 * lateral;
  // The face flattens under load and tapers along each shoulder.
  const shoulder = (u) => bell(u) * (1 + 0.31 * lateral * u * u);
  return (q) => {
    if (q.depth == null) return;
    const t = q.depth,
      x = Math.abs(q.spread);
    const influence =
      load *
      q.fade *
      ease((t - 0.005) / 0.03) *
      ease((0.111 - t) / 0.016) *
      ease((0.066 - x) / 0.048);
    if (!influence) return;
    // Flatten the facing surfaces under load and spread a little of the
    // lost height into each shoulder. Keep a shallow valley between pads.
    const a = (t - 0.056) / 0.025,
      b = (t - 0.089) / 0.023;
    const side = x / radius;
    const sideB = x / lowerRadius;
    const high = pad * bell(a) * shoulder(side);
    const low = underside * bell(b) * shoulder(sideB);
    const depth = Math.hypot(high, low);
    const drop =
      depth * (1 - pressure) +
      pressure * (high * side * side + low * sideB * sideB);
    // Turn smoothly towards the seat rather than ending in a flat wall.
    const turn = ease((t - 0.081) / 0.031);
    const y =
      level -
      drop +
      (0.01 + 0.006 * mass) * ease((x - 0.006) / 0.05) +
      turn * (rear.y - level) * 0.76;
    // Distribute the length of the short front loops along the actual
    // profile. A purely vertical push here used to turn the edge into a fin.
    const u = (t - 0.03) / 0.073;
    const z =
      root.z -
      length * u * (0.68 + 0.32 * u) +
      (0.007 * front * bell(a) + 0.002 * bell(b)) * bell(side);
    q.p.y += (H * y - q.p.y) * influence;
    q.p.z += (H * z - q.p.z) * influence;
    const target =
      q.spread *
      (0.8 +
        0.24 * width +
        0.08 * compression -
        0.09 * ease((t - 0.054) / 0.05));
    q.p.x += (H * target - q.p.x) * influence;
    q.pressure = influence;
  };
}

// High hip flexion rotates a thigh more than 90 degrees. Transfer influence
// on the overhang and centre pads to the pelvis, fading into each thigh.
export function supportWeights(q, legs, hip, load) {
  if (hip < 0 || !load) return;
  const { y, z } = q.r,
    side = Math.abs(q.spread);
  const support =
    ease((z + 0.009) / 0.049) *
    ease((y + 0.11) / 0.044) *
    ease((0.12 - y) / 0.055);
  const lip = ease((y + 0.075) / 0.055) * ease((0.125 - side) / 0.075);
  const pad = ease((0.062 - side) / 0.04);
  const amount = load * support * Math.max(lip, pad);
  if (!amount) return;
  const weights = new Map();
  let transfer = 0;
  for (const [j, w] of q.weights) {
    const delta = legs[j] ? w * amount : 0;
    transfer += delta;
    if (w > delta) weights.set(j, w - delta);
  }
  if (!transfer) return;
  weights.set(hip, (weights.get(hip) || 0) + transfer);
  const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((n, p) => n + p[1], 0);
  q.weights = top.map(([j, w]) => [j, w / sum]);
  q.rebound = true;
}

// Scale the combined silhouette once, after contact fitting. A local
// reduction in the welded chart follows the pad through bends. Neither the
// overhanging belly nor opposite thigh vertices share this chart region.
export function upperMoundSize(settings, apron) {
  const tissue = settings.tissue;
  const reduction = 1 - clamp(tissue?.["Upper mound size"] ?? 1);
  if (!reduction) return;
  const mass = Math.max(apron, ease(((settings.weight ?? 0.5) - 0.68) / 1.12));
  const width = 0.036 + 0.019 * (tissue?.["Mons width"] ?? 0.5) + 0.005 * mass;
  const fullness = tissue?.["Mons fullness"] ?? 0.5;
  const projection = tissue?.["Mons projection"] ?? 0.5;
  const scale = reduction * (1 - 0.65 * (settings.gender ?? 0));
  const lift =
    scale * (0.003 + 0.013 * mass + 0.012 * fullness + 0.006 * projection);
  const inset = scale * (0.002 + 0.004 * mass + 0.005 * projection);
  return (q, H) => {
    if (q.depth == null || !q.fade) return;
    const t = q.depth;
    const side = ease((width - Math.abs(q.spread)) / (0.88 * width));
    const blend =
      q.fade * side * ease((t - 0.012) / 0.046) * ease((0.111 - t) / 0.036);
    if (!blend) return;
    q.p.y += H * blend * lift;
    q.p.z -= H * blend * inset;
  };
}
