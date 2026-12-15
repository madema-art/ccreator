export const looks = {
  lounge: ["tank_top", "resort_shorts", "Tank & shorts"],
  street: ["oversized_tee", "baggy_jeans", "Streetwear"],
  explorer: ["camp_shirt", "cargo_shorts", "Explorer"],
  island: ["tropical_short_shirt", "resort_shorts", "Resort"],
  urban: ["techwear_jacket", "techwear_pants", "Techwear"],
  office: ["silk_blouse", "pencil_skirt_midi", "Office"],
  tailored: ["suit_shirt_tie", "suit_trousers", "Shirt & tie"],
  casual: ["singlet", "cargo_pants", "Utility"],
  scrubs: ["scrub_top", "trousers", "Scrubs"],
  kitchen: ["chef_jacket", "trousers", "Chef"],
  layers: ["peplum_top", "pencil_skirt_maxi", "Peplum"],
  uniform: ["uniform_shirt_long", "uniform_trousers", "Uniform"],
};
export const footwear = [
  "sneakers",
  "tall_boots",
  "combat_boots",
  "loafers",
  "oxfords",
  "heels",
  "sandals",
  "slides",
  "flipflops",
];
export function dress(p) {
  const layers = p.layers || {};
  const showing = (slot) =>
    !layers.solo ? !layers["hide" + slot] : layers.solo === slot;
  delete p.layers;
  if (!showing("Shoes")) p.shoes = "none";
  if (layers.hideOutfit || layers.solo === "Shoes") p.outfit = "none";
  if (p.outfit === "none" || Object.hasOwn(looks, p.outfit)) {
    const { top, bottom, jacket, dress } = outfitParts({ ...p, layers });
    const gown = dress && showing("dress");
    p.outfit = "none";
    p.top = gown ? dress : top && showing("top") ? top : "bikini_top";
    p.bottom = !gown && bottom && showing("bottom") ? bottom : "bikini_bottom";
    p.jacket = jacket && showing("jacket") ? jacket : "none";
    p.garmentStyles = {
      bikini_top: { pattern: "solid", color: "#393b47" },
      bikini_bottom: { pattern: "solid", color: "#393b47" },
      ...layers.styles,
    };
  }
  p.underwear = true;
}

export function equip(data, slot, id) {
  data[slot] = id;
  if (slot === "outfit") data.layers = {};
  if (slot === "shoes") {
    delete data.layers.hideShoes;
    delete data.layers.solo;
  }
}
export function outfitParts(p) {
  const [top, bottom] = Object.hasOwn(looks, p.outfit) ? looks[p.outfit] : [];
  return { top, bottom, ...p.layers };
}
