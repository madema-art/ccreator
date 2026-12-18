import { detailGroups } from "./face-controls.js";
export const groups = {
  Face: [
    "scan-face",
    ["Face width", 2, 1],
    ["Face length", 2, 2],
    ["Cheekbones", 17, 1, 18],
    ["Chin width", 16, 3],
    ["Fullness", 1, 1],
    ["Forehead height", 3, 1],
    ["Temple fullness", 3, 3],
    ["Chin height", 16, 4],
    ["Chin cleft", 16, 1],
    ["Chin angle", 16, 5],
  ],
  Eyes: [
    "eye",
    ["Eye size", 6, 11, 7],
    ["Spacing", 6, 10, 7],
    ["Outer corner", 6, 12, 7],
    ["Inner corner", 6, 13, 7],
    ["Lid opening", 6, 6, 7],
    ["Lid fold", 6, 4, 7],
    ["Under-eye volume", 6, 0, 7],
  ],
  Brows: [
    "spline",
    ["Brow height", 4, 2],
    ["Brow angle", 4, 1],
    ["Brow ridge", 4, 0],
  ],
  Nose: [
    "triangle",
    ["Width", 8, 4],
    ["Length", 8, 3],
    ["Depth", 8, 5],
    ["Tip height", 10, 6],
    ["Tip width", 9, 1],
    ["Nostril width", 9, 0],
    ["Bridge curve", 10, 1],
    ["Nostril angle", 10, 5],
  ],
  Mouth: [
    "smile",
    ["Width", 11, 0],
    ["Lip height", 11, 1],
    ["Upper lip", 13, 7],
    ["Lower lip", 13, 5],
    ["Corner height", 13, 3],
    ["Dimples", 13, 0],
    ["Laugh lines", 13, 1],
    ["Cupid’s bow", 12, 4],
    ["Mouth height", 11, 4],
  ],
  Ears: [
    "ear",
    ["Size", 14, 1, 15],
    ["Rotation", 14, 5, 15],
    ["Width", 14, 6, 15],
    ["Lobes", 14, 3, 15],
    ["Point", 14, 4, 15],
  ],
  Jaw: [
    "shield",
    ["Chin width", 16, 3],
    ["Chin height", 16, 4],
    ["Chin angle", 16, 5],
    ["Chin prominence", 16, 2],
    ["Chin cleft", 16, 1],
    ["Side definition", 16, 0],
  ],
  Cheeks: [
    "smile",
    ["Cheekbones", 17, 1, 18],
    ["Outer fullness", 17, 0, 18],
    ["Inner fullness", 17, 2, 18],
    ["Height", 17, 3, 18],
  ],
  Forehead: [
    "scan-face",
    ["Height", 3, 1],
    ["Projection", 3, 0],
    ["Cranial shape", 3, 2],
    ["Temple fullness", 3, 3],
  ],
  Hair: ["waves"],
  Skin: ["droplet"],
  Makeup: ["palette"],
  Body: [
    "person-standing",
    ["Build · feminine to masculine", "gender"],
    ["Height", "height"],
    ["Muscle", "muscle"],
    ["Body size", "weight"],
    ["Age", "age"],
    ["Torso depth", 19, 0],
    ["Waist depth", 20, 0],
    ["Upper arm fullness", 29, 8, 30],
    ["Thigh fullness", 31, 8, 32],
    ["Torso width", 19, 1],
    ["Hip width", 20, 1],
    ["Neck width", 5, 2],
    ["Hand size", 23, 3, 24],
  ],
  Outfit: ["shirt"],
  Jewelry: ["gem"],
};
// Rows follow each group's slider order. Face values are signed percentages
// around neutral. Body values are absolute and skip frame, stature and age.
export const recipes = {
  Nose: {
    Straight: [0, 0, 0, 0, 0, 0, 0, 0],
    Button: [-16, -52, -30, 54, 12, -6, -24, 16],
    Aquiline: [-18, 38, 48, -28, -22, -14, 76, -16],
    Broad: [68, -6, -18, 0, 38, 62, -8, 10],
    Narrow: [-62, 18, 28, 2, -48, -38, 8, 0],
    Roman: [10, 32, 64, -14, 4, 8, 48, -4],
    Upturned: [-8, -22, 28, 78, -16, -10, -52, 40],
    Downturned: [0, 46, 22, -78, 2, 10, 28, -32],
    Rounded: [28, -12, 30, 0, 78, 18, 0, 0],
    Flat: [42, -22, -72, 4, 30, 48, -16, 0],
    Long: [-12, 72, 36, -12, -8, 0, 0, 0],
    Flared: [32, 6, 8, 20, -12, 82, 4, 58],
    "Ski slope": [-34, 12, 56, 38, -18, -36, -92, -10],
    "High bridge": [-38, 47, 84, 5, -37, 12, 24, 4],
    "Wide tip": [-10, -10, 36, -15, 96, -42, 10, -25],
    Petite: [-68, -74, -30, 24, -70, -50, -16, 8],
    "Low bridge": [-20, -6, -64, 18, -34, 22, -74, 24],
    Pinched: [-30, 16, 46, -16, -84, -86, 8, -54],
    Bell: [50, 44, 15, -52, 70, 78, -40, -36],
    Hawk: [-48, 65, 74, -72, -42, -8, 83, 18],
    "Short & wide": [74, -71, -32, 40, 44, 75, 6, 32],
    "High tip": [-40, -5, 73, 94, 23, -20, 14, 37],
    Convex: [37, 8, 76, -18, 42, 38, 90, -5],
    Sculpted: [9, 46, 26, 41, -78, 60, -32, 70],
  },
  Eyes: {
    Classic: [0, 0, 0, 0, 0, 0, 0],
    Almond: [6, 0, 32, -10, -12, 16, 0],
    Round: [24, 0, 0, 0, 66, -18, 0],
    Hooded: [-8, 0, 0, 0, -26, 74, 6],
    Upturned: [4, 0, 68, -18, 0, 8, 0],
    Downturned: [4, 0, -62, 18, 8, 2, 10],
    "Long almond": [0, 0, 28, -56, -5, -19, 0],
    "Soft arc": [0, 0, -16, -40, 38, 20, 0],
    "Open oval": [0, 0, 6, 0, 39, -10, 0],
    Narrow: [-12, 6, 12, 0, -64, 30, 6],
    Deep: [-8, 2, -6, 0, -18, 48, 46],
    Soft: [14, 10, -18, 8, 20, -26, 18],
    Doe: [44, 21, -18, -9, 55, -48, 12],
    "Cat eye": [15, -14, 87, -43, -32, 16, -30],
    "Heavy hood": [-9, -5, -34, 19, -54, 92, 31],
    Doll: [76, 16, 14, 6, 72, -36, -16],
    "Slender almond": [11, 25, 43, -23, -56, -28, -14],
    Sleepy: [-14, 22, -56, -7, -47, 34, 54],
    "Round hood": [30, -26, -8, 15, 57, 78, 28],
    "Low crease": [2, 18, -9, 0, -8, -86, 12],
    "High crease": [27, 10, 18, 10, 34, 81, -16],
    Winged: [-4, 15, 76, 9, 24, -14, -18],
    Puppy: [36, -8, -73, 22, 46, 16, 22],
    "Fine crease": [0, 0, 14, -4, 12, -27, 0],
    "Sculpted oval": [10, -15, 7, -26, 27, 30, 57],
  },
  Mouth: {
    Classic: [0, 0, 0, 0, 0, 0, 0, 0],
    Full: [8, 36, 58, 58, 4, 0, 0, 4],
    Thin: [-4, -38, -56, -56, 0, 0, 0, 0],
    Wide: [66, 0, 0, 4, 6, 0, 0, 0],
    Petite: [-58, -14, 6, 10, 8, 0, 0, -16],
    "Cupid’s bow": [-12, 12, 42, 6, 4, 0, 0, -68],
    "Full lower": [0, 16, -18, 72, 0, 0, 0, 0],
    "Full upper": [0, 16, 68, -12, 0, 0, 0, 14],
    Upturned: [22, 0, 0, 6, 64, 24, 0, 0],
    Downturned: [4, 0, 0, 0, -62, 0, 16, 0],
    Dimpled: [20, 4, 6, 6, 36, 86, 14, 0],
    Heart: [-38, 36, 46, 42, 20, 0, 0, -46],
    "Fine bow": [-8, -56, -62, -42, 16, 6, 8, -86],
    "Wide & full": [71, 46, 62, 76, 4, 30, 12, 30],
    Rosebud: [-73, 57, 60, 54, 26, 20, 6, -68],
    Straight: [40, -22, -10, -24, 0, -28, -18, 76],
    "Soft pout": [-29, 46, 20, 82, -38, 0, 0, 36],
    "Deep V": [20, 34, 70, 12, -24, 12, 8, -94],
    "Long & fine": [84, -58, -76, -62, 0, 0, 0, 12],
    "High corners": [34, -12, 34, -14, 81, 53, 20, 14],
    "Heavy lower": [36, 44, -50, 90, -45, 0, 0, 12],
    "Bee stung": [-20, 76, 86, 84, 6, 20, 10, 36],
    "Top heavy": [22, 32, 82, -56, 8, 0, 0, -30],
    "Small & thin": [-66, -45, -34, -56, -32, 0, 0, -40],
  },
  Ears: {
    Classic: [0, 0, 0, 0, 0],
    Small: [-46, 0, -12, -12, 0],
    Large: [54, 0, 8, 18, 0],
    Wide: [0, 0, 68, 0, 0],
    Slim: [12, 4, -62, 0, 0],
    Angled: [4, 68, 0, 0, 0],
    Swept: [12, -68, -10, 0, 14],
    "Long lobe": [8, 0, 0, 84, 0],
    "Short lobe": [-6, 0, 0, -76, 0],
    Pointed: [26, -12, 0, -18, -90],
    Triangular: [8, 0, 24, 0, 88],
    Petite: [-34, 20, -38, -62, 10],
  },
  Brows: {
    Natural: [0, 0, 0],
    Raised: [60, 0, 0],
    Low: [-52, 0, 0],
    Angled: [0, 76, 0],
    Sloped: [0, -74, 0],
    Strong: [-18, 18, 82],
    Soft: [8, 0, -68],
    Lifted: [36, 48, 10],
    Stern: [-24, 54, 52],
    "High arch": [54, 66, -18],
    "Low arch": [-66, 47, 14],
    Fine: [16, -4, -14],
    Tapered: [32, -26, 5],
    Bold: [-8, -25, 50],
    "High slope": [64, -65, -36],
    Flat: [0, -22, 10],
    "Deep set": [-70, -28, 84],
    Steep: [12, 94, 15],
    Delicate: [42, 14, -55],
    Rounded: [16, 30, -32],
    Tilted: [-26, -86, 12],
    Elevated: [88, 26, -18],
    Swept: [24, 71, -8],
    Subtle: [-10, -6, -48],
  },
  Jaw: {
    Classic: [0, 0, 0, 0, 0, 0],
    Square: [70, 0, 62, 12, 0, 36],
    Tapered: [-62, 24, -28, 10, 0, 0],
    Round: [14, -24, -70, 0, 0, -20],
    Cleft: [20, 6, 16, 14, 88, 24],
    Long: [4, 72, 8, 18, 0, 0],
    Short: [8, -62, -12, 0, 0, 0],
    Forward: [8, 0, 4, 78, 0, 16],
    Receding: [-8, -8, 0, -70, 0, 0],
  },
  Cheeks: {
    Classic: [0, 0, 0, 0],
    High: [48, 0, -10, 68],
    Low: [18, 10, 16, -64],
    Sculpted: [68, -34, -56, 18],
    Full: [12, 64, 62, 0],
    Hollow: [26, -48, -66, 0],
    Broad: [72, 48, 0, 0],
    Soft: [-28, 22, 30, 0],
    Flat: [-62, -22, -16, 0],
  },
  Forehead: {
    Classic: [0, 0, 0, 0],
    Tall: [70, 0, 0, 0],
    Short: [-64, 0, 0, 0],
    Rounded: [8, 70, 30, 8],
    Sloped: [0, -70, -24, 0],
    Broad: [12, 0, 24, 74],
    Narrow: [0, 0, -24, -68],
    Domed: [34, 48, 62, 18],
    Flat: [8, -38, -56, 0],
  },
  Body: {
    "Very thin": [12, -50, 38, 36, 30, 30, 38, 40, 34, 45],
    Slim: [28, 4, 46, 42, 40, 42, 44, 46, 42, 48],
    Average: [45, 48, 50, 50, 50, 50, 50, 50, 50, 50],
    "Slightly muscular": [64, 44, 52, 48, 54, 54, 53, 49, 54, 50],
    Athletic: [82, 32, 55, 44, 60, 60, 56, 48, 58, 52],
    Muscular: [98, 52, 60, 48, 68, 64, 62, 50, 66, 54],
    Stocky: [66, 78, 62, 58, 61, 64, 64, 58, 64, 55],
    "Absolute unit": [100, 92, 75, 59, 86, 78, 76, 60, 82, 66],
    Curvy: [42, 75, 48, 58, 50, 66, 46, 74, 48, 50],
    Fat: [24, 111, 56, 60, 61, 60, 56, 58, 56, 52],
    "Very heavy": [20, 145, 58, 62, 65, 68, 60, 64, 62, 54],
    "Morbidly obese": [16, 180, 66, 66, 72, 74, 66, 66, 70, 56],
  },
};
// Extra morphs for these cards are stored as ordinary slider values. Leave
// expression, skin, makeup, iris color and the rest of the portrait alone.
export const sculptedShapes = {
  Jaw: {
    name: "Soft U chin",
    row: [10, 12, -52, 6, -100, -24],
    detail: {},
    contours: { chinDrape: 0.78, chinFold: 0.78, chinCurve: 0.82 },
  },
  Eyes: {
    name: "Open hood",
    row: [7, 14, 15, -31, 57, 32, 15],
    detail: {
      "eyes/eye-height1": 0.35,
      "eyes/eye-height3": 0.28,
      "eyes/eye-eyefold-angle": 0.21,
    },
    contours: { hood: 0.38, lidRoll: 0.76, lidShelf: 0.63 },
  },
  Nose: {
    name: "Round wings",
    row: [13, -6, -40, -30, 45, 9, -19, -24],
    detail: {
      "nose/nose-volume": 0.23,
      "nose/nose-width1": -0.12,
      "nose/nose-width2": 0.04,
      "nose/nose-base": -0.26,
      "nose/nose-septumangle": -0.15,
      "nose/nose-flaring": -0.35,
    },
    contours: { bulb: 0.79, ala: 0.68, bridge: 0.36, rimCover: 0.67 },
  },
  Mouth: {
    name: "Soft smile",
    row: [90, -4, -42, 38, 35, 19, 16, 8],
    detail: {
      "mouth/mouth-upperlip-height": -0.54,
      "mouth/mouth-lowerlip-height": 0.19,
      "mouth/mouth-lowerlip-width": -0.07,
      "mouth/mouth-upperlip-width": -0.15,
      "mouth/mouth-cupidsbow": -0.14,
    },
    contours: { lipPad: 0.33, corners: 0.51, lipTaper: 0.72 },
  },
};

