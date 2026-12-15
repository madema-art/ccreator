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
  "Chiffon",
  "Satin",
  "Fishnet",
  "Velvet",
];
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
]);
group("brief", [
  ["high", "High waist", "Lace", "Noir", 0.93, { high: true }],
  ["hip", "Hipster", "Satin", "Garnet"],
  ["shorty", "Boyshorts", "Lace", "Ivory", 0.88, { short: true }],
  ["vcut", "V front", "Chiffon", "Rose", 0.75, { v: true }],
  ["string", "String briefs", "Satin", "Jade", 1, { minimal: true }],
]);
group("hose", [
  ["stay", "Lace thigh-highs", "Nylon", "Noir", 0.57, { lace: true }],
  ["silk", "Sheer thigh-highs", "Nylon", "Honey", 0.34],
  ["seam", "Back seam", "Nylon", "Garnet", 0.48, { seam: true }],
  ["net", "Fishnet highs", "Fishnet", "Noir", 0.9],
  ["knee", "Knee highs", "Nylon", "Ivory", 0.65, { knee: true }],
  ["tight", "Waist tights", "Nylon", "Marine", 0.62, { full: true }],
  ["rose", "Floral stockings", "Lace", "Rose", 0.82],
]);
group("body", [
  ["sleeve", "Long sleeve", "Lace", "Noir", 0.76, { sleeve: true }],
  ["halter", "Halter mesh", "Fishnet", "Garnet", 0.85, { halter: true }],
  ["scoop", "Scoop neck", "Nylon", "Marine", 0.57],
  ["bare", "Strapless", "Lace", "Ivory", 0.72, { bare: true }],
  ["cap", "Cap sleeve", "Chiffon", "Iris", 0.61, { cap: true }],
]);
group("belt", [
  ["classic", "Four straps", "Lace", "Noir", 0.97],
  ["six", "Six straps", "Satin", "Garnet", 1, { six: true }],
  ["cinch", "Waist cincher", "Velvet", "Marine", 1, { wide: true }],
]);
group("slip", [
  ["mist", "Empire mini", "Chiffon", "Rose", 0.48, { hem: 0.41 }],
  ["bell", "Lace babydoll", "Lace", "Ivory", 0.68, { hem: 0.36 }],
  ["split", "Open front", "Chiffon", "Noir", 0.58, { hem: 0.34, split: true }],
  ["night", "Satin chemise", "Satin", "Jade", 0.97, { hem: 0.31 }],
]);
export const ensembles = {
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
    delete l["hide" + slot];
    if (slot === "bra") delete l.hidetop;
    if (slot === "brief") delete l.hidebottom;
    chosen[slot] = id;
    if (slot === "hose") delete chosen.body;
    if (slot === "body") delete chosen.hose;
    if (["bra", "brief", "slip", "belt", "body"].includes(slot)) {
      data.outfit = "none";
      l.hidedress = true;
      if (slot !== "brief" && slot !== "belt") l.top = "bikini_top";
      if (slot !== "bra") l.bottom = "bikini_bottom";
      if (replace || slot === "slip") l.hidejacket = true;
    }
  }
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
// The opaque lining remains under the adjustable outer fabric.
export function lining(item) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          0x33 +
            (parseInt(item.color.slice(i, i + 2), 16) - 0x33) * item.opacity,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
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
    if (lift)
      p.breastFirmness =
        (p.breastFirmness ?? 0.5) + (1 - (p.breastFirmness ?? 0.5)) * lift;
    styles[id] = {
      number: 1 + Math.round((lift || 0) * 95),
      color: lining(item),
      color2: item.trim ?? item.color,
      pattern:
        { Lace: "lace", Satin: "satin", Velvet: "velvet" }[item.fabric] ||
        "solid",
    };
  }
}
