// Cut in fractions of standing height before the body is reshaped.
// This keeps the embroidered edges attached to their original landmarks.
const ramp = (x) => {
  const a = Math.min(1, Math.max(0, x));
  return a * a * (3 - 2 * a);
};
export const waist = 0.09;

export function nightiePanel(side, t, z, arm) {
  const strap = Math.abs(side - 0.072);
  // Shoulder weights also include the path over the collarbone.
  if (arm && (side > 0.115 || t < 0.213)) return;
  const front = ramp((z + 0.038) / 0.068);
  const peak = 0.242 + 0.023 * front;
  const neck =
    side > 0.072
      ? peak - ramp(strap / 0.045) * 0.057
      : peak - ramp(strap / 0.075) * (0.059 - 0.022 * front);
  const edge = neck - t;
  const hem = -0.099 + 0.022 * ramp(side / 0.14);
  if (t < hem || (edge < 0 && strap > 0.0042)) return;
  if (edge < 0) return { bind: true };
  const yoke = t - waist;
  if (edge < 0.003 || Math.abs(yoke) < 0.002) return { bind: true };
  const lace = edge < 0.026 || (yoke > 0.002 && yoke < 0.02);
  // Narrow embroidered gores sweep down from the side of the neckline.
  const seam = Math.abs(side - 0.095 + 0.024 * Math.cos(14 * yoke));
  const inset = seam < 0.009 && t > waist && front > 0.6;
  // The backing softens into chiffon toward the waist and below the seat.
  const bust =
    front * ramp((yoke - 0.005) / 0.05) * ramp((edge + 0.001) / 0.019);
  const skirt = ramp((0.081 - t) / 0.07) * ramp((t - hem) / 0.035);
  return { lace: lace || inset, lining: Math.max(bust, skirt) };
}