export function choices(key) {
  const rows = Object.entries(recipes[key]);
  const shape = sculptedShapes[key];
  // Keep the original numbered thumbnail IDs and the first (neutral) card.
  const options = rows.map(([name, row], i) => ({
    name,
    ...(key === "Brows"
      ? { eyebrows: "eyebrow" + String((i % 12) + 1).padStart(3, "0") }
      : {}),
    id: "pick-" + key + i,
    values: row.map((v, j) => [
      key === "Body" ? (j < 2 ? j + 2 : j + 3) : j,
      key === "Body" ? v / 100 : (v + 100) / 200,
    ]),
  }));
  if (shape)
    options.splice(1, 0, {
      name: shape.name,
      id: "pick-" + key + "-contour",
      values: shape.row.map((v, j) => [j, (v + 100) / 200]),
      detail: shape.detail,
      contours: shape.contours,
    });
  // Only the corner angles, opening and lid fold define an eye shape.
  // Use the same subset for selection, the guided editor and thumbnails.
  if (key === "Eyes")
    for (const option of options)
      option.values = option.values.filter(([i]) => i >= 2 && i <= 5);
  return options;
}

export function featureField([name, g, i, pair], data, catalog, base) {
  if (typeof g === "string" && !g.startsWith("forma/"))
    return {
      name,
      value: data[g],
      set: (v) => (data[g] = v),
      reset: () => (data[g] = base[g]),
    };
  let { id, bipolar } =
      typeof g === "string"
        ? { id: g, bipolar: true }
        : catalog.sliders[g].sliders[i],
    keys = [id];
  if (pair) keys.push(catalog.sliders[pair].sliders[i].id);
  return {
    name,
    value: ((data.modifiers[id] || 0) + (bipolar ? 1 : 0)) / (bipolar ? 2 : 1),
    set: (v) =>
      keys.forEach((k) => (data.modifiers[k] = bipolar ? 2 * v - 1 : v)),
    reset: () => keys.forEach((k) => delete data.modifiers[k]),
  };
}

