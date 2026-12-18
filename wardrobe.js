import { lilac } from "./sunday.js";
import { startCut } from "./pixie-cuts.js";
import { fitIntimates } from "./intimates.js";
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
// Keep the previous "none" value as the bikini for existing saves.
// The unclothed character uses the same fully fitted mesh.
export const noClothing = "no_clothing";
export function dress(p) {
  if (p.outfit === noClothing) {
    p.outfit = "none";
    p.layers = { hideShoes: p.layers?.hideShoes, solo: p.layers?.solo };
  }
  const layers = p.layers || {};
  const showing = (slot) =>
    !layers.solo ? !layers["hide" + slot] : layers.solo === slot;
  const wardrobe = { layers, shoeStyle: p.shoeStyle, shoes: p.shoes };
  delete p.layers;
  delete p.shoeStyle;
  if (!showing("Shoes")) p.shoes = "none";
  if (layers.hideOutfit || layers.solo === "Shoes") p.outfit = "none";
  if (p.outfit === "none" || Object.hasOwn(looks, p.outfit)) {
    const { top, bottom, jacket, dress } = outfitParts({ ...p, layers });
    const gown = dress && showing("dress");
    p.outfit = "none";
    p.top = gown ? dress : top && showing("top") ? top : "bikini_top";
    p.bottom = !gown && bottom && showing("bottom") ? bottom : "bikini_bottom";
    p.jacket = jacket && showing("jacket") ? jacket : "none";
    p.garmentStyles = layers.styles || {};
    if (gown && dress === "sunday") {
      p.top = "peplum_top";
      const { color = lilac, pattern = "solid" } = layers.styles?.sunday ?? {};
      p.garmentStyles = { ...p.garmentStyles, peplum_top: { color, pattern } };
      delete p.garmentStyles.sunday;
    }
  }
  fitIntimates(p, wardrobe);
  // The fitted bottom already occupies the underwear slot.
  p.underwear = p.bottom !== "bikini_bottom";
}

export function equip(data, slot, id) {
  if (slot === "hair" && data.hair !== id) {
    startCut(data, id);
  }
  data[slot] = id;
  if (slot === "outfit") {
    data.layers = {};
    if (id === noClothing) data.shoes = "none";
  }
  if (slot === "shoes") {
    if (id === "heels" && data.shoeStyle?.heels)
      delete data.shoeStyle.heels.boot;
    delete data.layers.hideShoes;
    delete data.layers.solo;
  }
}
export function outfitParts(p) {
  const [top, bottom] = Object.hasOwn(looks, p.outfit) ? looks[p.outfit] : [];
  return { top, bottom, ...p.layers };
}

export function restoreOutfit(data, previous) {
  for (const key of ["outfit", "layers", "shoes", "shoeStyle"])
    data[key] = structuredClone(previous[key]);
}
