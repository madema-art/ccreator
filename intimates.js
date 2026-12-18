// Individual pieces share one catalogue across the editor, saves and renderer.
export const departments = {
  sets: "Sets",
  bra: "Bras",
  brief: "Briefs",
  hose: "Stockings",
  body: "Bodystockings",
  belt: "Garters",
  slip: "Babydolls",
};
export const shades = {
  Noir: "#211d28",
  Ivory: "#fff2d8",
  Rose: "#d79299",
  Garnet: "#8a1635",
  Iris: "#7564a6",
  Marine: "#253c63",
  Jade: "#116358",
  Honey: "#c18a49",
};
export const textiles = [
  "Lace",
  "Nylon",
  "Polyester",
  "Chiffon",
  "Satin",
  "Fishnet",
  "Velvet",
  "Dotted mesh",
  "Rib knit",
  "Diamond",
];
export const suitChoices = {
  cut: ["plunge", "strapless", "long sleeves"],
  feet: ["footed", "ankle"],
  bra: ["braless", "bra", "push-up"],
};
// At 62% transparency the lining still provides its standard coverage.
// The default dye opacity of a particular item is independent of this limit.
export const liningOpacity = 0.38;
export const pieces = {};
function group(slot, rows) {
  for (const [id, name, fabric, shade, opacity = 1, cut = {}] of rows)
    pieces[id] = {
      id,
      slot,
      name,
      fabric,
      color: shades[shade],
      opacity,
      ...cut,
    };
}
export const pastieShapes = ["round", "heart", "star", "flower"];
export const braStyles = [
  "pushUp",
  "supportive",
  "cone",
  "strapless",
  "tieBra",
  "balconette",
  "pasties",
];
group("bra", [
  [
    "cone",
    "Classic cone cup",
    "Satin",
    "Ivory",
    1,
    { color: "#fffdf8", trim: "#d6c9bd", lift: 0.64 },
  ],
  ["pushUp", "Push-up", "Satin", "Garnet", 1, { lift: 1 }],
  ["supportive", "Supportive", "Rib knit", "Ivory", 1, { lift: 0.36 }],
  ["strapless", "Strapless", "Satin", "Iris", 1, { lift: 0.26 }],
  ["tieBra", "String", "Satin", "Jade", 1, { lift: 0 }],
  ["balconette", "Balconette", "Satin", "Marine", 1, { lift: 0.55 }],
  ["pasties", "Pasties", "Satin", "Garnet", 1, { shape: "round" }],
]);
for (const id of braStyles)
  Object.assign(pieces[id], { fittedCup: true, cup: 0.5 });
