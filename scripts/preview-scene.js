import { looks, footwear } from "../wardrobe.js";
import { options, sections } from "../shaping.js";
import { recipes, choices, groups, applyFeature } from "../features.js";
import { buildParams } from "../character.js";
import { addVolume } from "../volume.js";
import { createCharacter } from "ara3d";
import * as T from "three";
let c = await fetch("/assets/catalog.json").then((r) => r.json());
let scene = new T.Scene(),
  cam = new T.PerspectiveCamera(25, 1, 0.01, 30),
  renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(240, 240);
renderer.setClearColor(0x353334);
scene.add(new T.HemisphereLight(0xfff5ee, 0xe3cfcb, 0.76));
for (let [x, y, z, p] of [
  [-1, 5, 3, 2.75],
  [3, 3, -3, 3],
  [4, 1, 2, 0.35],
]) {
  let l = new T.DirectionalLight(0xfff5ee, p);
  l.position.set(x, y, z);
  scene.add(l);
}
export const items = Object.keys(recipes).flatMap((key) =>
  choices(key).map((item) => ({ ...item, key })),
);
for (const key of ["Glutes", "Abdomen"]) {
  Object.values(options[key]).forEach((row, index) =>
    items.push({
      id: "pick-" + key + index,
      key,
      values: row.map((v, j) => [j, v / 100]),
    }),
  );
}
for (const id of [...Object.keys(looks), ...footwear])
  items.push({
    id,
    key: footwear.includes(id) ? "Shoes" : "Clothes",
    values: [],
  });
for (let i = 0; i < 3; i++)
  items.push({ key: "Frame", id: "frame" + i, values: [], gender: i / 2 });
import { cuts, pieces } from "../garments.js";
for (const id of cuts) items.push({ id, key: "Cuts", values: [] });
for (const [slot, ids] of Object.entries(pieces))
  for (const id of ids)
    items.push({ id: "part-" + id, slot, key: "Parts", values: [] });
import { structures } from "../heritage.js";
for (const item of structures(c))
  items.push({ ...item, key: "Portraits", values: [] });
export const render = async (i) => {
  const { key, values, id } = items[i],
    body = ["Glutes", "Abdomen", "Body"].includes(key);
  let d = {
    gender: items[i].gender ?? (body ? 0.68 : 0),
    eyebrows: items[i].eyebrows ?? "eyebrow001",
    age: 0.5,
    weight: key === "Abdomen" ? 1.55 : 0.48,
    height: 0.5,
    muscle: 0.45,
    skin: items[i].gender ? "young_caucasian_male" : "young_caucasian_female",
    hair: key === "Frame" && items[i].gender ? "short03" : "ponytail01",
    outfit:
      key === "Frame"
        ? "lounge"
        : key === "Clothes"
          ? id
          : body || key === "Shoes"
            ? "lounge"
            : "female_casualsuit01",
    shoes: key === "Shoes" ? id : "none",
    modifiers: items[i].modifiers || {},
  };
  if (items[i].contours) applyFeature(key, items[i], d, c);
  else
    for (let [j, v] of values) {
      let [, g, k, p] = sections[key]?.[j] || groups[key][j + 1];
      if (typeof g === "string") d[g] = v;
      else
        for (let a of p ? [g, p] : [g])
          d.modifiers[c.sliders[a].sliders[k].id] = 2 * v - 1;
    }
  const params = buildParams(d, c);
  if (key === "Cuts") params.hair = id;
  if (key === "Parts") {
    const slot = items[i].slot;
    Object.assign(params, {
      outfit: "none",
      top: "tank_top",
      bottom: slot === "dress" ? "bikini_bottom" : "resort_shorts",
      [slot === "dress" ? "top" : slot]: id.slice(5),
    });
  }
  let h = await createCharacter(params, {
    colors: body ? { top: "#424650", bottom: "#30343b" } : undefined,
    animations: "none",
    assetsUrl: "/assets/",
    detail: "medium",
  });
  addVolume(h, d.weight, d);
  const [yaw, x, y, z] = {
    Frame: [-0.29, -0.02, h.height * 0.139, h.height * 0.705],
    Portraits: [-0.18, -0.017, 0.134, 0.715],
    Cuts: [-0.29, -0.014, 0.125, 0.73],
    Parts: [
      -0.22,
      0,
      h.height *
        { top: 0.31, jacket: 0.35, bottom: 0.66, dress: 0.5 }[items[i].slot],
      h.height *
        { top: 1.24, jacket: 1.47, bottom: 1.72, dress: 2.28 }[items[i].slot],
    ],
    Clothes: [-0.22, 0, h.height * 0.49, h.height * 2.32],
    Shoes: [-0.75, 0, h.height - 0.151, 1.33],
    Nose: [-0.64, -0.084, 0.132, 0.298],
    Eyes: [0, 0.033, 0.108, 0.207],
    Mouth: [0, 0, 0.155, 0.264],
    Ears: [-1.45, -0.043, 0.111, 0.285],
    Brows: [0, 0.033, 0.093, 0.235],
    Jaw: [-0.33, -0.028, 0.187, 0.395],
    Cheeks: [-0.48, 0.005, 0.143, 0.415],
    Forehead: [-0.58, -0.054, 0.065, 0.425],
    Glutes: [-2, 0, h.height * 0.475, h.height * 0.98],
    Abdomen: [-1.29, -0.04, h.height * 0.435, h.height * 1.17],
    Body: [-0.23, 0, h.height * 0.43, h.height * 1.65],
  }[key];
  scene.add(h.scene);
  h.scene.rotation.y = yaw;
  cam.position.set(x, h.height - y, z);
  renderer.render(scene, cam);
  scene.remove(h.scene);
  h.scene.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.skeleton?.dispose();
      for (let m of [o.material].flat()) {
        for (let v of Object.values(m)) if (v?.isTexture) v.dispose();
        m.dispose();
      }
    }
  });
  return renderer.domElement.toDataURL("image/webp", 0.88).split(",")[1];
};
