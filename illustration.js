// Each medium is a starting point. The shared stylization dial stays put
// when a character changes medium, and each medium retains its own edits.
export const inkLabels = {
  outline: "Ink outline",
  folds: "Crease shading",
  shadows: "Shadow depth",
  edge: "Edge light",
  warmth: "Paint warmth",
  saturation: "Paint saturation",
  wash: "Watercolor wash",
  grain: "Paper grain",
  hatch: "Pencil hatching",
  dots: "Halftone dots",
  scale: "Pattern scale",
};

const classic = {
  outline: 0.5,
  folds: 0.5,
  shadows: 0.5,
  edge: 0,
  warmth: 0.5,
  saturation: 0.5,
  wash: 0,
  grain: 0,
  hatch: 0,
  dots: 0,
  scale: 0.5,
};
export const media = {
  Classic: classic,
  Watercolor: {
    ...classic,
    outline: 0.16,
    folds: 0.39,
    shadows: 0.33,
    warmth: 0.58,
    wash: 0.83,
    grain: 0.17,
    saturation: 0.62,
    scale: 0.67,
  },
  Pencil: {
    ...classic,
    outline: 0.88,
    folds: 0.68,
    shadows: 0.45,
    saturation: 0.07,
    grain: 0.34,
    hatch: 0.79,
    scale: 0.43,
  },
  Comic: {
    ...classic,
    outline: 1,
    folds: 0.72,
    shadows: 0.7,
    saturation: 0.82,
    dots: 0.91,
    scale: 0.44,
  },
  Pastel: {
    ...classic,
    outline: 0.1,
    folds: 0.32,
    shadows: 0.2,
    edge: 0.32,
    warmth: 0.43,
    saturation: 0.35,
    wash: 0.38,
    grain: 0.55,
    scale: 0.39,
  },
  Neon: {
    ...classic,
    outline: 0.66,
    folds: 0.62,
    shadows: 0.76,
    edge: 1,
    warmth: 0.13,
    saturation: 0.75,
  },
};

export function validInk({ inkStyle, inkDetails }) {
  const record = (v) =>
    v !== null && typeof v === "object" && !Array.isArray(v);
  return (
    (inkStyle === undefined ||
      (typeof inkStyle === "string" && Object.hasOwn(media, inkStyle))) &&
    (inkDetails === undefined ||
      (record(inkDetails) &&
        Object.entries(inkDetails).every(
          ([name, edits]) =>
            Object.hasOwn(media, name) &&
            record(edits) &&
            Object.entries(edits).every(
              ([key, value]) =>
                Object.hasOwn(inkLabels, key) &&
                Number.isFinite(value) &&
                value >= 0 &&
                value <= 1,
            ),
        )))
  );
}

// Mutate the live uniforms in place. Three reuses them across frames,
// including when motion has wrapped the material's compile hook.
export function updateInk(
  ink,
  { stylization = 0.5, inkStyle = "Classic", inkDetails } = {},
) {
  ink.value = stylization;
  const controls = (ink.controls ??= {});
  for (const [key, initial] of Object.entries(media[inkStyle])) {
    const uniform = (controls["ink_" + key] ??= {});
    const amount = inkDetails?.[inkStyle]?.[key] ?? initial;
    // Match the previous crease strength at 50. Above that point leave
    // enough pigment even in a fully shaded crease (1.28 * .76 < 1).
    uniform.value =
      key === "folds" ? Math.min(2 * amount, 0.72 + 0.56 * amount) : amount;
  }
  return ink;
}
