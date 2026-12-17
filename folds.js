// Work relative to the hip joint, in fractions of standing height. Use the
// original surface for the masks and the displaced surface for the drape.
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => {
  const s = clamp(x);
  return s * s * (3 - 2 * s);
};
const bell = (x) => Math.exp(-x * x);
// Build one pressure surface for the two sides of the underarm. Sample
// after shoulder width, gravity and fat distribution so the valley moves
// with the character. Use the same field for skin, clothing and GLB.
export function armChestContact(shape, weight, h, warp) {
  const tissue = (name) => (shape.tissue?.[name] ?? 0.5) - 0.5;
  const soft = 0.5 - tissue("Firmness");
  const mass = ease((weight - 0.86) / 0.82);
  const load = clamp(
    mass *
      (0.96 +
        0.12 * soft +
        0.24 * tissue("Upper arm fat") +
        0.15 * tissue("Triceps hang") +
        0.12 * tissue("Underarm folds") +
        0.12 * ((shape.breastSize ?? 0.5) - 0.7)),
  );
  if (!load) return;
  const anchor = [];
  warp(0.111 * h, 0.726 * h, 0.012 * h, anchor);
  const middle = anchor[0] / h;
  const level = anchor[1] / h;
  return (u, t, v, out) => {
    const x = Math.abs(u);
    if (t < 0.65 || t > 0.8 || x < 0.05 || x > 0.209 || v < -0.065 || v > 0.105)
      return;
    const y = out[1] / h - level;
    const zone =
      ease((y + 0.062) / 0.05) *
      ease((0.054 - y) / 0.048) *
      ease((v + 0.065) / 0.055) *
      ease((0.105 - v) / 0.074) *
      ease((t - 0.65) / 0.038) *
      ease((0.8 - t) / 0.04) *
      ease((x - 0.05) / 0.037) *
      ease((0.209 - x) / 0.046);
    if (!zone) return;
    const sign = Math.sign(u);
    const seam = middle - 0.08 * y - 0.09 * (v - 0.012);
    const dx = (sign * out[0]) / h - seam;
    // Leave a narrow crease. The outer part of each pad stays rounded
    // and takes up the displaced volume beyond the flattened patch.
    const pressure = load * zone * bell((dx / 0.036) ** 2);
    out[0] -= sign * h * pressure * 0.977 * dx;
    out[2] +=
      h * pressure * (0.004 + 0.003 * soft) * Math.tanh((v - 0.004) / 0.025);
  };
}

