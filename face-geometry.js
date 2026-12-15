// All dimensions use the same scale across photos and rendered calibration
// views. Symmetric pairs match the left/right controls exposed in the editor.
const clip = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export function measure(points, smile = 0) {
  const [x0, y0, z0] = points[33];
  const [x1, y1, z1] = points[263];
  const w = Math.hypot(x1 - x0, y1 - y0);
  const yaw = Math.atan2(z1 - z0, w);
  const a = (x1 - x0) / w,
    b = (y1 - y0) / w;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const p = points.map(([x, y, z]) => {
    const dx = (x - x0) * a + (y - y0) * b;
    return [
      dx * c + (z - z0) * s,
      (y - y0) * a - (x - x0) * b,
      (z - z0) * c - dx * s,
    ];
  });
  const width = (i, j) => p[j][0] - p[i][0];
  const y = (i, j = i) => (p[i][1] + p[j][1]) / 2;
  const depth = (i, j = i) => (p[i][2] + p[j][2]) / 2;
  const gap = Math.max(0, y(14) - y(13));
  const chin = y(152) - gap;
  const scale = 0.52 * width(234, 454) + 0.48 * (chin - y(10)) * 0.86;
  const eye = y(133, 362) / 2;
  const lid = (i, j, k, l) => y(k, l) - y(i, j);
  const lip = (y(13) + y(14) - gap) / 2;
  const corner = y(61, 291) - gap * 0.5;
  // Attenuate expression-driven widening. Lip thickness excludes the open mouth.
  const span = width(61, 291) / (1 + 0.17 * smile);
  const features = {
    width: width(234, 454),
    temples: width(127, 356),
    forehead: width(103, 332),
    browHeight: eye - y(105, 334),
    browInside: eye - y(107, 336),
    browOutside: eye - y(70, 300),
    browSlope: y(107, 336) - y(70, 300),
    browDepth: depth(33, 263) - depth(105, 334),
    hairline: eye - y(10),
    cheeks: width(93, 323),
    lowerCheeks: width(132, 361),
    cheekDepth: depth(33, 263) - depth(50, 280),
    jaw: width(172, 397),
    lowerJaw: width(136, 365),
    chinWidth: width(148, 377),
    chin: chin - y(17) + gap,
    chinDepth: depth(13) - depth(152),
    lowerFace: chin - eye,
    outside: width(33, 263),
    inside: width(133, 362),
    eyeWidth: (width(33, 263) - width(133, 362)) * 0.5,
    spacing: (width(33, 263) + width(133, 362)) * 0.5,
    eyeSlant: y(133, 362),
    eyeOpen: lid(159, 386, 145, 374),
    innerLid: lid(158, 385, 153, 380),
    outerLid: lid(160, 387, 144, 373),
    noseWidth: width(129, 358),
    nostrils: width(98, 327),
    tipWidth: width(219, 439),
    bridge: width(196, 419),
    noseLength: y(2) - eye - 0.016 * scale * smile,
    noseTip: y(1) - eye - 0.016 * scale * smile,
    tipAngle: y(2) - y(1),
    noseDepth: depth(133, 362) - depth(4),
    bridgeDepth: depth(133, 362) - depth(6),
    noseCurve: (depth(6) + depth(4)) * 0.5 - depth(195),
    lipPosition: lip - eye + 0.019 * scale * smile,
    philtrum: y(0) - y(2) + 0.027 * scale * smile,
    mouthWidth: span,
    mouthCurve: lip - corner - 0.075 * scale * smile,
    upperLip: y(13) - y(0),
    upperBow: y(82, 312) - y(37, 267),
    lowerLip: y(17) - y(14),
    lipHeight: y(17) - y(0) - gap,
    bow: y(0) - y(37, 267),
    lipsDepth: depth(2) - depth(13),
  };
  for (const k in features) features[k] *= 100 / scale;
  return { features, yaw, scale };
}
export function average(samples) {
  const result = {};
  for (const sample of samples)
    for (const k in sample)
      result[k] = (result[k] || 0) + sample[k] / samples.length;
  return result;
}

const weights = {
  width: 1.6,
  temples: 0.55,
  forehead: 0.48,
  hairline: 0.6,
  cheekDepth: 0.5,
  browDepth: 0.4,
  browInside: 0.72,
  browOutside: 0.72,
  lowerJaw: 0.76,
  chinDepth: 0.5,
  outside: 0.7,
  inside: 0.7,
  eyeWidth: 1.8,
  spacing: 1.35,
  eyeSlant: 1.6,
  eyeOpen: 1.75,
  noseWidth: 1.55,
  nostrils: 1.05,
  noseLength: 1.45,
  noseDepth: 0.56,
  bridgeDepth: 0.46,
  noseCurve: 0.42,
  mouthWidth: 1.4,
  upperLip: 1.65,
  lowerLip: 1.65,
  lipHeight: 1.2,
  lipsDepth: 0.42,
  bow: 0.8,
};
// Bounded ridge regression. Each sweep updates the residual in place, so
// correlated controls (e.g. face width and cheek width) are solved together.
function limits(id, min) {
  if (min === 0) return [0.51, 11];
  if (id.startsWith("nose/"))
    return id.includes("scale") ? [0.62, 6] : [0.31, 9];
  if (id.startsWith("mouth/"))
    return id.includes("scale") ? [0.62, 4.5] : [0.42, 6];
  if (id.startsWith("eyes/eye-height"))
    return id.endsWith("2") ? [0.42, 6] : [0.18, 11];
  if (id.startsWith("eyes/")) return [0.46, 5];
  if (id.startsWith("head/head-scale")) return [0.38, 10];
  if (id.startsWith("cheek/")) return [0.31, 9];
  if (id.startsWith("chin/")) return [0.42, 7];
  return [0.64, 5];
}
export function fitFace(calibration, target, origin, previous = {}) {
  const controls = calibration.controls;
  const values = controls.map(({ ids }) => previous[ids[0]] || 0);
  const residual = {};
  for (const k in target) residual[k] = clip(target[k] - origin[k], -12, 12);
  for (let pass = 0; pass < 48; pass++) {
    for (let i = 0; i < controls.length; i++) {
      const { ids, min, delta } = controls[i];
      // Nearby targets can pull the same vertices. A constrained range on
      // secondary controls avoids compounding nostril and lip deformation.
      const id = ids[0];
      const [max, prior] = limits(id, min);
      let dot = -prior * values[i],
        energy = prior + (previous[ids[0]] != null ? 2.5 : 0);
      for (const k in delta) {
        const w = weights[k] ?? 1;
        dot += delta[k] * residual[k] * w * w;
        energy += delta[k] * delta[k] * w * w;
      }
      const step =
        clip(values[i] + dot / energy, Math.max(-max, min), max) - values[i];
      values[i] += step;
      for (const k in delta) residual[k] -= step * delta[k];
    }
  }
  const total = controls.reduce(
    (sum, c, i) => sum + (c.min === 0 ? values[i] : 0),
    0,
  );
  const result = {};
  controls.forEach(({ ids }, i) => {
    for (const id of ids)
      result[id] = +(
        values[i] * (total > 0.7 && controls[i].min === 0 ? 0.7 / total : 1)
      ).toFixed(3);
  });
  return result;
}