// Keep legacy IDs readable for saved characters and coordinated sets.
group("bra", [
  ["lift", "Satin push-up", "Satin", "Garnet", 1, { lift: 0.78 }],
  ["bloom", "Lace push-up", "Lace", "Noir", 0.94, { lift: 1 }],
  ["line", "Longline bra", "Lace", "Ivory", 0.94, { long: true }],
  ["plunge", "Plunge bralette", "Chiffon", "Rose", 0.75],
  [
    "bustier",
    "Velvet bustier",
    "Velvet",
    "Marine",
    1,
    { corset: true, lift: 0.6 },
  ],
  ["cage", "Strap bralette", "Satin", "Jade", 1, { straps: true }],
  [
    "balcony",
    "Balconette",
    "Dotted mesh",
    "Garnet",
    0.93,
    { lift: 0.53, sweet: true },
  ],
  ["softcup", "Soft cup", "Rib knit", "Ivory", 1, { sport: true }],
  [
    "basque",
    "Lace basque",
    "Lace",
    "Iris",
    0.95,
    { corset: true, sweet: true, lift: 0.48 },
  ],
  [
    "cross",
    "Cross front",
    "Satin",
    "Marine",
    0.98,
    { cross: true, long: true },
  ],
  [
    "ribbon",
    "Ribbon harness",
    "Velvet",
    "Noir",
    1,
    { cross: true, straps: true, lift: 0.66 },
  ],
  ["band", "Wide band", "Diamond", "Jade", 1, { sport: true, long: true }],
  [
    "daisy",
    "Petal bralette",
    "Lace",
    "Rose",
    0.93,
    { sweet: true, long: true },
  ],
]);
group("brief", [
  [
    "polyester",
    "Classic polyester panties",
    "Polyester",
    "Ivory",
    1,
    {
      color: "#fffdf8",
      trim: "#e6d9ce",
      rise: 0.113,
      leg: 0.46,
      back: 0.2,
      panel: true,
      band: 0.008,
    },
  ],
  [
    "openBrief",
    "Crotchless panties",
    "Lace",
    "Garnet",
    1,
    { openGusset: true },
  ],
  ["minimal", "Minimal brief", "Satin", "Honey", 1, { minimal: true }],
  ["high", "High waist", "Lace", "Noir", 0.93, { high: true }],
  ["hip", "Hipster", "Satin", "Garnet"],
  ["shorty", "Boyshorts", "Lace", "Ivory", 0.88, { short: true }],
  ["vcut", "V front", "Chiffon", "Rose", 0.75, { v: true }],
  ["string", "String briefs", "Satin", "Jade", 1, { minimal: true }],
  [
    "french",
    "French cut",
    "Satin",
    "Iris",
    1,
    { rise: 0.073, leg: 1.52, back: 0.63 },
  ],
  [
    "tanga",
    "Tanga",
    "Lace",
    "Garnet",
    0.93,
    { rise: 0.038, leg: 1.26, back: 1.32, band: 0.012 },
  ],
  [
    "brazil",
    "Brazilian",
    "Diamond",
    "Jade",
    1,
    { rise: 0.052, leg: 1.02, back: 1.04, v: true },
  ],
  [
    "retro",
    "Retro full brief",
    "Dotted mesh",
    "Marine",
    1,
    { rise: 0.107, leg: 0.53, back: 0.23, panel: true },
  ],
  [
    "scallop",
    "Scalloped brief",
    "Lace",
    "Rose",
    0.88,
    { rise: 0.064, leg: 0.77, back: 0.44, scallop: true },
  ],
  [
    "cheek",
    "Cheeky brief",
    "Chiffon",
    "Iris",
    0.85,
    { rise: 0.034, leg: 0.91, back: 0.81, scallop: true },
  ],
  [
    "thong",
    "High-leg thong",
    "Satin",
    "Noir",
    1,
    { rise: 0.071, leg: 1.48, back: 3.4, band: 0.009 },
  ],
  [
    "lowrise",
    "Low-rise bikini",
    "Rib knit",
    "Ivory",
    1,
    { rise: 0.026, leg: 0.93, back: 0.61, band: 0.012 },
  ],
  [
    "wrap",
    "Crossover brief",
    "Velvet",
    "Garnet",
    1,
    { rise: 0.083, leg: 0.73, back: 0.33, v: true, panel: true },
  ],
  [
    "tap",
    "Tap shorts",
    "Satin",
    "Honey",
    1,
    { rise: 0.061, short: true, length: 0.098, scallop: true },
  ],
  [
    "boxer",
    "Boxer briefs",
    "Rib knit",
    "Marine",
    1,
    { rise: 0.065, short: true, length: 0.132, band: 0.018 },
  ],
  [
    "cycle",
    "Long shorts",
    "Diamond",
    "Noir",
    1,
    { rise: 0.088, short: true, length: 0.186, panel: true },
  ],
  [
    "control",
    "Sculpting brief",
    "Nylon",
    "Honey",
    1,
    { rise: 0.138, leg: 0.63, back: 0.35, panel: true },
  ],
  [
    "double",
    "Double strap",
    "Satin",
    "Rose",
    1,
    { rise: 0.045, leg: 1.6, back: 1.23, band: 0.006, double: true },
  ],
]);
group("hose", [
  [
    "whiteTights",
    "White tights",
    "Nylon",
    "Ivory",
    0.96,
    {
      color: "#fffdfa",
      gussetColor: "#fffdfa",
      gussetOpacity: 1,
      pantyhose: true,
      full: true,
    },
  ],
  [
    "vintage",
    "Vintage pantyhose",
    "Nylon",
    "Honey",
    0.39,
    {
      color: "#d3a57b",
      gussetColor: "#d7bfa1",
      gussetOpacity: 0.88,
      pantyhose: true,
      full: true,
    },
  ],
  ["stay", "Lace thigh-highs", "Nylon", "Noir", 0.57, { lace: true }],
  ["silk", "Sheer thigh-highs", "Nylon", "Honey", 0.34],
  ["seam", "Back seam", "Nylon", "Garnet", 0.48, { seam: true }],
  ["net", "Fishnet highs", "Fishnet", "Noir", 0.9],
  ["knee", "Knee highs", "Nylon", "Ivory", 0.65, { knee: true }],
  ["tight", "Waist tights", "Nylon", "Marine", 0.62, { full: true }],
  ["rose", "Floral stockings", "Lace", "Rose", 0.82],
  ["dot", "Polka dot highs", "Dotted mesh", "Noir", 0.8, { lace: true }],
  ["diamond", "Diamond tights", "Diamond", "Iris", 0.69, { full: true }],
  ["rib", "Ribbed overknees", "Rib knit", "Ivory", 0.96, { height: -0.207 }],
  ["ankle", "Lace ankle socks", "Lace", "Rose", 0.94, { height: -0.4 }],
  [
    "stripe",
    "Triple band",
    "Nylon",
    "Marine",
    0.7,
    { height: -0.148, stripe: true },
  ],
]);
group("body", [
  [
    "liquid",
    "Liquid Gloss bodysuit",
    "Patent",
    "Garnet",
    1,
    {
      suit: true,
      shine: 0.9,
      tension: 0.85,
      cut: "plunge",
      feet: "footed",
      bra: "braless",
    },
  ],
  ["sleeve", "Long sleeve", "Lace", "Noir", 0.76, { sleeve: true }],
  ["halter", "Halter mesh", "Fishnet", "Garnet", 0.85, { halter: true }],
  ["scoop", "Scoop neck", "Nylon", "Marine", 0.57],
  ["bare", "Strapless", "Lace", "Ivory", 0.72, { bare: true }],
  ["cap", "Cap sleeve", "Chiffon", "Iris", 0.61, { cap: true }],
  ["mock", "High neck", "Diamond", "Jade", 0.72, { high: true, sleeve: true }],
  [
    "opera",
    "Off shoulder",
    "Dotted mesh",
    "Garnet",
    0.76,
    { bare: true, sleeve: true },
  ],
  [
    "leotard",
    "Ballet body",
    "Velvet",
    "Marine",
    0.92,
    { cap: true, leotard: true },
  ],
  [
    "unitard",
    "Short unitard",
    "Rib knit",
    "Iris",
    0.85,
    { halter: true, short: true },
  ],
]);
group("belt", [
  ["classic", "Four straps", "Lace", "Noir", 0.97],
  ["six", "Six straps", "Satin", "Garnet", 1, { six: true }],
  ["cinch", "Waist cincher", "Velvet", "Marine", 1, { wide: true }],
  [
    "doublebelt",
    "Double band",
    "Diamond",
    "Jade",
    1,
    { double: true, six: true },
  ],
  ["dip", "Dipped lace", "Lace", "Rose", 0.91, { dip: true }],
  [
    "eight",
    "Eight straps",
    "Velvet",
    "Iris",
    1,
    { wide: true, eight: true, six: true },
  ],
]);
group("slip", [
  [
    "blushNightie",
    "Blush nightie",
    "Chiffon",
    "Rose",
    0.38,
    {
      nightie: true,
      color: "#ffc3da",
      hem: 0.365,
      flare: 0.026,
      folds: 16,
    },
  ],
  ["mist", "Empire mini", "Chiffon", "Rose", 0.48, { hem: 0.41 }],
  ["bell", "Lace babydoll", "Lace", "Ivory", 0.68, { hem: 0.36 }],
  ["split", "Open front", "Chiffon", "Noir", 0.58, { hem: 0.34, split: true }],
  ["night", "Satin chemise", "Satin", "Jade", 0.97, { hem: 0.31 }],
  [
    "bias",
    "Bias slip",
    "Satin",
    "Garnet",
    0.92,
    { hem: 0.255, flare: 0.021, folds: 9 },
  ],
  [
    "cloud",
    "Cloud mini",
    "Dotted mesh",
    "Ivory",
    0.74,
    { hem: 0.39, flare: 0.068, folds: 24 },
  ],
  [
    "petal",
    "Petal hem",
    "Lace",
    "Iris",
    0.73,
    { hem: 0.32, flare: 0.053, folds: 12, scallop: true },
  ],
  [
    "wrapslip",
    "Split maxi",
    "Chiffon",
    "Jade",
    0.68,
    { hem: 0.14, split: true, folds: 16 },
  ],
  [
    "tea",
    "Tea length",
    "Diamond",
    "Marine",
    0.84,
    { hem: 0.22, folds: 14, flare: 0.06 },
  ],
]);
export const ensembles = {
  muse: ["Muse", "balcony", "scallop", "dot", "dip"],
  peacock: ["Peacock", "band", "brazil", "mock", "doublebelt"],
  lilac: ["Lilac", "basque", "french", "diamond", "eight", "petal"],
  dusk: ["Dusk", "ribbon", "thong", "dot", "classic"],
  jersey: ["Sunday", "softcup", "lowrise", "rib"],
  garnet: ["Bordeaux", "balcony", "wrap", "opera", "bias"],
  coast: ["Riviera", "cross", "retro", "stripe", "tea"],
  pearl: ["Pearl", "softcup", "shorty", "cloud"],
  meadow: ["Meadow", "band", "string", "wrapslip"],
  candy: ["Candy", "daisy", "double", "ankle"],
  ballet: ["Ballet", "cross", "boxer", "leotard"],
  ember: ["Ember", "lift", "tanga", "seam", "bias"],
  noir: ["Midnight", "bloom", "high", "stay", "classic"],
  ruby: ["Cabaret", "lift", "hip", "seam", "six"],
  ivory: ["Chantilly", "line", "shorty", "bell"],
  blush: ["First light", "plunge", "vcut", "mist"],
  emerald: ["Jade", "cage", "string", "night"],
  sapphire: ["Blue hour", "bustier", "high", "tight", "cinch"],
  floral: ["After dark", "bloom", "high", "sleeve", "split"],
  wine: ["Merlot", "lift", "hip", "halter"],
};
export const heels = [
  ["Kitten", 3, "Rose", "nappa"],
  ["Stiletto", 9, "Noir", "patent"],
  ["Block", 7, "Garnet", "leather"],
  ["Flared", 10, "Jade", "patent"],
  ["Cone", 8, "Honey", "nappa"],
];
export function selection(data, slot) {
  const l = data.layers;
  const item = pieces[l?.lingerie?.[slot]];
  if (
    !item ||
    item.slot !== slot ||
    (slot === "bra" && l.hidetop) ||
    (slot === "brief" && l.hidebottom) ||
    l["hide" + slot] ||
    (l.solo && l.solo !== slot)
  )
    return;
  return { ...item, ...l.finishes?.[item.id] };
}
export function wear(data, ids, replace = false) {
  if (data.outfit === "no_clothing" && ids.length) data.outfit = "none";
  const l = data.layers;
  delete l.solo;
  if (replace) l.lingerie = {};
  const chosen = (l.lingerie ??= {});
  for (const id of ids) {
    const { slot } = pieces[id];
    if (["bra", "body", "slip"].includes(slot)) delete l.topless;
    delete l["hide" + slot];
    if (slot === "bra") delete l.hidetop;
    if (slot === "brief") delete l.hidebottom;
    // Swap foundations without taking off the dress or the other pieces.
    if (
      !replace &&
      ["bra", "brief", "hose"].includes(slot) &&
      ((l.dress && !l.hidedress) || id === "whiteTights")
    ) {
      chosen[slot] = id;
      delete chosen.body;
      continue;
    }
    if (pieces[id].pantyhose) {
      // Adding hosiery under a visible nightie must work in either order.
      // A standalone pair still starts with no other base layers.
      const underSlip = selection(data, "slip") && !l.topless;
      data.outfit = "none";
      for (const k of Object.keys(chosen)) {
        if (underSlip && ["slip", "bra", "brief"].includes(k)) continue;
        delete chosen[k];
      }
      for (const k of [
        "top",
        "bottom",
        "jacket",
        "dress",
        "topless",
        "hidetop",
        "hidebottom",
        "hideOutfit",
      ])
        delete l[k];
    }
    if (pieces[id].suit) {
      for (const slot of Object.keys(chosen)) delete chosen[slot];
      delete l.hidetop;
      delete l.hidebottom;
      l.hidejacket = true;
    } else if (chosen.body === "liquid") delete chosen.body;
    if (pieces[id].nightie) {
      // Start the nightie with no additional underlayers.
      for (const under of ["bra", "brief", "body", "belt"])
        delete chosen[under];
      delete l.hidetop;
      delete l.hidebottom;
    }
    chosen[slot] = id;
    if (slot === "hose") delete chosen.body;
    if (slot === "body") delete chosen.hose;
    if (["bra", "brief", "slip", "belt", "body"].includes(slot)) {
      data.outfit = "none";
      l.hidedress = true;
      if (slot !== "brief" && slot !== "belt") l.top = "bikini_top";
      if (slot !== "bra") l.bottom = "bikini_bottom";
      if (replace || slot === "slip") l.hidejacket = true;
      if (
        pieces[chosen.slip]?.nightie ||
        pieces[id].suit ||
        pieces[chosen.hose]?.pantyhose
      ) {
        // dress() supplies temporary mesh templates for empty slots.
        delete l.top;
        delete l.bottom;
      }
    }
  }
}
// A complete dress or a replacement top/bottom takes precedence over a slip.
export function liquidSuit(data, params) {
  const item = selection(data, "body");
  if (
    item?.suit &&
    !data.layers?.topless &&
    data.outfit !== "no_clothing" &&
    (!params ||
      (params.top === "bikini_top" && params.bottom === "bikini_bottom"))
  )
    return item;
}
// The suit uses a built-in support layer so no second cup mesh can
// intersect its surface. Catalogue bras feed the same fit and motion scale.
export function chestSupport(data, params) {
  const underDress =
    params?.top === "peplum_top" &&
    data.layers?.dress === "sunday" &&
    !data.layers.hidedress &&
    !data.layers.solo;
  if (
    data.layers?.topless ||
    data.outfit === "no_clothing" ||
    (params && params.top !== "bikini_top" && !underDress)
  )
    return 0;
  const suit = liquidSuit(data, params);
  if (suit) return suit.bra === "push-up" ? 1 : suit.bra === "bra" ? 0.46 : 0;
  const bra = selection(data, "bra");
  if (bra?.fittedCup) {
    if (bra.id === "pasties") return 0;
    const amount = bra.support ?? bra.lift;
    return bra.id === "tieBra" ? 0.12 : 0.24 + 0.76 * amount;
  }
  return bra ? 0.38 + 0.62 * (bra.support ?? bra.lift ?? 0) : 0;
}
export function nightie(data, params) {
  if (params.top !== "bikini_top" || params.bottom !== "bikini_bottom") return;
  const slip = selection(data, "slip");
  // Keep the sewn bodice when layering pantyhose under a babydoll.
  // Other coordinated sets can still use their original overskirt cut.
  if (
    slip &&
    (slip.nightie ||
      selection(data, "hose")?.pantyhose ||
      !["bra", "brief", "body"].some((slot) => selection(data, slot)))
  )
    return slip;
}
export function heelStyle(data) {
  if (
    data.shoes !== "heels" ||
    data.layers?.hideShoes ||
    (data.layers?.solo && data.layers.solo !== "Shoes")
  )
    return;
  const s = data.shoeStyle?.heels || {};
  const type = s.type ?? 1;
  return {
    type,
    height: s.height ?? heels[type][1],
    color: s.color ?? shades[heels[type][2]],
    pattern: s.pattern ?? heels[type][3],
  };
}
export const legacyShoe = (id) =>
  /^(shoes0[1-6]|sandals|flipflops|combat_boots)$/.test(id);
