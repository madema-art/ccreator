import { recipe } from "./surface.js";
export const lilac = "#d6b9e6",
  plum = "#68234f";
export const heelFinish = {
  type: 1,
  height: 9,
  pattern: "patent",
  color: plum,
};
export function sundayLook(data) {
  data.outfit = "none";
  data.makeup = 0;
  data.layers = {
    dress: "sunday",
    lingerie: { bra: "cone", brief: "polyester", hose: "whiteTights" },
  };
  data.shoes = "heels";
  (data.shoeStyle ??= {}).heels = { ...heelFinish };
  (data.surface ??= {}).paint = recipe("Sunday Best");
  data.earrings = "pearl_drops";
  data.earringMetal = "gold";
  data.accessories = ["pearl_necklace", "watch_gold"];
  const a = (data.adornments ??= {});
  delete a.ear;
  delete a.chain;
  Object.assign(a, {
    wedding: true,
    manicure: true,
    purse: true,
    purseColor: plum,
  });
}