// Share the editor's left/right bindings with the guide and thumbnail renderer.
export function applyFeature(key, option, data, catalog) {
  const fields = groups[key].slice(1);
  if (key !== "Eyes" && !(key === "Jaw" && option.contours))
    for (const desc of Object.values(detailGroups(key, fields)).flat()) {
      featureField(desc, data, catalog).reset();
    }
  if (option.eyebrows) {
    if (data.portrait) delete data.portrait.brows;
    data.eyebrows = option.eyebrows;
  }
  if (key === "Eyes") {
    // Open hood contributes defaults only to untouched refinements. When
    // leaving that cut, discard just its unedited defaults.
    const hood = sculptedShapes.Eyes;
    const previous =
      option.name !== hood.name &&
      hood.row
        .slice(2, 6)
        .every(
          (v, i) =>
            Math.abs(
              featureField(fields[i + 2], data, catalog).value -
                (v + 100) / 200,
            ) < 1e-5,
        );
    for (const [target, defaults] of [
      [data.modifiers, hood.detail],
      [(data.portrait ??= {}), hood.contours],
    ]) {
      for (const [k, v] of Object.entries(defaults)) {
        if (option.name === hood.name) target[k] ??= v;
        else if (previous && target[k] === v) delete target[k];
      }
    }
    for (const [i, v] of option.values)
      featureField(fields[i], data, catalog).set(v);
    return;
  }
  for (const [i, v] of option.values)
    featureField(fields[i], data, catalog).set(v);
  if (option.contours) {
    Object.assign((data.portrait ??= {}), option.contours);
    Object.assign(data.modifiers, option.detail);
  } else if (
    sculptedShapes[key] &&
    Object.keys(sculptedShapes[key].contours).some(
      (k) =>
        [
          "lidRoll",
          "lidShelf",
          "rimCover",
          "lipTaper",
          "chinCurve",
          "chinDrape",
          "chinFold",
        ].includes(k) && k in (data.portrait ?? {}),
    )
  ) {
    // Switching away clears this card's defaults. Preserve custom values
    // from older saves and hand edits that differ from the preset.
    for (const [k, v] of Object.entries(sculptedShapes[key].contours)) {
      if (data.portrait?.[k] === v) delete data.portrait[k];
    }
  }
}

export function selectedFeature(options, fields, data) {
  return options.find(
    (o) =>
      (!o.eyebrows || o.eyebrows === data.eyebrows) &&
      o.values.every(([i, v]) => Math.abs(fields[i].value - v) < 0.00001) &&
      Object.entries(o.contours ?? {}).every(
        ([k, v]) => data.portrait?.[k] === v,
      ) &&
      Object.entries(o.detail ?? {}).every(
        ([k, v]) => Math.abs((data.modifiers[k] ?? 0) - v) < 0.00001,
      ),
  )?.id;
}
