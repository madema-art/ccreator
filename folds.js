// Work relative to the hip joint, in fractions of standing height. Use the
// original surface for the masks and the displaced surface for the drape.
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => {
  const s = clamp(x);
  return s * s * (3 - 2 * s);
};
const bell = (x) => Math.exp(-x * x);
// Rest-space height of the crease, relative to the hip joint.
export const apronCrease = (u) => -0.031 + 0.031 * (u / 0.126) ** 2;
export function thighFolds(shape, weight, seatSize) {
  const tissue = (k) => ((shape.tissue?.[k] ?? 0.5) - 0.5) * 2;
  const mass = clamp((weight - 0.68) / 1.12);
  // Pelvic fullness and projection also move the upper thighs forward.
  // Account for that shift before computing how far the apron can drop.
  const extraDepth =
    mass * (0.033 * (shape.pelvis - 0.57) + 0.032 * (shape.bellyDepth - 0.5));
  const apron = tissue("Abdominal apron");
  const overhang = tissue("Belly overhang");
  const definition = 1 + 0.38 * tissue("Fold definition");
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
    return load * (0.31 * core + 0.23 * penumbra) * definition ** 0.5;
  };
  return {
    contact,
    apronFit: ease((belly - 0.2) / 0.78),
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
          (0.003 * lip -
            0.0035 * root +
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
        out[2] += h * amount * (0.012 * crease * definition - 0.007 * roll);
        out[1] -= h * amount * (0.01 * roll * softness + 0.002 * crease);
      }
    },
  };
}