// Rest-space height of the crease, relative to the hip joint.
export const apronCrease = (u) => -0.031 + 0.031 * (u / 0.126) ** 2;
// A compressed valley with displaced tissue above and below it. Keep
// the release wider than the crease to avoid a stack of sharp ridges.
// Coordinates are in standing heights, before stance and motion skinning.
export function torsoFolds(shape, weight) {
  const tissue = (name) => shape.tissue?.[name] ?? 0.5;
  const mass = ease((weight - 0.74) / 1.04);
  const depth = tissue("Fold definition");
  const gain = (n) => ease(2 * n) * (0.62 + 0.76 * n);
  const front =
    gain(tissue("Abdominal folds")) *
    Math.max(mass, 0.65 * ease(((shape.bellySize ?? 0.5) - 0.5) * 2));
  const side = gain(tissue("Love handles")) * mass;
  const back = gain(tissue("Lower back rolls")) * mass;
  const upper = gain(tissue("Upper back rolls")) * mass;
  const arm = gain(tissue("Underarm folds")) * mass;
  const line = gain(tissue("Bra-line fold")) * mass;
  if (!depth || !(front || side || back || upper || line || arm)) return;
  const settle = 0.62 + 0.83 * tissue("Gravity") - 0.49 * tissue("Firmness");
  const drop = (tissue("Back roll drop") - 0.5) * 0.029;
  const load = ease(2 * (tissue("Lower back rolls") - 0.5));
  const tight = 0.86 + 0.22 * depth;
  const amount = depth * (2.5 - depth);
  const roll = (d) =>
    0.0053 * bell((d - 0.029) / 0.027) +
    0.0032 * bell((d + 0.026) / 0.03) -
    0.0084 * bell((d * tight) / 0.0145);
  return (u, t, v, h, out) => {
    const x = Math.abs(u);
    if (t <= 0.508 || t >= 0.787 || x >= 0.18) return;
    const mask =
      ease((t - 0.508) / 0.046) *
      ease((0.787 - t) / 0.045) *
      ease((0.18 - x) / 0.05);
    const f = ease((v - 0.018) / 0.061);
    const b = ease((-v + 0.002) / 0.051);
    const flank = ease((x - 0.043) / 0.05) * (1 - 0.76 * f - 0.55 * b);
    const curve = 0.012 * (x / 0.108) ** 2;
    const waist = t - 0.593 - curve;
    const under = t - 0.702 + 0.008 * (v / 0.085) ** 2;
    const a = front * f * roll(waist);
    // Let the back sag in the middle and rise toward the flank. Blend
    // the crease direction from back to side so it never forms a belt.
    const across = bell((x - 0.056) / 0.057);
    const drift = drop * across;
    const low = t - 0.59 - 0.55 * curve + drift - 0.021 * across * load;
    const high = under + drift * 0.72 + 0.007 * across;
    const rear =
      b *
      (back * roll(low / (1 + 0.24 * load)) * (1 - 0.16 * load) +
        (0.56 * upper + 0.44 * line) * roll(high));
    // End the trunk crease before it can carve a point in the triceps.
    const armpit = arm * (1 - ease((x - 0.095) / 0.04));
    const lateral =
      flank *
      (side * 0.72 * roll((waist + b * drift) / (1 + 0.17 * load)) +
        armpit * roll(under + b * drift * 0.72));
    // A broad downward bias loads the tissue above each crease. The
    // return is wider than the overhang to keep adjacent rows ordered.
    const sag =
      b *
        (back * bell((low - 0.036) / 0.054) +
          (0.58 * upper + 0.42 * line) * bell((high - 0.038) / 0.05)) +
      flank *
        (side * bell((waist - 0.032) / 0.051) +
          armpit * bell((under - 0.026) / 0.052));
    out[1] -= h * mask * settle * 0.012 * Math.tanh(sag * 0.69);
    out[2] -= h * mask * b * settle * 0.006 * Math.tanh(sag);
    const scale = h * amount * mask;
    out[0] +=
      scale * Math.sign(u) * (lateral + 0.32 * (a + rear) * ease(x / 0.09));
    out[2] += scale * (a - rear + 0.36 * lateral * Math.tanh(v / 0.04));
  };
}
export function thighFolds(shape, weight, seatSize) {
  const tissue = (k) => ((shape.tissue?.[k] ?? 0.5) - 0.5) * 2;
  const mass = clamp((weight - 0.68) / 1.12);
  // Pelvic fullness and projection also move the upper thighs forward.
  // Account for that shift before computing how far the apron can drop.
  const extraDepth =
    mass * (0.033 * (shape.pelvis - 0.57) + 0.032 * (shape.bellyDepth - 0.5));
  const apron = tissue("Abdominal apron");
  const overhang = tissue("Belly overhang");
  const definition = 1.1 + 0.47 * tissue("Fold definition");
  const softness = 1 + 0.18 * tissue("Gravity") - 0.14 * tissue("Firmness");
  const frontLoad = clamp(
    1.05 * ((shape.bellySize ?? 0.5) - 0.5) +
      mass * (0.44 + 0.69 * shape.hang + 0.19 * shape.bellyDepth) +
      0.48 * apron +
      0.32 * overhang +
      0.15 * tissue("Lower abdomen"),
  );
  const backLoad = clamp(
    0.14 +
      0.66 * mass +
      0.65 * (seatSize - 0.5) +
      0.35 * (shape.projection - 0.5) +
      0.14 * tissue("Upper glutes"),
  );
  // Midpoint gives the automatic shape. Limit extra depth above it.
  const gain = (x) => (x < 0.5 ? 2 * x : 1 + 0.65 * (x - 0.5));
  const belly = frontLoad * gain(shape.apronFold);
  const padding = mass * mass * clamp(2 * seatSize);
  const seat = backLoad * gain(shape.seatFold);
  // Shared valley for the return of the lip and its contact shadow.
  const valley = (u, y) => y - apronCrease(u);
  const contact = (u, y, v) => {
    const dist = valley(u, y);
    const load =
      ease((belly - 0.13) / 0.94) *
      ease((0.157 - u) / 0.052) *
      ease((v - 0.022) / 0.048);
    const core = bell((dist * definition) / 0.01);
    const penumbra = bell(dist / 0.031);
    return load * (0.395 * core + 0.215 * penumbra) * definition ** 0.5;
  };
  return {
    contact,
    apronFit: ease((belly - 0.2) / 0.78),
    softness,
    active: belly > 0 || seat > 0,
    apply(u, t, v, hip, h, out) {
      const y = t - hip;
      if (y < -0.18 || y > 0.155 || u > 0.185) return;
      if (belly > 0 && v > 0.015 && y > -0.14) {
        // The fold climbs toward each hip and fades before the outer thigh.
        const width = ease((0.165 - u) / 0.072);
        const d = y + 0.007 - 0.022 * (u / 0.126) ** 2;
        const mask =
          width *
          ease((v - 0.015) / 0.052) *
          ease((0.149 - y) / 0.052) *
          ease((y + 0.14) / 0.06);
        const amount = mask * belly;
        const crease = valley(u, y);
        const root = bell(crease / 0.017) * definition;
        const lip = bell((crease - 0.044) / 0.027);
        const tuck = bell(d / (d < 0 ? 0.05 : 0.037));
        const roll = bell((d - 0.065) / 0.042);
        out[2] +=
          h *
          amount *
          (0.0045 * lip -
            0.005 * root +
            0.005 * roll -
            0.035 * tuck * (0.8 + 0.2 * definition));
        // Drop the projecting lip farther than its root. Using the depth
        // after the tuck keeps the underside clear of the upper thigh.
        const depth = ease((out[2] / h - 0.116 - extraDepth) / 0.073);
        out[1] -=
          h *
          mask *
          Math.min(belly, 1.13) *
          (0.002 * lip -
            0.006 * root +
            0.012 * bell((d - 0.022) / 0.058) +
            0.059 * depth * softness * ease((d + 0.098) / 0.068));
      }
      if (seat > 0 && v < -0.01 && y < 0.05) {
        // Two curved infragluteal folds with a soft roll just above each.
        const mask =
          ease((u - 0.004) / 0.036) *
          ease((0.133 - u) / 0.059) *
          ease((-v - 0.01) / 0.035);
        const d =
          y +
          0.076 -
          0.015 * ((u - 0.065) / 0.068) ** 2 -
          0.018 * (shape.lift - 0.5);
        const amount =
          seat * mask * ease((0.05 - y) / 0.03) * ease((y + 0.18) / 0.04);
        const crease = bell(d / 0.014);
        const roll = bell((d - 0.039) / 0.033);
        // Broad support on either side of the fold. Feather the added
        // volume into the hamstring and leave the cleft and crease intact.
        const pad = h * amount * padding * (1 - crease);
        const cheek = bell((d - 0.041) / 0.046);
        const thigh = bell((d + 0.038) / 0.045);
        out[2] -= pad * (0.009 * cheek + 0.01 * thigh);
        out[1] -= pad * 0.006 * cheek * softness;
        out[2] += h * amount * (0.013 * crease * definition - 0.0085 * roll);
        out[1] -= h * amount * (0.01 * roll * softness + 0.002 * crease);
      }
    },
  };
}
