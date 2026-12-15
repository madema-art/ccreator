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
  if (p.outfit === "none") {
    p.top = "bikini_top";
    p.bottom = "bikini_bottom";
    p.garmentStyles = {
      bikini_top: { pattern: "solid", color: "#393b47" },
      bikini_bottom: { pattern: "solid", color: "#393b47" },
    };
  } else if (Object.hasOwn(looks, p.outfit)) {
    const [top, bottom] = looks[p.outfit];
    Object.assign(p, { top, bottom, outfit: "none" });
  }
  p.underwear = true;
}