export function fitIntimates(p, data) {
  const styles = (p.garmentStyles ??= {});
  const shoe = data.shoeStyle?.[p.shoes];
  if (shoe?.color && !legacyShoe(p.shoes))
    styles[p.shoes] = { ...styles[p.shoes], color: shoe.color };
  const heel = heelStyle(data);
  if (heel) {
    // Pack the profile and centimeter setting into Ara's 0–99 style number.
    styles.heels = {
      color: heel.color,
      pattern: heel.pattern,
      number: heel.type * 16 + heel.height,
    };
  }
  const support = chestSupport(data, p);
  if (support) {
    const size = Math.max(0, Math.min(1, p.breastSize ?? 0.5));
    const strength = support * (0.24 + 0.76 * Math.sqrt(size));
    const firmness = p.breastFirmness ?? 0.5;
    const bra = selection(data, "bra");
    const lift = Math.max(strength * 0.72, bra?.support ?? bra?.lift ?? 0);
    p.breastFirmness = firmness + (1 - firmness) * lift;
    const modifiers = (p.modifiers ??= {});
    for (const [key, target] of [
      ["breast/breast-trans", 0.47],
      ["breast/breast-dist", -0.61],
    ]) {
      const original = modifiers[key] ?? 0;
      modifiers[key] =
        original + strength * target * (1 - Math.sign(target) * original);
    }
  }
  for (const [slot, id] of [
    ["bra", "bikini_top"],
    ["brief", "bikini_bottom"],
  ]) {
    if (p[slot === "bra" ? "top" : "bottom"] !== id) continue;
    const item = selection(data, slot);
    if (!item) {
      if (
        (selection(data, "slip") || selection(data, "body")) &&
        !styles[id]?.color
      )
        styles[id] = { color: "#322b32", pattern: "solid" };
      continue;
    }
    const lift = item.support ?? item.lift;
    styles[id] = {
      number: 1 + Math.round((lift || 0) * 95),
      color: item.color,
      color2: item.trim ?? item.color,
      pattern:
        { Lace: "lace", Satin: "satin", Velvet: "velvet" }[item.fabric] ||
        "solid",
    };
  }
}
