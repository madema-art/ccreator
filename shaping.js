export const defaults = {
  bellyDepth: 0.5,
  hang: 0.66,
  pelvis: 0.57,
  projection: 0.5,
  lift: 0.5,
  seatWidth: 0.5,
  roundness: 0.5,
  armHair: 0,
  legHair: 0,
  chestHair: 0,
  backHair: 0,
  bodyTint: "#502f21",
};
export const sections = {
  Abdomen: [
    ["Belly projection", "bellyDepth"],
    ["Lower belly hang", "hang"],
    ["Pelvic fullness", "pelvis"],
  ],
  Breasts: [
    ["Breast size", "breastSize"],
    ["Firmness", "breastFirmness"],
    ["Spacing", 0, 1],
    ["Height", 0, 0],
    ["Shape", 0, 2],
  ],
  Glutes: [
    ["Projection", "projection"],
    ["Lift", "lift"],
    ["Width", "seatWidth"],
    ["Roundness", "roundness"],
    ["Butt size", 22, 0],
  ],
  "Body hair": [
    ["Arms", "armHair"],
    ["Legs", "legHair"],
    ["Chest & stomach", "chestHair"],
    ["Back", "backHair"],
  ],
  "Facial hair": [],
};
export const options = {
  Abdomen: {
    High: [40, 14, 32],
    Balanced: [50, 50, 50],
    "Low & full": [62, 84, 78],
  },
  Glutes: {
    Flat: [23, 44, 43, 31, 24],
    Natural: [50, 50, 50, 50, 50],
    Rounded: [75, 53, 57, 84, 68],
    Lifted: [64, 84, 47, 58, 61],
    Wide: [55, 48, 84, 60, 60],
    Full: [89, 42, 72, 78, 85],
  },
  "Body hair": {
    Smooth: [0, 0, 0, 0],
    Light: [22, 30, 20, 5],
    Medium: [48, 58, 55, 20],
    Dense: [85, 95, 90, 65],
  },
};
export const beards = {
  none: "Clean shave",
  stubble: "Stubble",
  mustache: "Mustache",
  mustache_stubble: "Mustache & stubble",
  goatee: "Goatee",
  short_beard: "Short beard",
  full_beard: "Full beard",
  long_beard: "Long beard",
};
