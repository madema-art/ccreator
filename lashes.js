// Each extension is fitted to the upper-lid ribbons on Ara's fourth lash
// mesh. Dimensions are millimetres of extra curl, reach and outward sweep.
export const extensions = {
  wisps: ["Feather wisps", 2, 1, 1, 0.43],
  kitten: ["Kitten flick", 4, 2, 4, 0.8],
  dollLash: ["Doll eye", 8, 4, 0, 1],
  flutter: ["Flutter", 5, 3, 2, 0.64],
  outer: ["Outer corner", 6, 2, 8, 0.9],
  spikes: ["Spiked clusters", 8, 4, 3, 1],
  curl: ["High curl", 10, 1, 2, 1],
  sweep: ["Cat eye XL", 8, 5, 12, 1],
  velvetLash: ["Velvet volume", 6, 6, 4, 1.6],
  showgirl: ["Showgirl XXL", 14, 7, 10, 1.35],
  fanLash: ["Runway fan", 10, 8, 16, 1.6],
  drama: ["Stage drama XXXL", 18, 11, 12, 1.85],
};
export const lashOptions = {
  none: "No lashes",
  eyelashes01: "Natural",
  eyelashes02: "Defined",
  eyelashes03: "Full",
  eyelashes04: "False lashes",
  ...Object.fromEntries(
    Object.entries(extensions).map(([id, p]) => [id, p[0]]),
  ),
};
const clamp = (x) => Math.min(1, Math.max(0, x));
export function extendLash(p, uv, i, style, side) {
  const [, curl, reach, flare] = extensions[style];
  const u = uv.getX(i),
    v = uv.getY(i) - (side < 0 ? 0.32 : 0);
  // The two upper strips are offset vertically in the texture. Keep
  // both sewn edges in place, and leave lower lashes alone.
  if (v < 0.29 || u < 0.31) return;
  const along = clamp((u - 0.33) / 0.64);
  const root = 0.556 + 0.53 * (u - 0.54) ** 2;
  const tip = clamp((root - v) / 0.161);
  const focus =
    style === "dollLash"
      ? Math.sin(Math.PI * along)
      : style === "outer" || style === "sweep" || style === "kitten"
        ? along ** 1.6
        : style === "spikes" || style === "flutter"
          ? 0.66 + 0.34 * Math.cos(43 * along)
          : 0.8 + 0.2 * along;
  const d = 0.001 * tip * clamp(5 * along) * focus;
  p.x += side * flare * d * along;
  p.y += curl * d * (0.55 + 0.45 * tip);
  p.z += reach * d * (1.4 - 0.4 * tip);
}
export function lashPigment(bytes, width, style) {
  const density = extensions[style][4];
  for (let i = 3; i < bytes.length; i += 4) {
    const x = ((i >> 2) % width) / width;
    const cluster =
      style === "spikes"
        ? 0.16 + 0.84 * Math.cos(44 * x) ** 8
        : style === "flutter" || style === "wisps"
          ? 0.4 + 0.6 * Math.cos(78 * x) ** 2
          : 1;
    bytes[i] *= density * cluster;
  }
}
