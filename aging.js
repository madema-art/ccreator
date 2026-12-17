import { baseline } from "./surface.js";

const unit = (n) => Math.min(1, Math.max(0, n));
function silver(rgb, strength) {
  const target = [214, 212, 205];
  return (
    "#" +
    target
      .map((v, i) => {
        const channel = parseInt(rgb.slice(1 + 2 * i, 3 + 2 * i), 16);
        return Math.round(channel + (v - channel) * strength)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}

// Derive the look on an isolated render copy. The saved age in years, manual
// skin work, hair dyes and sculpt values remain available when returning to 50.
export function ageLook(data) {
  const level = data.aging ?? 0.5;
  if (level === 0.5) return data;
  const delta = level > 0.5 ? (level - 0.5) * 2 : (level - 0.5) / 0.49;
  const mix = (value, target) =>
    unit(value + (target - value) * Math.abs(delta));
  const surface = { ...data.surface },
    details = (surface.details = { ...surface.details });
  for (const [key, strength] of Object.entries({
    "Fine lines": 1,
    "Deep wrinkles": 0.98,
    "Crow’s feet": 0.98,
    "Lip lines": 0.8,
    "Smile creases": 0.93,
    "Lower lid lines": 0.89,
    "Age spots": 0.89,
    Dryness: 0.63,
    "Under-eye bags": 0.8,
    "Dark circles": 0.47,
    "Sun damage": 0.56,
    Crepiness: 0.88,
    "Uneven pigmentation": 0.48,
    "Broken capillaries": 0.32,
    Roughness: 0.56,
    "Spider veins": 0.43,
    Knuckles: 0.65,
    Elbows: 0.52,
    Knees: 0.45,
  })) {
    const initial = details[key] ?? baseline(key, data.age ?? 0.5);
    details[key] = mix(initial, delta < 0 ? 0 : Math.max(initial, strength));
  }
  const tissue = { ...data.tissue },
    portrait = { ...data.portrait },
    hairDesign = { ...data.hairDesign };
  for (const [key, target] of Object.entries({
    "Skin laxity": 0.68,
    "Neck folds": 0.69,
    "Jowl sag": 0.63,
    Firmness: 0.425,
    Gravity: 0.565,
  })) {
    const initial = tissue[key] ?? 0.5;
    tissue[key] = unit(initial + delta * (target - 0.5));
  }
  for (const [key, target] of Object.entries({
    neckLines: 0.82,
    lowerLid: 0.62,
    fold: 0.86,
    hood: 0.52,
    softness: 0.35,
    browGray: 0.86,
  })) {
    const initial = portrait[key] ?? (key === "browGray" ? 0.1 : 0);
    portrait[key] = mix(initial, delta < 0 ? 0 : Math.max(initial, target));
  }
  portrait.elasticity = unit((portrait.elasticity ?? 0.5) - 0.28 * delta);
  hairDesign.gray = mix(hairDesign.gray ?? 0, delta > 0 ? 0.88 : 0);
  hairDesign.silver = mix(hairDesign.silver ?? 0, delta > 0 ? 0.52 : 0);
  const look = {
    ...data,
    surface,
    portrait,
    tissue,
    hairDesign,
    grayHair: mix(data.grayHair ?? 0, delta > 0 ? 0.88 : 0),
  };
  if (delta > 0) {
    for (const key of ["hairTint", "beardColor", "bodyTint"]) {
      // Ara also uses a silver beard tint to replace the brow texture.
      if (
        key === "beardColor" &&
        (!data.facialHair || data.facialHair === "none")
      )
        continue;
      let rgb = data[key];
      if (
        key === "hairTint" &&
        rgb === "#ffffff" &&
        data.hair?.startsWith("salon")
      )
        rgb = "#9a6038";
      if (/^#[a-f0-9]{6}$/i.test(rgb)) look[key] = silver(rgb, 0.94 * delta);
    }
  }
  return look;
}
