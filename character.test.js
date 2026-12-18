import { test } from "node:test";
import assert from "node:assert/strict";
import catalog from "./public/assets/catalog.json" with { type: "json" };
import { faces } from "./faces.js";
import {
  ageYears,
  ageValue,
  describe,
  buildParams,
  tints,
} from "./character.js";
import { existsSync } from "node:fs";
const initial = {
  skin: "young_caucasian_female",
  height: 0.5,
  gender: 0,
  modifiers: {},
};
test("description matches example and keeps notes separate", () => {
  const { patch } = describe(
    "tall white male, 260 lbs, short blond hair parted to the side, 52 years old, Dutch heritage",
    initial,
  );
  assert.equal(patch.gender, 1);
  assert.equal(patch.skin, "middleage_caucasian_male");
  assert.equal(patch.heritage, "Dutch");
  assert.equal(patch.hair, "short03");
  assert.equal(patch.hairTint, tints.Blond);
  assert.equal(ageYears(patch.age), 52);
  assert(patch.height > 0.5 && patch.weight > 0.85);
  assert.equal(
    buildParams({ ...initial, ...patch }, catalog).heritage,
    undefined,
  );
});
test("partial descriptions keep unrelated fields", () => {
  assert.deepEqual(describe("short black hair", initial).patch, {
    hairTint: tints.Black,
    hair: "short02",
  });
  assert.deepEqual(describe("green eyes", initial).patch, { eyes: "green" });
  for (let y = 18; y <= 90; y++) assert.equal(ageYears(ageValue(y)), y);
});
test("extended weight preserves manual edits", () => {
  for (let weight of [-0.5, 0.45, 1.8]) {
    let result = buildParams({ ...initial, weight }, catalog);
    assert.equal(result.weight, Math.max(0, Math.min(1, weight)));
    assert.equal(Object.keys(result.modifiers).length > 0, weight !== 0.45);
    assert.deepEqual(initial.modifiers, {});
  }
});
test("gallery coverage", () => {
  const presets = faces(catalog);
  for (let gender of [0, 1])
    assert.equal(
      new Set(
        presets
          .filter((x) => x.params.gender === gender)
          .map((x) => JSON.stringify(x.params.modifiers)),
      ).size,
      10,
    );
  for (let { id } of [
    ...presets,
    ...catalog.hair,
    ...catalog.outfits,
    ...catalog.shoes,
    { id: "none" },
  ])
    assert(existsSync("public/thumbs/" + id + ".webp"), id);
});

import {
  choices,
  groups,
  recipes,
  featureField,
  applyFeature,
  selectedFeature,
} from "./features.js";
test("every starting option maps to valid editable sliders and has a thumbnail", () => {
  for (const key of Object.keys(recipes)) {
    const options = choices(key);
    const fields = groups[key].slice(1);
    assert.equal(
      new Set(options.map((o) => JSON.stringify(o.values))).size,
      options.length,
    );
    for (const { id, values } of options) {
      assert(existsSync("public/thumbs/" + id + ".webp"), id);
      const controls = values.map(([i]) => fields[i]?.[1]);
      assert.deepEqual(
        controls,
        fields
          .filter(([name]) =>
            key === "Eyes"
              ? [
                  "Outer corner",
                  "Inner corner",
                  "Lid opening",
                  "Lid fold",
                ].includes(name)
              : name !== "Mouth height",
          )
          .map((f) => f[1])
          .filter((x) => !["age", "height", "gender"].includes(x)),
        id,
      );
      for (const [index, value] of values) {
        const [, group, i, pair] = fields[index];
        if (group === "weight") assert(value >= -0.5 && value <= 1.8);
        else assert(value >= 0 && value <= 1, id);
        if (typeof group === "number") {
          assert(catalog.sliders[group].sliders[i].bipolar, id);
          if (pair) assert(catalog.sliders[pair].sliders[i].bipolar, id);
        }
      }
    }
  }
});

import { defaults, beards, options, sections } from "./shaping.js";
test("base layers and grooming use generator-supported settings", () => {
  const result = buildParams(
    {
      ...initial,
      ...defaults,
      outfit: "none",
      weight: 1.4,
      facialHair: "stubble",
    },
    catalog,
  );
  assert.equal(result.top, "bikini_top");
  assert.equal(result.bottom, "bikini_bottom");
  assert.equal(result.facialHair, "stubble");
  for (const key of Object.keys(defaults)) assert(!(key in result));
  for (const [key, label] of Object.entries(beards)) {
    assert.equal(describe(label, initial).patch.facialHair, key);
    assert(existsSync("public/thumbs/beard-" + key + ".webp"));
  }
});
test("shape and density presets cover all sliders", () => {
  for (const [key, items] of Object.entries(options)) {
    Object.values(items).forEach((values, i) => {
      assert.equal(values.length, sections[key].length);
      assert(values.every((v) => v >= 0 && v <= 100));
      if (key !== "Body hair")
        assert(existsSync("public/thumbs/pick-" + key + i + ".webp"));
    });
  }
});

import {
  looks,
  footwear,
  noClothing,
  equip,
  restoreOutfit,
} from "./wardrobe.js";
test("wardrobe looks preserve footwear and use individual garment IDs", () => {
  for (const [outfit, [top, bottom]] of Object.entries(looks)) {
    const p = buildParams(
      { ...initial, outfit, shoes: "sneakers", weight: 0.45 },
      catalog,
    );
    assert.equal(p.top, top);
    assert.equal(p.bottom, bottom);
    assert.equal(p.shoes, "sneakers");
    assert.equal(p.outfit, "none");
  }
  for (const id of [...Object.keys(looks), ...footwear])
    assert(existsSync("public/thumbs/" + id + ".webp"), id);
});
test("extreme sizes use valid native inputs while keeping original values", () => {
  const settings = {
    ...initial,
    weight: 0.5,
    breastSize: 3,
    modifiers: { "buttocks/buttocks-volume": 5 },
  };
  const native = buildParams(settings, catalog);
  assert.equal(native.breastSize, 1);
  assert.equal(native.modifiers["buttocks/buttocks-volume"], 1);
  assert.equal(settings.breastSize, 3);
  assert.equal(settings.modifiers["buttocks/buttocks-volume"], 5);
});

import { structures, mix } from "./heritage.js";
import { unpack, preset } from "./library.js";
import { pieces, cuts } from "./garments.js";
import { looks as makeup, recipe } from "./surface.js";
import { anatomy, deformation } from "./tissue.js";

test("structural profiles blend without pigment or frame changes", () => {
  const list = structures(catalog);
  assert.equal(list.length, 20);
  for (const item of list) {
    assert(existsSync("public/thumbs/" + item.id + ".webp"));
    assert(
      Object.keys(item.modifiers).every((k) =>
        catalog.sliders.some((g) => g.sliders.some((s) => s.id === k)),
      ),
    );
  }
  const mixed = mix(list[0], list[1], 0.5);
  for (const [k, v] of Object.entries(mixed))
    assert(
      Math.abs(v - (list[0].modifiers[k] + list[1].modifiers[k]) * 0.5) <
        0.0001,
    );
});
test("wardrobe state survives hide and solo without losing colors", () => {
  const d = {
    ...initial,
    outfit: "none",
    layers: {
      top: "tank_top",
      bottom: "resort_shorts",
      jacket: "overcoat",
      styles: { tank_top: { color: "#123456" } },
    },
    shoes: "sneakers",
  };
  for (const id of Object.values(pieces).flat())
    assert(existsSync("public/thumbs/part-" + id + ".webp"));
  for (const cut of cuts) assert(existsSync("public/thumbs/" + cut + ".webp"));
  d.layers.hidetop = true;
  assert.equal(buildParams(d, catalog).top, "bikini_top");
  d.layers.solo = "top";
  let result = buildParams(d, catalog);
  assert.equal(result.top, "tank_top");
  assert.equal(result.shoes, "none");
  assert.equal(result.jacket, "none");
  assert.equal(result.bottom, "bikini_bottom");
  assert.equal(result.garmentStyles.tank_top.color, "#123456");
  assert.equal(d.layers.bottom, "resort_shorts");
});
test("legacy and v2 editable characters, malformed data and makeup recipes", () => {
  const base = {
    modifiers: {},
    tissue: {},
    surface: {},
    layers: {},
    weight: 0.5,
  };
  assert.equal(
    unpack({ data: { weight: 0.77 }, title: "old" }, base).data.weight,
    0.77,
  );
  assert.equal(Object.keys(makeup).length, 21);
  for (const name of Object.keys(makeup)) {
    const data = { ...base, surface: { paint: recipe(name), tone: "#112244" } };
    assert.deepEqual(unpack(preset(data, name), base).data, data);
  }
  assert.throws(() =>
    unpack({ data: { surface: { tone: "oops" } }, title: "invalid" }, base),
  );
  assert.throws(() => unpack({ ...preset(base, "Future"), version: 3 }, base));
});
test("all regional displacements are finite, localized and nonzero", () => {
  for (const group of Object.values(anatomy))
    for (const [key, lobes] of Object.entries(group)) {
      const f = deformation({ [key]: 1 }),
        out = [0, 0, 0];
      const [x, y, z] = lobes[0] || (f.rigged ? [111, 784, 0] : [43, 610, 74]);
      f.apply(x / 1000, y / 1000, z / 1000, 1.7, out);
      assert(out.every(Number.isFinite) && Math.hypot(...out) > 0.0001, key);
    }
});

test("the default and explicit bikini use a single layer and preserve custom styles", () => {
  const styles = { bikini_top: { color: "#983e22", pattern: "solid" } };
  for (const layers of [
    {},
    { top: "bikini_top", bottom: "bikini_bottom", styles },
    {
      top: "tank_top",
      bottom: "cargo_shorts",
      hidetop: true,
      hidebottom: true,
    },
    { top: "singlet", bottom: "trousers", solo: "Shoes" },
  ]) {
    const p = buildParams(
      { ...initial, weight: 1.8, outfit: "none", layers },
      catalog,
    );
    assert.equal(p.top, "bikini_top");
    assert.equal(p.bottom, "bikini_bottom");
    assert.equal(p.underwear, false);
    assert.deepEqual(p.garmentStyles, layers.styles || {});
  }
});
import { thighFolds } from "./folds.js";

// Sample a profile after broad volume shaping, in fractions of standing height.
function profile(folds, x, y, z, depth, hip = 0.525, h = 1) {
  const out = [x * h, (hip + y) * h, depth * h];
  folds.apply(x, hip + y, z, hip, h, out);
  return [out[1] / h - hip, out[2] / h];
}

test("a full apron curls down over the thigh and fades with body size", () => {
  const front = (folds) => profile(folds, 0.052, -0.004, 0.095, 0.161);
  const heavy = thighFolds(defaults, 1.8, 0.5);
  const [rootY, rootZ] = front(heavy);
  const [lipY, lipZ] = profile(heavy, 0.052, 0.032, 0.105, 0.185);
  assert(lipY < rootY && lipZ > rootZ);
  assert(rootZ < front(thighFolds(defaults, 1.2, 0.5))[1]);
  assert.equal(front(thighFolds(defaults, 0.48, 0.5))[1], 0.161);
  const off = thighFolds({ ...defaults, apronFold: 0 }, 1.8, 0.5);
  assert.equal(front(off)[1], 0.161);
  const chest = profile(heavy, 0.052, 0.19, 0.1, 0.2);
  assert.equal(chest[1], 0.2);
  assert(Math.abs(chest[0] - 0.19) < 1e-8);
});

test("each gluteal crease follows the hips and stays separate from the apron", () => {
  const folds = thighFolds({ ...defaults, apronFold: 0 }, 1.8, 0.7);
  const rear = (x, y) => profile(folds, x, y, -0.06, -0.08)[1];
  const crease = rear(0.065, -0.076);
  assert(crease > -0.08 && rear(0.065, -0.037) < -0.08);
  assert.equal(rear(0, -0.076), -0.08);
  assert.equal(rear(0.15, -0.076), -0.08);
  const taller = profile(folds, 0.065, -0.076, -0.06, -0.08, 0.545, 1.94);
  assert(Math.abs(taller[1] - crease) < 1e-8);
  const off = thighFolds({ ...defaults, seatFold: 0 }, 1.8, 0.7);
  assert.equal(profile(off, 0.065, -0.076, -0.06, -0.08)[1], -0.08);
  assert(profile(off, 0.05, 0, 0.1, 0.16)[1] < 0.16);
});

import { bindBottom, copyFittedGarment } from "./bikini.js";
test("the waistband stretches with its skin anchors without changing the body", () => {
  const parts = [
    { material: 0, indices: [0, 1, 2, 1, 3, 2] },
    { material: 1, indices: [4, 5, 6] },
    { material: 2, indices: [7, 8, 9] },
    { material: 3, indices: [10, 11, 12] },
  ];
  const model = {
    meshes: [{ primitives: parts }],
    materials: [
      "Skin",
      "Bikini bottom",
      "Bikini waist ties",
      "Bikini strings",
    ].map((name) => ({
      name,
    })),
  };
  const points = [
    [-0.1, 0.46, 0.1],
    [0.1, 0.46, 0.1],
    [-0.1, 0.58, 0.1],
    [0.1, 0.58, 0.1],
    [-0.02, 0.56, 0.102],
    [0.02, 0.56, 0.102],
    [0, 0.45, 0.102],
    [0.02, 0.56, 0.103],
    [0.02, 0.56, -0.05],
    [0.02, 0.72, 0.11],
    // The top trim can be at the same position as a waist tie.
    [0.02, 0.56, 0.103],
    [0, 0.56, 0.103],
    [0.02, 0.57, 0.103],
  ];
  const pos = new Float32Array(points.flat());
  const normals = new Float32Array(points.flatMap(() => [0, 0, 1]));
  const bind = (strength) =>
    bindBottom(model, (p) => p.indices, pos, 1, 0.52, strength);
  assert.equal(bind(0), undefined);
  const fit = bind(1);
  // Stretch the skin sideways and forward after choosing the anchors.
  for (let i = 0; i < 12; i += 3) {
    pos[i] *= 1.5;
    pos[i + 2] += 0.065;
  }
  const before = pos.slice();
  fit(pos, normals);
  assert.deepEqual(pos.slice(0, 12), before.slice(0, 12));
  assert.deepEqual(pos.slice(18, 21), before.slice(18, 21));
  assert.deepEqual(pos.slice(24, 30), before.slice(24, 30));
  assert.deepEqual(pos.slice(30), before.slice(30), "top trim stays in place");
  assert(Math.abs(pos[15] - 0.03) < 1e-6);
  assert(pos[16] < 0.52 && pos[16] > 0.46);
  assert(Math.abs(pos[17] - 0.167) < 1e-6);
  assert.equal(pos[22], pos[16]);
  assert(pos[23] > pos[17]);
});

test("high projection leaves the upper thigh below the apron crease", () => {
  const folds = thighFolds(
    { ...defaults, pelvis: 1, bellyDepth: 1, apronFold: 1, hang: 1 },
    1.8,
    0.5,
  );
  const thigh = profile(folds, 0.052, -0.093, 0.108, 0.145);
  const lip = profile(folds, 0.052, 0.035, 0.106, 0.207);
  assert(Math.abs(thigh[0] + 0.093) < 0.002);
  assert(lip[0] < 0);
  assert.equal(folds.apronFit, 1);
  assert.equal(thighFolds(defaults, 0.45, 0.5).apronFit, 0);
});

test("the studio uses the fitted GLB panel with local triangle indices", () => {
  const model = {
    materials: [{ name: "Bikini bottom" }],
    meshes: [{ primitives: [{ material: 0, indices: 0 }] }],
    accessors: [{ count: 3 }],
  };
  const position = { array: new Float32Array(9) };
  const normal = { array: new Float32Array(9) };
  const mesh = {
    material: model.materials[0],
    geometry: {
      index: { count: 3, array: [1, 2, 0] },
      attributes: { position, normal },
    },
  };
  const pos = [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const norm = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
  assert(copyFittedGarment(mesh, model, () => [1, 2, 3], pos, norm));
  assert.deepEqual([...position.array], [7, 8, 9, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...normal.array], [0, 0, 1, 1, 0, 0, 0, 1, 0]);
});

import {
  ensembles,
  heelStyle,
  heels,
  pieces as lingerie,
  selection,
  wear,
} from "./intimates.js";

test("every collection card and individual piece has a rendered preview", () => {
  const cards = [
    ...Object.keys(lingerie),
    ...Object.keys(ensembles),
    ...heels.map((_, i) => "pump" + i),
  ];
  assert.equal(new Set(cards).size, cards.length);
  for (const id of cards)
    assert(existsSync("public/thumbs/int-" + id + ".webp"), id);
  for (const [, ...ids] of Object.values(ensembles)) {
    const d = { layers: {}, outfit: "street" };
    wear(d, ids, true);
    assert.equal(d.outfit, "none");
    assert.equal(Object.keys(d.layers.lingerie).length, ids.length);
    for (const id of ids) assert.equal(selection(d, lingerie[id].slot).id, id);
  }
});
test("hosiery switches cleanly, finishes persist and lift leaves the character editable", () => {
  const d = {
    ...initial,
    weight: 0.48,
    breastFirmness: 0.28,
    outfit: "none",
    layers: {},
    shoeStyle: {},
  };
  wear(d, ensembles.noir.slice(1), true);
  d.layers.finishes = {
    stay: { color: "#224466", fabric: "Chiffon", opacity: 0.35 },
    bloom: { support: 1, trim: "#123456" },
  };
  const p = buildParams(d, catalog);
  assert.equal(p.breastFirmness, 1);
  assert.equal(d.breastFirmness, 0.28);
  assert.equal(p.garmentStyles.bikini_top.color2, "#123456");
  assert(!p.underwear);
  wear(d, ["sleeve"]);
  assert.equal(selection(d, "hose"), undefined);
  wear(d, ["stay"]);
  assert.equal(selection(d, "body"), undefined);
  assert.equal(selection(d, "hose").opacity, 0.35);
  d.layers.solo = "belt";
  assert.equal(selection(d, "hose"), undefined);
  assert.equal(buildParams(d, catalog).breastFirmness, 0.28);
  const saved = preset(d, "Test");
  assert.deepEqual(unpack(saved, d).data, d);
  d.layers.finishes.stay.opacity = 2;
  assert.throws(() => unpack(saved, d));
});
test("heel settings round-trip with the model and hide with the shoes", () => {
  const d = {
    ...initial,
    weight: 0.51,
    shoes: "heels",
    outfit: "none",
    layers: {},
    shoeStyle: {
      heels: { type: 2, height: 7, pattern: "patent", color: "#385012" },
    },
  };
  assert.deepEqual(buildParams(d, catalog).garmentStyles.heels, {
    color: "#385012",
    pattern: "patent",
    number: 39,
  });
  d.layers.hideShoes = true;
  const p = buildParams(d, catalog);
  assert.equal(p.shoes, "none");
  assert.equal(p.garmentStyles.heels, undefined);
  assert.equal(p.shoeStyle, undefined);
  assert.equal(unpack(preset(d, "Test"), d).data.shoeStyle.heels.height, 7);
  d.shoeStyle.heels.type = -1;
  assert.throws(() => unpack(preset(d, "Test"), d));
});

test("No clothing clears garment effects, saves and restores without losing edits", () => {
  const d = {
    ...initial,
    weight: 0.48,
    breastFirmness: 0.35,
    shoes: "heels",
    shoeStyle: { heels: { type: 1, height: 9 } },
    outfit: "none",
    layers: {},
    accessories: ["sport_socks"],
    earrings: "studs",
    earringMetal: "gold",
  };
  wear(d, ["lift", "stay"], true);
  const prior = structuredClone(d);
  assert(buildParams(d, catalog).breastFirmness > 0.35);
  assert.equal(heelStyle(d).height, 9);
  equip(d, "outfit", noClothing);
  assert(!selection(d, "bra"));
  assert(!heelStyle(d));
  assert.equal(buildParams(d, catalog).breastFirmness, 0.35);
  assert.deepEqual(unpack(preset(d, "Test"), prior).data, d);
  d.weight = 1.4;
  restoreOutfit(d, prior);
  assert.deepEqual(d, { ...prior, weight: 1.4 });
  equip(d, "outfit", noClothing);
  wear(d, ["stay"]);
  assert.equal(d.outfit, "none");
  assert.equal(selection(d, "hose").id, "stay");
});

import { Float32BufferAttribute } from "three";
import { chestFrames, styles, defaults as pigmentDefaults } from "./areola.js";

test("areola controls round-trip, reject malformed edits and leave older characters alone", () => {
  const base = { ...initial, surface: {} };
  assert.deepEqual(unpack(preset(initial, "Old"), base).data, base);
  for (const style of Object.values(styles)) {
    const areola = {
      ...pigmentDefaults,
      ...style,
      color: "#884455",
      horizontal: 0.32,
      vertical: 0.75,
      balance: 0.14,
      angle: 0.86,
    };
    const saved = preset({ ...base, surface: { areola } }, "Pigment");
    assert.deepEqual(unpack(saved, base).data.surface.areola, areola);
  }
  for (const areola of [
    null,
    [],
    { size: 1.1 },
    { shape: -1 },
    { color: "rose" },
    { strength: NaN },
    { vertical: -0.1 },
    { horizontal: 1.1 },
    { unknown: 0.1 },
  ]) {
    assert.throws(
      () => unpack(preset({ ...base, surface: { areola } }, "Bad"), base),
      /Invalid areola/,
    );
  }
});

test("areola frames compensate for local stretching and shear on each side", () => {
  const coords = [],
    points = [];
  for (const x of [666.45, 892.2]) {
    for (let i = 0; i < 16; i++) {
      const u = 18 * Math.cos((i * Math.PI) / 8),
        v = 18 * Math.sin((i * Math.PI) / 8);
      coords.push((x + u) / 2048, (619 + v) / 2048);
      points.push(
        x < 700 ? (2 * u + 0.5 * v) / 1000 : u / 1000,
        1.2 - v / 1000,
        0.1,
      );
    }
  }
  const [left, right] = chestFrames({
    position: new Float32BufferAttribute(points, 3),
    uv: new Float32BufferAttribute(coords, 2),
  });
  assert.equal(left.side, -right.side);
  assert(Math.abs(left.scaleX * 2 - left.scaleY) < 0.001);
  assert(Math.abs(left.shear * 2 + 0.5 * left.scaleY) < 0.001);
  assert(Math.abs(right.scaleX - 1) < 0.001);
  assert(Math.abs(right.scaleY - 1) < 0.001);
  assert(Math.abs(right.shear) < 0.001);
});

import { bindNipples } from "./nipple-position.js";

test("linked nipple placement mirrors the mesh, preserves relief and resets exactly", () => {
  const points = [],
    normals = [],
    coords = [],
    tips = [];
  for (const [x, side] of [
    [666.45, -1],
    [892.2, 1],
  ]) {
    for (let u = -90; u <= 90; u += 10)
      for (let v = -90; v <= 90; v += 10) {
        if (!u && !v) tips.push(points.length / 3);
        coords.push((x + u) / 2048, (619 + v) / 2048);
        points.push(
          side * 0.1 + u / 1000,
          1.2 - v / 1000,
          !u && !v ? 0.106 : 0.1,
        );
        normals.push(0, 0, 1);
      }
  }
  const attrs = {
    position: new Float32BufferAttribute(points, 3),
    normal: new Float32BufferAttribute(normals, 3),
    uv: new Float32BufferAttribute(coords, 2),
  };
  const { position, normal, uv } = attrs;
  const original = position.array.slice(),
    originalNormals = normal.array.slice(),
    atlas = uv.array.slice();
  const placement = bindNipples(attrs, chestFrames(attrs));
  for (const direction of [1, 0, 1, 0]) {
    placement.update({ horizontal: direction, vertical: direction });
    for (const i of tips) {
      assert.equal(Math.abs(position.getX(i)) > 0.1, Boolean(direction));
      assert.equal(position.getY(i) > 1.2, Boolean(direction));
      assert.equal(position.getZ(i), original[3 * i + 2]);
    }
    assert(Math.abs(position.getX(tips[0]) + position.getX(tips[1])) < 1e-6);
    assert(Math.abs(position.getY(tips[0]) - position.getY(tips[1])) < 1e-6);
    assert.deepEqual(position.array.slice(0, 3), original.slice(0, 3));
    assert.equal(uv.getY(tips[0]) < atlas[tips[0] * 2 + 1], Boolean(direction));
    assert.equal(uv.getX(tips[0]) < atlas[tips[0] * 2], Boolean(direction));
    assert.equal(uv.getX(tips[1]) > atlas[tips[1] * 2], Boolean(direction));
  }
  placement.update();
  assert.deepEqual(uv.array, atlas);
  assert.deepEqual(position.array, original);
  assert.deepEqual(normal.array, originalNormals);
});

import { Bone, Group, Vector3 } from "three";
import { salon, classicFive, salonGroups } from "./salon.js";
import { strandMesh } from "./hair-fibers.js";
import { featherGeometry } from "./feathered.js";
import { pixie } from "./pixie.js";
import { stanceRig } from "./stance.js";
import { gradePanel, garmentMaterial } from "./grading.js";
import { briefCut, fittedBrief, removeExportPanels } from "./fit.js";
import { textiles } from "./intimates.js";

test("Classic 5 keeps its saved ID and sits next to its spiky variant", () => {
  assert.equal(classicFive, "culturalibre_hair_05");
  assert(catalog.hair.some((h) => h.id === classicFive));
  const ids = Object.values(salonGroups).flatMap((group) => Object.keys(group));
  assert.deepEqual(ids.slice(0, 2), [classicFive, "salonSpike"]);
  assert.equal(new Set(ids).size, ids.length);
});

test("Spike height lifts the crown, keeping strand geometry and export attributes valid", () => {
  function crown(spikes) {
    const { lock, finish } = strandMesh({
      x: 0,
      z: 0,
      top: 1,
      w: 1,
      h: 1,
      d: 1,
    });
    let seed = 191;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    pixie({ lock, rand, lift: 0.16, reach: 1, spikes }, true);
    const mesh = finish();
    for (const attr of ["position", "normal", "uv", "color"]) {
      assert.equal(mesh.attributes[attr].count, mesh.attributes.position.count);
      assert(mesh.attributes[attr].array.every(Number.isFinite));
    }
    assert(mesh.index.array.every((i) => i < mesh.attributes.position.count));
    mesh.computeBoundingBox();
    return mesh.boundingBox.max.y;
  }
  assert(crown(1) > crown(0) + 0.05);
});

test("Feathered Pixie keeps its silhouette when recolored and supports independent styling", () => {
  const hero = {
    hair: classicFive,
    hairTint: "#644524",
    hairDesign: { bangs: 0 },
  };
  equip(hero, "hair", "salonFeathered");
  assert(hasFringe(hero.hair));
  assert.equal(hero.hairTint, "#ffffff");
  assert.deepEqual(hero.hairDesign, {});
  const head = { x: 0, z: 0, top: 1, h: 1, w: 1, d: 1 };
  const base = featherGeometry(head).attributes;
  const design = { rootColor: "#6a5734", highlightColor: "#f7e4c2" };
  const tint = featherGeometry(head, design).attributes;
  assert(
    base.position.array.every((value, i) => value === tint.position.array[i]),
  );
  assert(base.color.array.some((value, i) => value !== tint.color.array[i]));
  const cropped = featherGeometry(head, {}, undefined, false);
  assert(cropped.attributes.position.count < base.position.count);
  const swept = featherGeometry(head, { feathering: 1 });
  assert(
    swept.attributes.position.array.some(
      (v, i) => v !== base.position.array[i],
    ),
  );
  for (const v of [0, 1]) {
    const mesh = featherGeometry(head, {
      density: v,
      spikes: v,
      volume: v,
      texture: v,
      crown: v,
      length: v,
      fringeLength: v,
      feathering: v,
    });
    const count = mesh.attributes.position.count;
    assert(v ? count > base.position.count : count < base.position.count);
    for (const attr of Object.values(mesh.attributes)) {
      assert.equal(attr.count, count);
      assert(attr.array.every(Number.isFinite));
    }
    assert(mesh.index.array.every((i) => i < count));
  }
});
test("Salon and fitting fields round-trip without reaching Ara", () => {
  const base = {
    ...initial,
    stance: 0,
    gusset: 0.5,
    hairDesign: {},
    hair: "none",
    weight: 0.5,
  };
  for (const hair of Object.keys(salon)) {
    assert(existsSync("public/thumbs/" + hair + ".webp"), hair);
    const edited = {
      ...base,
      hair,
      stance: 0.83,
      gusset: 0.66,
      hairDesign: {
        length: 0.6,
        volume: 0.1,
        highlights: 0.9,
        roots: 0.35,
        texture: 0.7,
        spikes: 0.8,
        ...(hair === "salonFeathered"
          ? {
              rootColor: "#634527",
              highlightColor: "#ffdbaa",
              density: 0.76,
              feathering: 0.83,
            }
          : {}),
      },
    };
    assert.deepEqual(unpack(preset(edited, "Studio"), base).data, edited);
    const model = buildParams(edited, catalog);
    assert.equal(model.hair, "none");
    for (const key of ["hairDesign", "stance", "gusset"])
      assert(!(key in model));
  }
  for (const patch of [
    { hairDesign: { length: 1.1 } },
    { hairDesign: { rootColor: "brown" } },
    { hairDesign: { highlightColor: 0.5 } },
    { stance: -1 },
    { gusset: 1.1 },
  ])
    assert.throws(() => unpack(preset({ ...base, ...patch }, "Invalid"), base));
});
test("inspection widens the stance symmetrically, keeps feet level and restores rest without drift", () => {
  const scene = new Group(),
    feet = [];
  for (const [side, x] of [
    ["Left", 0.08],
    ["Right", -0.08],
  ]) {
    const hip = new Bone(),
      foot = new Bone();
    hip.name = side + "UpLeg";
    foot.name = side + "Foot";
    hip.position.set(x, 0.91, 0);
    foot.position.set(0, -0.91, 0);
    hip.add(foot);
    scene.add(hip);
    feet.push(foot);
  }
  const pose = stanceRig({ scene });
  for (const amount of [0.55, 1, 0.13, 1, 0]) {
    pose(amount);
    const [left, right] = feet.map((f) => f.getWorldPosition(new Vector3()));
    assert(Math.abs(left.x + right.x) < 1e-6);
    assert(Math.abs(left.y) + Math.abs(right.y) < 1e-6);
    assert(amount ? left.x > 0.08 : left.x === 0.08);
    assert(Math.abs(feet[0].getWorldDirection(new Vector3()).z - 1) < 1e-6);
  }
  assert.equal(scene.position.y, 0);
});
test("closed brief cuts have a continuous center and supported finishes", () => {
  for (const piece of Object.values(lingerie)) {
    if (piece.suit) assert.equal(piece.fabric, "Patent");
    else assert(textiles.includes(piece.fabric), piece.id);
    assert.match(piece.color, /^#[0-9a-f]{6}$/i);
    assert(piece.opacity > 0 && piece.opacity <= 1);
    if (piece.slot !== "brief" || piece.openGusset) continue;
    for (const front of [true, false])
      for (const width of [0, 0.5, 1])
        for (let i = 0; i < 50; i++)
          assert(
            briefCut(piece, 0, -0.075 + i * 0.001, front, width, 0.077),
            piece.id,
          );
  }
  const thong = lingerie.thong;
  assert.equal(briefCut(thong, 0.022, -0.07, true, 0, 0.077), 0);
  assert(briefCut(thong, 0.022, -0.07, true, 1, 0.077));
  const params = { bottom: "bikini_bottom" };
  assert(!fittedBrief({ weight: 0.5 }, params));
  assert(fittedBrief({ weight: 1.8 }, params));
  assert(fittedBrief({ weight: 0.5, gusset: 0.3 }, params));
  assert(!fittedBrief({ weight: 1.8 }, { bottom: "trousers" }));
  const gltf = {
    materials: ["Bikini bottom", "Skin", "Bikini waist ties", "Hair"].map(
      (name) => ({ name }),
    ),
    meshes: [{ primitives: [0, 1, 2, 3].map((material) => ({ material })) }],
  };
  removeExportPanels(gltf);
  assert.deepEqual(
    gltf.materials.map((m) => m.name),
    ["Skin", "Hair"],
  );
  assert.deepEqual(
    gltf.meshes[0].primitives.map((p) => p.material),
    [0, 1],
  );
});
test("grading adds ease once and scales repeats with panel width", () => {
  assert(garmentMaterial("Pencil skirt"));
  assert(!garmentMaterial("Bikini top"));
  const rest = [0, 0.5, 0.06, 0.08, 0.5, 0.06, 0, 0.6, 0.06];
  const points = rest.slice();
  points[3] = 0.12;
  const uv = [0, 0, 1, 0, 0, 1];
  const done = new Uint8Array(3);
  const panel = () => gradePanel([0, 1, 2], rest, points, uv, 1, 1, done);
  panel();
  assert(points[3] > 0.12);
  assert(uv[2] > 1.49 && uv[2] < 1.65);
  assert.equal(uv[5], 1);
  const snapshot = [...points, ...uv];
  panel();
  assert.deepEqual([...points, ...uv], snapshot);
});

import { subdivide, blendWeights, lateral, refinePelvis } from "./contour.js";
import { cutPanel, cutDistances } from "./tailoring.js";

test("adaptive refinement preserves winding and area for every combination of split edges", () => {
  const points = [
    [0, 0],
    [2, 0],
    [0, 2],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  for (let mask = 0; mask < 8; mask++) {
    const tris = subdivide([0, 1, 2], (a) => (mask & (1 << a) ? a + 3 : -1));
    let area = 0;
    for (let k = 0; k < tris.length; k += 3) {
      const [[x, y], [u, v], [r, s]] = tris
        .slice(k, k + 3)
        .map((i) => points[i]);
      const a = (u - x) * (s - y) - (v - y) * (r - x);
      assert(a > 0);
      area += a;
    }
    assert.equal(area, 4);
    for (let i = 0; i < 3; i++)
      assert.equal(tris.includes(i + 3), Boolean(mask & (1 << i)));
  }
});
test("new skin and binding points share normalized joint weights in either edge direction", () => {
  const left = [
      [0, 0.6],
      [1, 0.3],
      [2, 0.1],
    ],
    right = [
      [0, 0.6],
      [3, 0.3],
      [4, 0.1],
    ];
  const mid = blendWeights(left, right, 0.5);
  assert.equal(mid.length, 4);
  assert.deepEqual(mid, blendWeights(right, left, 0.5));
  assert(Math.abs(mid.reduce((s, [, w]) => s + w, 0) - 1) < 1e-6);
});
test("the thigh coordinate distinguishes touching legs, without asymmetric displacement", () => {
  assert.equal(lateral(0, -0.06, 0), 0);
  assert(lateral(0, -0.06, 0.75) > 0.025);
  assert.equal(lateral(0, -0.06, -0.75), -lateral(0, -0.06, 0.75));
});
test("the minimal panel stays continuous across its center and widens only with the gusset", () => {
  for (const cut of [lingerie.minimal, lingerie.thong, lingerie.string]) {
    for (const width of [0, 0.5, 1]) {
      for (let z = -0.04; z < 0.08; z += 0.005) {
        assert(cutDistances(0, -0.06, z, 0.08, width, cut).every((d) => d > 0));
      }
    }
    const narrow = cutDistances(0.015, -0.061, 0.02, 0.08, 0, cut);
    const wide = cutDistances(0.015, -0.061, 0.02, 0.08, 1, cut);
    assert.equal(narrow[0], wide[0]);
    assert(narrow[1] < 0 && wide[1] > 0);
  }
});

test("apron contact follows the curved return and fades out with the fold", () => {
  const heavy = thighFolds(defaults, 1.8, 0.5);
  const sharp = thighFolds(
    { ...defaults, tissue: { "Fold definition": 1 } },
    1.8,
    0.5,
  );
  const root = (f) => f.contact(0, -0.031, 0.09);
  assert(root(heavy) > 0 && root(sharp) > root(heavy));
  assert(heavy.contact(0.126, 0, 0.09) > heavy.contact(0.126, -0.031, 0.09));
  assert.equal(heavy.contact(0, -0.031, -0.08), 0);
  assert.equal(heavy.contact(0.17, 0, 0.09), 0);
  assert.equal(root(thighFolds({ ...defaults, apronFold: 0 }, 1.8, 0.5)), 0);
  assert.equal(root(thighFolds(defaults, 0.48, 0.5)), 0);
  const base = profile(heavy, 0.05, -0.026, 0.095, 0.175);
  const tall = profile(heavy, 0.05, -0.026, 0.095, 0.175, 0.55, 2.1);
  assert(base.every((v, i) => Math.abs(tall[i] - v) < 1e-8));
});

import { shadeContact } from "./contact.js";
test("self-shadow follows opposing patches across cells and clears as the leg moves", () => {
  const thigh = { p: new Vector3(-0.003, 0, 0), patch: -1 };
  const lip = { p: new Vector3(0.003, 0, 0), patch: 1 };
  const other = { p: new Vector3(0.008, 0, 0), patch: 1 };
  const points = [thigh, lip, other];
  shadeContact(points, 0.05, 0.7);
  assert(thigh.shade > lip.shade && lip.shade > 0);
  assert(lip.shade > other.shade);
  thigh.p.y = -0.15;
  shadeContact(points, 0.05, 0.7);
  assert(points.every((q) => q.shade === 0));
});

import { studioLights } from "./lighting.js";
import { Mesh, Scene } from "three";
test("light maps update for hair and stance, stay cached on repeat, and skip matte mode", () => {
  const renderer = { shadowMap: {} };
  const lights = studioLights(new Scene(), renderer);
  const hero = { height: 1.7, atlas: {}, scene: new Scene() };
  const body = new Mesh();
  hero.scene.add(body);
  lights(hero, 0);
  assert(body.castShadow && body.receiveShadow);
  renderer.shadowMap.needsUpdate = false;
  lights(hero, 0);
  assert.equal(renderer.shadowMap.needsUpdate, false);
  lights(hero, 0.7);
  assert(renderer.shadowMap.needsUpdate);
  renderer.shadowMap.needsUpdate = false;
  hero.salon = new Mesh();
  hero.scene.add(hero.salon);
  lights(hero, 0.7);
  assert(renderer.shadowMap.needsUpdate && hero.salon.castShadow);
  lights({ ...hero, atlas: { chest: {} } }, 0.7);
  assert.equal(renderer.shadowMap.enabled, false);
});

import {
  basePieces,
  basicBrief,
  basicFit,
  fittingSettings,
  setTopless,
} from "./basics.js";
import { removeGarment } from "./matte.js";

test("the micro set has independent finishes and a narrower cut than the minimal brief", () => {
  const data = {
    ...initial,
    weight: 0.5,
    outfit: "none",
    layers: {},
    basics: { top: { color: "#997742" }, bottom: { opacity: 0.52 } },
  };
  const params = buildParams(data, catalog);
  const fit = basicFit(data, params);
  assert.equal(fit.upper.color, "#997742");
  assert(fit.matte);
  assert(!("basics" in params));
  const bottom = fittedBrief(data, params);
  assert.equal(bottom.opacity, 0.52);
  assert.notEqual(bottom.color, fit.upper.color);
  const lower = (piece, width) =>
    cutDistances(0.016, -0.061, 0.02, 0.08, width, piece)[1];
  assert(lower(bottom, 0.5) < lower(lingerie.minimal, 0.5));
  assert(lower(bottom, 0) < 0 && lower(bottom, 1) > 0);
  for (const z of [-0.04, 0, 0.04, 0.08])
    assert(cutDistances(0, -0.06, z, 0.08, 0, bottom).every((d) => d > 0));
  assert.deepEqual(
    basePieces({
      ...data,
      layers: { top: "bikini_top", bottom: "bikini_bottom" },
    }),
    {},
  );
});
import { nightiePanel } from "./nightie.js";
test("Blush nightie removes support and default underwear without changing the character", () => {
  const base = {
    ...initial,
    weight: 1.58,
    breastFirmness: 0.21,
    outfit: "none",
    layers: {},
    shoes: "heels",
  };
  const data = structuredClone(base);
  wear(data, ["lift", "thong", "doublebelt", "stay"]);
  assert(buildParams(data, catalog).breastFirmness > base.breastFirmness);
  wear(data, ["blushNightie"]);
  assert.deepEqual(data.layers.lingerie, {
    slip: "blushNightie",
    hose: "stay",
  });
  const params = buildParams(data, catalog);
  assert.equal(params.breastFirmness, base.breastFirmness);
  assert.equal(params.shoes, "heels");
  assert(!params.underwear);
  assert.deepEqual(basePieces(data), {});
  const fit = basicFit(data, params);
  assert(fit.removeTop && fit.removeBottom && !fit.matte);
  assert.equal(fittedBrief(data, params), undefined);
  assert.equal(selection(data, "slip").fabric, "Chiffon");
  data.layers.finishes = {
    blushNightie: { color: "#ffccdd", opacity: 0, trim: "#ffeeff" },
  };
  assert.deepEqual(unpack(preset(data, "Blush"), base).data, data);
  wear(data, ["lift", "string"]);
  const layered = buildParams(data, catalog);
  assert(layered.breastFirmness > base.breastFirmness);
  assert(!basicFit(data, layered).removeTop);
  assert.equal(fittedBrief(data, layered).id, "string");
  data.layers.solo = "slip";
  const solo = buildParams(data, catalog);
  assert.equal(solo.breastFirmness, base.breastFirmness);
  assert.equal(fittedBrief(data, solo), undefined);
  delete data.layers.solo;
  wear(data, ["mist"]);
  assert.equal(selection(data, "bra").id, "lift");
  assert.equal(fittedBrief(data, buildParams(data, catalog)).id, "string");
});
test("nightie shoulder straps cross the shoulder weights and leave the arms free", () => {
  for (const z of [-0.06, 0.06]) {
    assert(nightiePanel(0.072, 0.285, z, true).bind);
    assert(!nightiePanel(0.152, 0.24, z, true));
    assert.equal(nightiePanel(0.04, -0.03, z, false).lining, 1);
    assert(!nightiePanel(0.04, -0.14, z, false));
  }
  assert.equal(nightiePanel(0.064, 0.19, 0.11, false).lining, 1);
});
test("a topless fitting restores upper layers and leaves the trousers, footwear and accessories alone", () => {
  const data = {
    ...initial,
    outfit: "street",
    layers: { jacket: "techwear_jacket" },
    shoes: "heels",
    accessories: ["sport_socks"],
  };
  const before = structuredClone(data);
  setTopless(data, true);
  const current = fittingSettings(data);
  const params = buildParams(current, catalog);
  assert.equal(params.bottom, "baggy_jeans");
  assert.equal(params.jacket, "none");
  assert.equal(params.top, "bikini_top");
  assert.equal(params.shoes, "heels");
  const fit = basicFit(current, params);
  assert(fit.matte && !fit.upper);
  for (const id of ["Bikini top", "Bikini strings"])
    assert(removeGarment(id, fit));
  for (const id of [
    "Skin",
    "Bikini bottom",
    "Bikini waist ties",
    "Fitted brief",
  ])
    assert(!removeGarment(id, fit));
  setTopless(data, false);
  assert.deepEqual(data, before);
});
test("a fitted set restores its support after inspection, and new bras exit inspection", () => {
  const d = { ...initial, outfit: "none", layers: {}, breastFirmness: 0.22 };
  wear(d, ["lift", "string"]);
  const before = structuredClone(d);
  setTopless(d, true);
  const view = fittingSettings(d);
  assert.equal(buildParams(view, catalog).breastFirmness, 0.22);
  assert.equal(selection(view, "brief").id, "string");
  assert(!selection(view, "bra"));
  setTopless(d, false);
  assert.deepEqual(d, before);
  assert(buildParams(d, catalog).breastFirmness > 0.22);
  setTopless(d, true);
  wear(d, ["bloom"]);
  assert(!d.layers.topless);
});
test("save files validate both independent micro pieces and the fitting toggle", () => {
  const base = { ...initial, layers: {}, basics: {} };
  const custom = {
    ...base,
    layers: { topless: true },
    basics: {
      top: { trim: "#aabbcc", coverage: 0.1 },
      bottom: { opacity: 0, rise: 1, fabric: "Lace" },
    },
  };
  assert.deepEqual(unpack(preset(custom, "Fitting"), base).data, custom);
  for (const patch of [
    { layers: { topless: 1 } },
    ...[
      { rise: 2 },
      { color: "red" },
      { coverage: -1 },
      { fabric: "Fake" },
      { opacity: 1.1 },
    ].map((bottom) => ({ basics: { bottom } })),
  ])
    assert.throws(() => unpack(preset({ ...base, ...patch }, "Invalid"), base));
});

import { cupRise, cupRow } from "./cup-fit.js";
test("cup lift tracks bust drop independent of torso height", () => {
  assert.equal(cupRise(1, 0, 0.65), 0);
  assert.equal(cupRise(1, 0, 0.45), 1);
  assert.equal(cupRise(1, 1, 0.45), 0);
  const partial = cupRise(1, 0, 0.56);
  assert(Math.abs(partial - 0.5) < 1e-10);
  assert(Math.abs(partial - cupRise(8, 3, 5.8)) < 1e-10);
});

test("curved cup lifts the bridge, preserves strap anchors and never folds over", () => {
  const middle = cupRow(0, 0.5, 1);
  const side = cupRow(0, 1, 1);
  assert(middle > 0 && middle < side && side < cupRow(0, 0, 1));
  for (let col = 0; col < 22; col++) {
    const across = col / 21;
    for (const rise of [0, 0.5, 1]) {
      let previous = -1;
      for (let i = 0; i < 24; i++) {
        const row = (i / 23) * 0.95;
        const fitted = cupRow(row, across, rise);
        assert(fitted > previous);
        if (!rise || i === 23) assert.equal(fitted, row);
        previous = fitted;
      }
    }
  }
});

import { collectionStore } from "./gallery.js";
import { anchorShoes } from "./stance.js";
import { BufferGeometry, Uint16BufferAttribute } from "three";

test("gallery upgrades old saves, tracks renames by ID and keeps separate copies", () => {
  let data = JSON.stringify([{ title: "Rae", data: { stance: 0 }, saved: 1 }]);
  const gallery = collectionStore({
    getItem: () => data,
    setItem: (_, value) => {
      data = value;
    },
  });
  const [legacy] = gallery.list();
  assert(legacy.id);
  assert.equal(gallery.list()[0].id, legacy.id);
  const file = { title: "Ray", data: { stance: 1 } };
  const saved = gallery.save(file, legacy.id);
  assert.equal(gallery.list().length, 1);
  assert.deepEqual(gallery.save(file, legacy.id), saved);
  const second = gallery.save(file);
  assert.notEqual(second.id, saved.id);
  assert.equal(gallery.list().length, 2);
  gallery.remove(second.id);
  assert.deepEqual(gallery.list(), [saved]);
});
test("gallery refuses invalid or unwritable storage without overwriting earlier saves", () => {
  let data = "not JSON";
  let writes = 0;
  const gallery = collectionStore({
    getItem: () => data,
    setItem: () => {
      writes++;
      throw Error("quota");
    },
  });
  const file = { title: "Ray", data: { stance: 1 } };
  assert.throws(() => gallery.save(file), SyntaxError);
  assert.equal(writes, 0);
  data = "[]";
  assert.throws(() => gallery.save(file), /quota/);
  assert.equal(data, "[]");
});
test("heel and sole vertices follow their own foot without changing the exported weights or boot shaft", () => {
  const original = new Uint16BufferAttribute([1, 0, 0, 0, 3, 2, 0, 0], 4);
  const bones = ["LeftLeg", "LeftFoot", "RightLeg", "RightFoot"].map(
    (name) => ({ name }),
  );
  const parts = ["Heels", "Heel soles", "Boot shafts", "Skin"].map((name) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("skinIndex", original);
    geometry.setAttribute(
      "skinWeight",
      new Float32BufferAttribute([0.69, 0.31, 0, 0, 0.69, 0.31, 0, 0], 4),
    );
    geometry.setIndex([0, 1]);
    return {
      geometry,
      skeleton: { bones },
      isSkinnedMesh: true,
      material: { name },
    };
  });
  anchorShoes({ traverse: (fn) => parts.forEach(fn) });
  for (const { geometry } of parts.slice(0, 2)) {
    assert.deepEqual(
      [...geometry.attributes.skinIndex.array],
      [1, 1, 0, 0, 3, 3, 0, 0],
    );
  }
  assert.deepEqual([...original.array], [1, 0, 0, 0, 3, 2, 0, 0]);
  for (const { geometry } of parts.slice(2))
    assert.equal(geometry.attributes.skinIndex, original);
});

import { monsVertex, monsPad, moundProfile, pubicMound } from "./mons.js";
import { moundFit, paintGroom, cuts as grooms } from "./grooming.js";
test("pubic hair settings round trip independently and old saves stay unchanged", () => {
  const base = { ...initial, surface: {} };
  assert.deepEqual(unpack(preset(initial, "Before"), base).data, base);
  for (const style of Object.keys(grooms)) {
    const data = {
      ...base,
      surface: {
        pubicHair: {
          style,
          density: 0.84,
          perineum: 0.73,
          width: 0.4,
          curl: 0.3,
          length: 0.52,
          position: 0.42,
          color: "#413222",
        },
      },
    };
    assert.deepEqual(unpack(preset(data, "Groomed"), base).data, data);
    assert(!("surface" in buildParams(data, catalog)));
  }
  for (const invalid of [
    { style: "anything" },
    { style: "Full", width: 1.2 },
    { style: "Natural", perineum: -0.1 },
    { style: "Strip", color: "red" },
    { style: "Trimmed", length: -1 },
  ]) {
    assert.throws(() =>
      unpack(
        preset({ ...base, surface: { pubicHair: invalid } }, "Invalid"),
        base,
      ),
    );
  }
});
test("groom samples are stable between edits and limited to the chosen area", () => {
  const a = [-0.06, 0.04, 0, 0],
    b = [0.06, 0.04, 1, 0],
    c = [0.06, -0.07, 1, 1],
    d = [-0.06, -0.07, 0, 1];
  const sample = (
    style,
    settings = {},
    triangles = [
      [a, b, c],
      [a, c, d],
    ],
  ) => {
    const strokes = [];
    const ctx = {
      canvas: { width: 300, height: 275 },
      save() {},
      restore() {},
      beginPath() {},
      moveTo(x, y) {
        strokes.push([x, y]);
      },
      bezierCurveTo(...points) {
        assert(points.every(Number.isFinite));
      },
      stroke() {},
    };
    paintGroom(ctx, triangles, { style, ...settings });
    return strokes;
  };
  assert.equal(sample("None").length, 0);
  assert.equal(sample("Full", { density: 0 }).length, 0);
  assert.equal(sample("Full", {}, [[a, a, b]]).length, 0);
  const full = sample("Full");
  assert(full.length > sample("Natural").length);
  assert(full.length > sample("Strip").length);
  assert.deepEqual(sample("Full", { color: "#eeeeee", curl: 0.2 }), full);
  assert(full.every(([x, y]) => x > 0 && x < 300 && y > 0 && y < 275));
});

test("groom follows the underside across the UV seam and stops before the seat", () => {
  const row = (v, leg = 0) =>
    [765, 793].map((u) => monsVertex(u / 2048, v / 2048, leg));
  const rear = (x, y) =>
    [x, 1558.66 - x].map((u) => monsVertex(u / 2048, y / 2048));
  function panel(a, b) {
    return [
      [a[0], a[1], b[1]],
      [a[0], b[1], b[0]],
    ];
  }
  function count(triangles, options = {}) {
    let n = 0;
    const ctx = {
      canvas: { width: 400, height: 400 },
      save() {},
      restore() {},
      beginPath() {},
      moveTo() {},
      bezierCurveTo(...points) {
        assert(points.every(Number.isFinite));
      },
      stroke() {
        n++;
      },
    };
    paintGroom(ctx, triangles, { style: "Full", ...options });
    return n;
  }
  const seam = row(1265.59);
  const other = rear(227.86, 1125.31);
  assert(Math.abs(seam[0][1] - other[0][1]) < 0.002);
  // The front extends to row 1240 at the default position. Isolate the path.
  const before = panel(row(1242), seam);
  const after = panel(other, rear(248, 1115));
  for (const part of [before, after]) {
    assert(count(part) > 100);
    assert.equal(count(part, { perineum: 0 }), 0);
    assert.equal(count(part, { density: 0 }), 0);
    assert(count(part, { perineum: 0.4 }) < count(part));
    assert(count(part, { position: 1 }) > 0);
  }
  assert.equal(count(panel(rear(277, 1100), rear(290, 1085))), 0);
  assert.equal(count(panel(row(1234, 0.78), row(1265, 0.82))), 0);
});

test("the mound has its own relief independent of the abdominal surface and hair", () => {
  const at = (u, v, tissue = {}) => monsPad(u / 2048, v / 2048, tissue, 0);
  assert(at(779, 1224) > at(779, 1195));
  assert.equal(at(779, 1160), 0);
  assert.equal(at(779, 1266), 0);
  assert.equal(at(830, 1224), 0);
  assert(
    at(779, 1224, { "Mons fullness": 1 }) >
      at(779, 1224, { "Mons fullness": 0 }),
  );
  assert(
    at(812, 1224, { "Mons width": 1 }) > at(812, 1224, { "Mons width": 0 }),
  );
  assert.equal(at(779, 1224, { "Belly overhang": 1 }), at(779, 1224));
});

test("high pubic fullness rounds the upper pad even at low projection", () => {
  const tissue = {
    "Mons fullness": 0.95,
    "Mons width": 0.8,
    "Mons projection": 0.16,
  };
  const shape = pubicMound(tissue, 1.59, 0);
  const at = (x, y) => shape((779.33 + x) / 2048, y / 2048);
  assert(at(0, 1205) > 0.024);
  assert(at(0, 1205) > at(25, 1205));
  assert.equal(at(30, 1205), at(-30, 1205));
  assert.equal(at(0, 1160), 0);
  assert.equal(at(0, 1250), 0);
  assert.equal(at(86, 1205), 0);
  assert.equal(pubicMound({}), undefined);
  const small = pubicMound(tissue, 0.5, 0);
  assert(small(779.33 / 2048, 1205 / 2048) < at(0, 1205));
  assert(fittedBrief({ weight: 0.5, tissue }, { bottom: "bikini_bottom" }));
  const wide = pubicMound({ ...tissue, "Mons width": 1 }, 1.59);
  assert(wide(840 / 2048, 1205 / 2048) > at(840 - 779.33, 1205));
});
test("the classic bikini switches to a fitted cut for fine edits alone", () => {
  const params = { bottom: "bikini_bottom" };
  for (const key of [
    "Glans definition",
    "Inner labia fullness",
    "Vaginal opening",
  ]) {
    assert(fittedBrief({ weight: 0.5, tissue: { [key]: 1 } }, params), key);
  }
});
test("the largest female groom stays on the mound at every Position", () => {
  const fit = moundFit({
    ...defaults,
    weight: 1.7,
    hang: 0.5,
    tissue: { "Abdominal apron": 1, "Belly overhang": 1 },
  });
  assert.equal(fit, 1);
  assert.equal(moundFit({ ...defaults, weight: 0.48 }), 0);
  const rows = [
    1070, 1122, 1151, 1170, 1183, 1195, 1210, 1224, 1236, 1248, 1257, 1266,
  ];
  const points = rows.map((v) =>
    [728, 830].map((u) => monsVertex(u / 2048, v / 2048, 0.18)),
  );
  const faces = points.slice(1).flatMap(([c, d], i) => {
    const [a, b] = points[i];
    return [
      [a, b, d],
      [a, d, c],
    ];
  });
  function sample(style, position) {
    const roots = [];
    const ctx = {
      canvas: { width: 2048, height: 2048 },
      save() {},
      restore() {},
      beginPath() {},
      moveTo(u, v) {
        roots.push(v);
      },
      bezierCurveTo() {},
      stroke() {},
    };
    paintGroom(ctx, faces, { style, position, width: 1, perineum: 0 }, fit);
    assert(roots.length > 60);
    assert(roots.every((v) => v >= 1195 && v <= 1266));
    return roots.reduce((a, b) => a + b) / roots.length;
  }
  for (const style of Object.keys(grooms).filter((k) => grooms[k])) {
    const middle = sample(style, 0.5);
    assert(sample(style, 0) > middle && middle > sample(style, 1), style);
  }
});

test("high mound settings fill a hollow across the seam before fitting the brief", () => {
  const anchor = (row, y, z) => ({
    tex: { x: 779.33 / 2048, y: row / 2048 },
    point: { p: { y, z } },
  });
  const vertices = [anchor(1224, 0.4, 0.15), anchor(1265.59, 0.46, 0.09)];
  const profile = (fullness, width, projection) =>
    moundProfile(vertices, 1, {
      "Mons fullness": fullness,
      "Mons width": width,
      "Mons projection": projection,
    });
  const high = profile(1, 1, 1);
  const center = high(0, 0.46, 0.09);
  assert(0.46 - center < 0.4);
  assert(Math.abs(center - high(0, 0.46, 0.089999)) < 1e-5);
  assert(center > profile(1, 1, 0)(0, 0.46, 0.09));
  assert(center > profile(0, 1, 1)(0, 0.46, 0.09));
  assert.equal(profile(0, 1, 0)(0, 0.46, 0.09), 0);
  assert(high(0.025, 0.46, 0.09) > profile(1, 0, 1)(0.025, 0.46, 0.09));
  assert.equal(high(-0.025, 0.46, 0.09), high(0.025, 0.46, 0.09));
  for (const [x, y, z] of [
    [0, 0.44, 0.18],
    [0, 0.49, -0.05],
    [0.08, 0.44, 0.09],
    [0, 0.35, 0.09],
  ])
    assert.equal(high(x, y, z), 0);
  assert.equal(moundProfile([], 1, {})(0, 0.46, 0.09), 0);
});

import { detailGroups, sideSliders } from "./face-controls.js";
import { shapePoint, cutGuides, addBangs, hasFringe } from "./cut.js";
import {
  rearProfile,
  fineProfile,
  coveredProfile,
  regionalShape,
  tissueRegions,
} from "./mons.js";

test("face details expose every nose, eye, ear and mouth target, with one-sided offsets", () => {
  const ids = new Set(
    catalog.sliders.flatMap((g) => g.sliders.map((s) => s.id)),
  );
  const sides = sideSliders(catalog);
  assert.equal(sides.length, 54);
  for (const { id, targets } of sides) {
    assert(ids.has(id));
    assert.equal(targets.length, 1);
    assert(
      targets[0].every((path) =>
        path.includes(id.endsWith("Left") ? "/l-" : "/r-"),
      ),
    );
  }
  for (const [tab, indices] of Object.entries({
    Eyes: [6, 7],
    Nose: [8, 9, 10],
    Mouth: [11, 12, 13],
    Ears: [14, 15],
    Jaw: [16],
    Cheeks: [17, 18],
    Forehead: [3],
    Brows: [4],
  })) {
    const fields = groups[tab].slice(1);
    const seen = new Set();
    for (const [, g, i, pair] of [
      ...fields,
      ...Object.values(detailGroups(tab, fields)).flat(),
    ]) {
      if (typeof g === "string") {
        assert(ids.has(g));
        continue;
      }
      seen.add(catalog.sliders[g].sliders[i].id);
      if (pair) seen.add(catalog.sliders[pair].sliders[i].id);
    }
    for (const g of indices)
      for (const field of catalog.sliders[g].sliders)
        assert(seen.has(field.id), field.id);
  }
});

test("bangs can be toggled and reshaped without changing side lengths", () => {
  assert(hasFringe(classicFive));
  assert(!hasFringe("salonPony"));
  const left = new Vector3(1, -1, 0),
    right = new Vector3(-1, -1, 0),
    rear = new Vector3(0, -1, -1);
  assert(shapePoint(left.clone(), { left: 1 }, 1).y < left.y);
  for (const point of [right, rear])
    assert.deepEqual(shapePoint(point.clone(), { left: 1 }, 1), point);
  assert(shapePoint(rear.clone(), { back: 1 }, 1).y < rear.y);
  const capture = (enabled, fringeLength) => {
    const locks = [];
    const { fringe } = cutGuides(
      (path) => locks.push(path),
      { fringeLength },
      enabled,
    );
    addBangs(fringe);
    return locks;
  };
  assert.equal(capture(false, 1).length, 0);
  const short = capture(true, 0),
    long = capture(true, 1);
  for (let i = 0; i < short.length; i++) {
    assert.deepEqual(short[i][0], long[i][0]);
    assert(short[i].at(-1).y > long[i].at(-1).y);
  }
});
test("fitted profile has a single shoulder per side across cuts and seam tensions", () => {
  for (const width of [0, 0.5, 1])
    for (const definition of [0, 0.5, 1])
      for (const tension of [0, 0.85, 1]) {
        const sample = coveredProfile(
          {
            "Labia width": width,
            "Labia definition": definition,
            "Labia fullness": 1,
            "Pelvic contour": 1,
          },
          tension,
        );
        let last = -Infinity,
          falling = false;
        for (let i = 0; i <= 200; i++) {
          const x = i / 4000;
          const p = sample(x, 0.079);
          assert.deepEqual(p, sample(-x, 0.079));
          if (!p) break;
          assert(p.shade >= 0 && p.shade < 1);
          if (p.lift < last) falling = true;
          if (falling) assert(p.lift <= last);
          last = p.lift;
        }
        assert(falling);
        if (!definition) {
          assert.equal(sample(0, 0.079).shade, 0);
          assert(sample(0, 0.079).lift > sample(0.005, 0.079).lift);
        }
      }
  assert(
    coveredProfile({}, 1)(0, 0.079).lift < coveredProfile({}, 0)(0, 0.079).lift,
  );
});

test("covered controls are searchable, local, independent and survive a save", () => {
  const fields = tissueRegions.Labia;
  const neutral = coveredProfile();
  const center = neutral(0.006, 0.07);
  const base = { ...initial, layers: {}, tissue: {}, outfit: "lounge" };
  const data = structuredClone(base);
  wear(data, ["liquid"]);
  for (const k of fields) {
    assert(
      toolIndex().some(
        (i) => i.tab === "Pelvis" && i.title === k && i.action === "focus",
      ),
    );
    assert.deepEqual(coveredProfile({ [k]: 0.5 })(0.006, 0.07), center);
    const changed = coveredProfile({ [k]: 1 });
    assert.notDeepEqual(changed(0.006, 0.07), center);
    for (const [x, y] of [
      [0, 0.03],
      [0, 0.13],
      [0.06, 0.079],
    ])
      assert.equal(changed(x, y), undefined);
    data.tissue[k] = 0.74;
  }
  assert.deepEqual(unpack(preset(data, "Covered"), base).data, data);
  data.tissue[fields[0]] = -0.5;
  assert.throws(() => unpack(preset(data, "Invalid"), base));
});

test("front and rear edits stay independent, symmetric and searchable", () => {
  const { Clitoris, Anus } = tissueRegions;
  const fields = [...Clitoris, ...Anus];
  assert.equal(rearProfile({ "Labia width": 1 }), undefined);
  assert.equal(
    rearProfile(Object.fromEntries(fields.map((k) => [k, 0.5]))),
    undefined,
  );
  assert.equal(
    rearProfile({ "Pelvic contour": 0, "Anus depth": 1 }),
    undefined,
  );
  const data = { ...initial, tissue: {} };
  for (const key of fields) {
    const isFront = Clitoris.includes(key);
    const item = toolIndex().find((i) => i.tab === "Pelvis" && i.title === key);
    assert.equal(item.action, "focus");
    if (isFront) assert(item.words.includes("clitorus"));
    for (const value of [0, 1]) {
      const tissue = { [key]: value };
      if (isFront) {
        const at = fineProfile(tissue);
        assert.equal(rearProfile(tissue), undefined);
        assert.notDeepEqual(at(0.003, 0.063), fineProfile()(0.003, 0.063), key);
        assert.deepEqual(at(0.003, 0.063), at(-0.003, 0.063));
        assert.equal(Math.hypot(...Object.values(at(0, 0.135))), 0);
      } else {
        const at = rearProfile(tissue);
        assert.notEqual(at(0.003, 0.137), 0, key);
        assert.equal(at(0.003, 0.137), at(-0.003, 0.137));
        for (const depth of [0.025, 0.079, 0.11, 0.155])
          assert.equal(Math.abs(at(0, depth)), 0, key);
        assert.equal(Math.abs(at(0.025, 0.135)), 0);
      }
    }
    data.tissue[key] = 0.83;
  }
  const combined = rearProfile(data.tissue);
  for (let i = 0; i < 200; i++) {
    const delta = combined(0.002, i * 0.001);
    assert(Number.isFinite(delta) && Math.abs(delta) < 0.005);
  }
  assert.deepEqual(
    unpack(preset(data, "Local fit"), { ...initial, tissue: {} }).data,
    data,
  );
});

test("shared contour size has a true zero and rises through the entire range at minimum width", () => {
  for (const fullness of [0.5, 0.95, 1]) {
    const tissue = {
      "Clitoris width": 0,
      "Clitoris prominence": 0.97,
      "Clitoris position": 1,
      "Clitoral hood coverage": 0.06,
      "Mons fullness": fullness,
    };
    const depth = 0.061 + 0.008 * (2 * fullness - 1) + 0.0045;
    const at = (size, extra = {}) =>
      fineProfile({ ...tissue, "Clitoral glans size": size, ...extra });
    for (const hood of [0, 0.5, 1]) {
      const hidden = at(0, { "Clitoral hood coverage": hood });
      for (let i = 0; i < 100; i++)
        assert.equal(Math.hypot(...Object.values(hidden(0.002, i / 1000))), 0);
    }
    let last = 0;
    for (let i = 1; i <= 100; i++) {
      const p = at(i / 100)(0, depth);
      const amount = Math.hypot(p.y, p.z);
      assert(amount > last && amount < 0.027);
      last = amount;
    }
    assert(last > 0.018);
    assert(-at(1, { "Clitoral hood coverage": 1 })(0, depth).y < last * 0.5);
    assert.deepEqual(at(1)(0.005, depth), at(1)(-0.005, depth));
    assert.equal(Math.hypot(...Object.values(at(1)(0, 0.135))), 0);
  }
});

test("definition separates the cap and hood without increasing width", () => {
  const fit = {
    "Clitoris position": 1,
    "Clitoris prominence": 0.5,
    "Clitoris width": 0.48,
    "Clitoral glans size": 0.99,
    "Clitoral hood coverage": 0.54,
    "Mons fullness": 0.95,
  };
  const center = 0.061 + 0.008 * 0.9 + 0.0045;
  const previous = fineProfile({ ...fit, "Glans definition": 0 });
  const current = fineProfile(fit);
  const border = 0.55 * 0.88 * (0.007 + 0.006 * 0.48 + 0.006 * 0.99);
  const contrast = (f) => f(border, center).y - f(0, center).y;
  assert(contrast(current) > contrast(previous) * 1.5);
  assert(current(border, center).shade > 0.1);
  assert.equal(previous(border, center).shade, 0);
  assert.deepEqual(current(0.024, center), previous(0.024, center));
  assert.equal(
    fineProfile({ ...fit, "Clitoral hood coverage": 1 })(border, center).shade,
    0,
  );
  assert.equal(
    fineProfile({ ...fit, "Clitoral glans size": 0 })(border, center).shade,
    0,
  );
});

test("inner folds have independent volume, length, spacing and mirrored bias", () => {
  const at = (overrides = {}) =>
    fineProfile({ "Inner labia fullness": 0.75, ...overrides });
  const f = at();
  const old = fineProfile({});
  const reach = (x, d) => old(x, d).y - f(x, d).y;
  assert(reach(0.0075, 0.081) > 0.003);
  assert.equal(reach(0, 0.081), 0);
  for (const [x, d] of [
    [0.04, 0.082],
    [0.007, 0.06],
    [0.007, 0.098],
    [0, 0.135],
  ])
    assert.deepEqual(f(x, d), old(x, d));
  assert.deepEqual(f(0.007, 0.081), f(-0.007, 0.081));
  assert.deepEqual(
    at({ "Inner labia asymmetry": 0 })(0.007, 0.081),
    at({ "Inner labia asymmetry": 1 })(-0.007, 0.081),
  );
  assert.notEqual(
    at({ "Inner labia asymmetry": 0 })(0.007, 0.081).y,
    f(0.007, 0.081).y,
  );
  assert.notEqual(
    at({ "Inner labia length": 0 })(0.006, 0.077).y,
    f(0.006, 0.077).y,
  );
  assert.notEqual(
    at({ "Inner labia spacing": 0 })(0.0075, 0.081).y,
    f(0.0075, 0.081).y,
  );
  assert.deepEqual(
    at({ "Inner labia fullness": 0 })(0.007, 0.081),
    old(0.007, 0.081),
  );
  assert.equal(at({ "Vaginal opening": 1 })(0, 0.087).shade, 0.55);
});

test("fine controls can be found and saved independently of the broad profile", () => {
  const data = { ...initial, tissue: {} };
  for (const key of [
    "Glans definition",
    "Inner labia fullness",
    "Inner labia length",
    "Inner labia spacing",
    "Inner labia asymmetry",
  ]) {
    const match = toolIndex().find(
      (i) => i.title === key && i.tab === "Pelvis" && i.action === "focus",
    );
    assert(match, key);
    if (key.startsWith("Inner")) assert(match.words.includes("minora"));
    data.tissue[key] = 0.86;
  }
  assert.deepEqual(
    unpack(preset(data, "Preview"), { ...initial, tissue: {} }).data,
    data,
  );
  assert.equal(rearProfile(data.tissue), undefined);
  assert.deepEqual(
    coveredProfile(data.tissue)(0.006, 0.08),
    coveredProfile()(0.006, 0.08),
  );
});

test("opening starts closed, widens locally and round-trips independently", () => {
  const key = "Vaginal opening";
  assert(
    toolIndex().some(
      (i) => i.title === key && i.tab === "Pelvis" && i.action === "focus",
    ),
  );
  const at = (value) => fineProfile({ [key]: value });
  assert.deepEqual(fineProfile()(0, 0.087), at(0)(0, 0.087));
  assert.equal(at(0)(0, 0.087).shade, 0);
  assert(at(1)(0, 0.087).y > at(0.5)(0, 0.087).y);
  assert(at(1)(0.008, 0.087).shade > 0);
  assert.equal(at(0.5)(0.008, 0.087).shade, 0);
  assert.deepEqual(at(1)(-0.006, 0.089), at(1)(0.006, 0.089));
  for (const depth of [0.061, 0.075, 0.098, 0.135])
    assert.deepEqual(at(1)(0, depth), at(0)(0, depth));
  const data = {
    ...initial,
    tissue: { [key]: 0.79, "Clitoral glans size": 0 },
  };
  assert.deepEqual(
    unpack(preset(data, "Profile"), { ...initial, tissue: {} }).data,
    data,
  );
});
test("glans size and hood coverage follow position with neutral defaults at 50", () => {
  const fit = {
    "Clitoris width": 0.7,
    "Clitoris position": 1,
    "Clitoris prominence": 0.8,
  };
  const at = (size, hood) =>
    fineProfile({
      ...fit,
      "Clitoral glans size": size,
      "Clitoral hood coverage": hood,
    });
  const tip = 0.061 + 0.0045;
  for (let i = 0; i < 100; i++)
    assert.deepEqual(
      fineProfile(fit)(0.002, i / 1000),
      at(0.5, 0.5)(0.002, i / 1000),
    );
  assert(at(1, 0.5)(0, tip).y < at(0.5, 0.5)(0, tip).y);
  assert(at(0, 0.5)(0, tip).y > at(0.5, 0.5)(0, tip).y);
  assert(at(1, 1)(0, tip).y > at(1, 0)(0, tip).y);
  assert(at(1, 1)(0, tip - 0.014).y < at(1, 0)(0, tip - 0.014).y);
  assert(
    toolIndex()
      .find((i) => i.title === "Mons pubis")
      .words.includes("pubic mound"),
  );
});

// A small skinned quad spanning the central UV chart. Exercise refinement,
// clipping, and the actual panel buffers without a renderer or texture atlas.
test("Micro and fitted cuts retain the same fine mesh across opacity and support changes", () => {
  function build(outfit, opacity, gusset, edits = {}, apronFit = 0) {
    const geometry = new BufferGeometry();
    const pos = [],
      uv = [];
    for (const z of [0.05, 0.012])
      for (const x of [-0.012, 0.012]) {
        pos.push(x, -0.05, z);
        uv.push(
          (779.33 + x / 0.00093) / 2048,
          (z === 0.05 ? 1188 : 1264) / 2048,
        );
      }
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setAttribute(
      "skinIndex",
      new Uint16BufferAttribute(
        [0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0],
        4,
      ),
    );
    geometry.setAttribute(
      "skinWeight",
      new Float32BufferAttribute(
        Array.from({ length: 4 }, () => [0.7, 0.3, 0, 0]).flat(),
        4,
      ),
    );
    geometry.computeVertexNormals();
    const scene = new Scene(),
      mesh = new SkinnedMesh(geometry);
    mesh.material.name = "Skin";
    mesh.bind(
      new Skeleton(
        ["Hips", "LeftUpLeg", "RightUpLeg"].map((name) =>
          Object.assign(new Bone(), { name }),
        ),
      ),
    );
    scene.add(mesh);
    const tissue = {
      "Inner labia fullness": 0.9,
      "Clitoral glans size": 0.95,
      "Vaginal opening": 0.7,
      ...edits,
    };
    const settings = {
      ...initial,
      outfit,
      basics: { bottom: { opacity } },
      gusset,
      tissue,
    };
    const hero = { height: 1, scene, atlas: {}, apron: { apronFit } };
    const surface = refinePelvis(hero, settings, {
      idx: geometry.index.array,
      pos,
      hip: 0,
    });
    const brief = fittedBrief(settings, { bottom: "bikini_bottom" });
    const panel = brief && cutPanel(1, settings, brief, surface);
    return { body: mesh.geometry.attributes.position.array, panel };
  }
  const bare = build("no_clothing", 1, 0.5);
  const opaque = build("none", 1, 0.5);
  assert(opaque.body.length > 3 * 25);
  assert(opaque.panel.anchors.length > 0);
  for (const opacity of [0, 0.85, 1])
    for (const width of [0, 0.5, 1]) {
      const { body, panel } = build("none", opacity, width);
      assert.deepEqual(body, bare.body);
      assert(panel.geometry.attributes.position.array.every(Number.isFinite));
      if (width === 0.5) assert.deepEqual(panel.anchors, opaque.panel.anchors);
    }
  // Changing the support weights must not punch holes in the panel.
  for (const width of [0, 0.5, 1]) {
    const cut = (load) => build("none", 1, width, {}, load).panel.geometry;
    const rest = cut(0),
      supported = cut(1);
    assert.notDeepEqual(
      supported.attributes.skinWeight.array,
      rest.attributes.skinWeight.array,
    );
    assert.deepEqual(supported.index.array, rest.index.array);
    for (let i = 0; i < rest.attributes.uv.count; i++)
      assert.equal(supported.attributes.uv.getX(i), rest.attributes.uv.getX(i));
  }
  for (const key of [
    "Inner labia fullness",
    "Glans definition",
    "Clitoral glans size",
    "Vaginal opening",
  ]) {
    const { body, panel } = build("none", 1, 0.5, { [key]: 0 });
    assert.notDeepEqual(body, bare.body, key);
    assert.notDeepEqual(panel.anchors, opaque.panel.anchors, key);
  }
});

test("regional volume is localized and defaults preserve the existing shape", () => {
  assert.equal(regionalShape({}), undefined);
  const locations = [
    [0, 0.09],
    [0, 0.111],
    [0.026, 0.134],
  ];
  for (const [i, name] of [
    "Lower mound fullness",
    "Perineum padding",
    "Inner seat fullness",
  ].entries()) {
    const f = regionalShape({ [name]: 1 });
    assert(f(...locations[i]) > 0);
    for (const [j, xy] of locations.entries())
      if (j !== i) assert.equal(f(...xy), 0);
    assert.equal(f(0, 0.058), 0);
    assert.equal(f(0.1, 0.09), 0);
  }
});

import { restoreSession } from "./session.js";
import { toolIndex } from "./studio-tools.js";

test("a working draft takes precedence over the last gallery save, including after updates", () => {
  const old = { ...preset(initial, "Marin"), id: "marin", saved: 110 };
  const working = {
    ...preset({ ...initial, height: 0.73 }, "Marin"),
    galleryId: "marin",
  };
  const local = {
    forma: working,
    formaGuide: { step: -1 },
    formaLibrary: [old],
  };
  const state = restoreSession(initial, [], unpack, {
    getItem: (k) => JSON.stringify(local[k]),
  });
  assert.equal(state.file.data.height, 0.73);
  assert.equal(state.file.galleryId, "marin");
  assert.equal(state.step, -1);
  assert.equal(state.latest("MARIN").data.height, 0.5);
});
test("draft recovery skips broken entries, preserves gallery identity and respects guided progress", () => {
  const recent = { ...preset(initial, "Kei"), id: "latest", saved: 200 };
  const local = {
    formaGuide: { step: 1 },
    formaLibrary: [
      { ...recent, saved: 100, id: "old" },
      recent,
      { ...recent, saved: 300, version: 123 },
    ],
  };
  const restore = () =>
    restoreSession(initial, [true, true], unpack, {
      getItem: (k) => JSON.stringify(local[k]),
    });
  assert.equal(restore().file.galleryId, "latest");
  assert.equal(restore().step, -1);
  assert.equal(restore().latest(" Kei ").galleryId, "latest");
  assert.equal(restore().latest("unknown"), null);
  local.forma = preset(initial, "Work in progress");
  assert.equal(restore().step, 1);
  assert.equal(
    restoreSession(initial, [], unpack, { getItem: () => "{broken" }).file,
    null,
  );
});
test("find includes every region, individual controls and deep refinements", () => {
  const index = toolIndex();
  assert(
    index.some((i) => i.title === "Feathered Pixie" && i.action === "cut"),
  );
  assert.equal(index.filter((i) => i.action === "page").length, 29);
  for (const title of [
    "Upper mound size",
    "Mons fullness",
    "Mons width",
    "Mons projection",
  ]) {
    const matches = index.filter((i) => i.title === title);
    assert.deepEqual(
      matches.map((i) => i.tab),
      ["Pelvis"],
    );
    assert(matches[0].words.includes("mons pubis"));
  }
  for (const [tab, title] of [
    ["Pelvis", "Lower mound fullness"],
    ["Pelvis", "Mons pubis"],
    ["Pelvis", "Clitoral glans size"],
    ["Pelvis", "Clitoral hood coverage"],
    ["Nose", "Nostril flare"],
    ["Eyes", "Left · Outer corner"],
    ["Hair", "Back length"],
    ["Skin", "Pores"],
    ["Makeup", "Mascara"],
  ])
    assert(
      index.some(
        (i) => i.tab === tab && i.title === title && i.action === "focus",
      ),
    );
});

import { clearSkirt, openHem, fanSkirt } from "./open-hem.js";

test("complete dresses and skirt suits have a lining, trousers and layered looks keep their masks", () => {
  for (const { id, name } of catalog.outfits)
    assert.equal(
      openHem(id),
      /dress|gown|skirt|tunic|kimono/i.test(name) ||
        id === "female_elegantsuit01",
      id,
    );
  assert.equal(openHem("none"), false);
});

test("the skirt clears the hips, hangs below the fold and ignores hands", () => {
  const pos = [
    0, 0.5, 0.2, 0, 0.5, -0.2, 0.2, 0.5, 0, -0.2, 0.5, 0, 0.55, 0.5, 0, 0, 0.5,
    0.15, 0.14, 0.37, 0, 0.25, 0.7, 0, 0.3, 0.4, 0,
  ];
  const rest = pos.slice();
  clearSkirt(
    pos,
    rest,
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 5],
    1,
    0.5,
    (i) => i === 4,
  );
  assert.deepEqual(pos.slice(0, 15), rest.slice(0, 15));
  assert(pos[17] > 0.2 && pos[17] < 0.22);
  assert(pos[18] > 0.18 && pos[18] < 0.22);
  assert.deepEqual(pos.slice(21), rest.slice(21));
});

test("the hem opens symmetrically and resets without modifying the exported rig", () => {
  const geometry = new BufferGeometry();
  const points = new Float32BufferAttribute(
    [-0.15, 0.2, 0, 0.15, 0.2, 0, 0.1, 0.7, 0],
    3,
  );
  const joints = new Uint16BufferAttribute(
    [1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0],
    4,
  );
  geometry.setAttribute("position", points);
  geometry.setAttribute("skinIndex", joints);
  geometry.setAttribute(
    "skinWeight",
    new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4),
  );
  geometry.setIndex([0, 1, 2]);
  const mesh = {
    geometry,
    isSkinnedMesh: true,
    material: { name: "Outfit" },
    skeleton: { bones: [{ name: "Hips", position: { y: 0.5 } }] },
  };
  const hero = {
    height: 1,
    params: { outfit: "toigo_dress_with_tiered_skirt" },
    scene: { traverse: (fn) => fn(mesh) },
  };
  fanSkirt(hero);
  const { position, skinIndex } = geometry.attributes;
  hero.poseSkirt(1);
  assert(position.getX(0) < points.getX(0));
  assert.equal(position.getX(0), -position.getX(1));
  assert.equal(position.getX(2), points.getX(2));
  assert.equal(skinIndex.getX(0), 0);
  assert.equal(joints.getX(0), 1);
  hero.poseSkirt(0.5);
  hero.poseSkirt(0);
  assert.deepEqual(position.array, points.array);
});

import {
  simulation,
  defaults as motionDefaults,
  regions as motionRegions,
} from "./motion-physics.js";
import { motionRig } from "./motion-rig.js";
import { motionSurface } from "./motion-surface.js";

test("motion stays in sync across frame rates and slow playback", () => {
  for (const mode of ["Bounce", "Hop", "Sway", "Deep twerk"]) {
    const play = (fps, speed) => {
      const state = simulation(
        { height: 1.7, weight: 1.6 },
        { ...motionDefaults, speed },
        mode,
      );
      for (let i = 0; i < (fps * 100) / speed; i++) state.advance(1 / fps);
      return [
        state.root,
        state.pose,
        state.split,
        state.apron,
        ...state.offsets,
      ];
    };
    assert.deepEqual(play(30, 100), play(120, 100));
    assert.deepEqual(play(30, 100), play(30, 50));
  }
});

test("regions oscillate independently, settle and remain bounded under repeated landings", () => {
  const options = { ...motionDefaults, strength: 250, settle: 100 };
  const state = simulation({ height: 1.65, weight: 1.8 }, options, "Hop");
  for (let i = 0; i < 600; i++) {
    state.advance(1 / 30);
    state.offsets.forEach((v, j) =>
      assert(v.length() <= motionRegions[j][3] * 1.65 + 1e-8),
    );
  }
  const thin = simulation(
    { height: 1.65, weight: 0.1 },
    motionDefaults,
    "Bounce",
  );
  const heavy = simulation(
    { height: 1.65, weight: 1.7 },
    motionDefaults,
    "Bounce",
  );
  thin.advance(0.1);
  heavy.advance(0.1);
  assert(heavy.offsets[0].length() > thin.offsets[0].length());
  assert.equal(new Set(heavy.offsets.map((v) => v.y)).size, 8);
  const [belly, chest] = state.offsets.map((v) => v.clone());
  options.Belly = 0;
  state.advance(0);
  assert(belly.length() > 0 && !state.offsets[0].length());
  assert.deepEqual(state.offsets[1], chest);
  options.strength = 0;
  state.advance(0);
  assert(state.offsets.every((v) => !v.length()));
  heavy.advance(1.3);
  const atRest = heavy.offsets[0].length();
  assert.equal(heavy.root.length(), 0);
  heavy.advance(0.68);
  assert(heavy.offsets[0].length() < atRest * 0.3);
});

test("motion keeps both feet planted through stance changes and restores the neutral rig", () => {
  for (const stance of [0, 0.5, 1]) {
    const hero = { scene: new Group(), height: 1.546 };
    const feet = [];
    for (const [sign, side] of [
      [1, "Left"],
      [-1, "Right"],
    ]) {
      let parent = hero.scene;
      for (const [name, x, y, z] of [
        ["UpLeg", 0.111, 0.802, 0.02],
        ["Leg", 0.016, -0.352, 0.028],
        ["Foot", 0.056, -0.377, -0.026],
      ]) {
        const b = new Bone();
        b.position.set(sign * x, y, z);
        b.name = side + name;
        parent.add(b);
        parent = b;
      }
      feet.push(parent);
    }
    stanceRig(hero)(stance);
    const world = (b) => b.getWorldPosition(new Vector3());
    const targets = feet.map(world),
      origin = hero.scene.position.clone();
    const rig = motionRig(hero);
    for (const mode of ["Sway", "Bounce", "Hop", "Deep twerk"]) {
      const state = simulation(
        { height: hero.height, stance },
        motionDefaults,
        mode,
      );
      for (let i = 0; i < 120; i++) {
        state.advance(1 / 60);
        rig.apply(state);
        feet.forEach((foot, j) => {
          const target = targets[j].clone();
          target.y += state.air;
          assert(target.distanceTo(world(foot)) < 1e-6);
          assert(foot.getWorldDirection(new Vector3()).z > 0.99999);
        });
      }
      rig.reset();
      assert.deepEqual(hero.scene.position, origin);
      assert.deepEqual(feet.map(world), targets);
    }
  }
});

test("apron drape follows squat pitch, scales with fold size and resets on motion changes", () => {
  const hero = { scene: new Scene(), height: 1.62, apron: { apronFit: 1 } };
  const body = new Mesh();
  hero.scene.add(body);
  const data = { height: hero.height, weight: 1.59, stance: 0.82 };
  const options = { ...motionDefaults };
  const dance = simulation(data, options, "Deep twerk");
  const surface = motionSurface(hero, dance.offsets);
  const skin = { uniforms: {}, vertexShader: "#include <begin_vertex>" };
  body.material.onBeforeCompile(skin);
  const drape = skin.uniforms.apronDrape.value;
  surface.setMotion(dance);
  assert.equal(drape.length(), 0);

  dance.advance(0.72);
  surface.setMotion(dance);
  const dip = drape.clone();
  assert(dip.x > 0 && dip.y > 0);
  dance.advance(0.28);
  surface.setMotion(dance);
  const recoil = drape.clone();
  assert(recoil.x > dip.x && recoil.y > dip.y);
  options.depth = 40;
  dance.advance(0);
  surface.setMotion(dance);
  assert(drape.x < recoil.x && drape.y < recoil.y);

  hero.apron.apronFit = 0.5;
  surface.setMotion(dance);
  assert.deepEqual(drape, dance.apron.clone().multiplyScalar(0.5));
  delete hero.apron;
  surface.setMotion(dance);
  assert.equal(drape.length(), 0);
  hero.apron = { apronFit: 1 };
  surface.setMotion(dance);
  assert(drape.length() > 0);
  surface.setMotion(simulation(data, options, "Bounce"));
  assert.equal(drape.length(), 0);
  surface.dispose();
});

test("motion shares the skin and depth deformation, then restores the original material", () => {
  const body = new Mesh();
  body.castShadow = true;
  const hero = { scene: new Scene(), height: 1.7 };
  hero.scene.add(body);
  const initial = (shader) => {
    shader.uniforms.pores = true;
  };
  body.material.onBeforeCompile = initial;
  const key = body.material.customProgramCacheKey();
  const surface = motionSurface(hero, []);
  const shader = () => ({
    uniforms: {},
    vertexShader: "#include <begin_vertex>",
  });
  const skin = shader(),
    depth = shader();
  body.material.onBeforeCompile(skin);
  body.customDepthMaterial.onBeforeCompile(depth);
  assert(skin.uniforms.pores);
  assert.match(skin.vertexShader, /transformed\+=tissueOffset/);
  assert.equal(depth.vertexShader, skin.vertexShader);
  assert.equal(depth.uniforms.inertia, skin.uniforms.inertia);
  assert.equal(depth.uniforms.apronDrape, skin.uniforms.apronDrape);
  surface.dispose();
  assert.equal(body.customDepthMaterial, undefined);
  assert.equal(body.material.onBeforeCompile, initial);
  assert.equal(body.material.customProgramCacheKey(), key);
});

import { PerspectiveCamera } from "three";
import {
  lightSettings,
  lightDirection,
  followCamera,
  studio as defaultLights,
} from "./lighting.js";

test("studio preferences reject invalid values and keep the original lighting intact", () => {
  const custom = lightSettings({
    main: {
      angle: 220,
      elevation: -92,
      color: "coral",
      intensity: -1,
      shadow: 130,
      follow: "yes",
    },
    room: { color: "#aabbcc", intensity: Infinity },
    fill: { shadow: 30 },
  });
  assert.deepEqual(custom.main, {
    angle: 180,
    elevation: -90,
    color: defaultLights.main.color,
    intensity: 0,
    shadow: 100,
    follow: false,
  });
  assert.deepEqual(custom.room, { color: "#aabbcc", intensity: 100 });
  assert.equal(custom.fill.shadow, undefined);
  assert.equal(defaultLights.main.intensity, 100);
  assert.deepEqual(lightSettings(null), defaultLights);
  const roundtrip = lightSettings(JSON.parse(JSON.stringify(custom)));
  assert.deepEqual(roundtrip, custom);
});

test("switching a lamp between world and camera coordinates preserves the direction", () => {
  const camera = new PerspectiveCamera();
  camera.position.set(1, 2, -3);
  camera.lookAt(0, 0, 0);
  const light = lightSettings().main;
  const before = lightDirection(light, camera.quaternion);
  assert(before.distanceTo(new Vector3(-3, 4, 4).normalize()) < 1e-9);
  followCamera(light, camera.quaternion, true);
  assert(before.distanceTo(lightDirection(light, camera.quaternion)) < 1e-9);
  camera.position.set(0, -2, 1);
  camera.lookAt(0, 0, 0);
  const rotated = lightDirection(light, camera.quaternion);
  assert(before.distanceTo(rotated) > 0.1);
  followCamera(light, camera.quaternion, false);
  assert(rotated.distanceTo(lightDirection(light, camera.quaternion)) < 1e-9);
  Object.assign(light, { angle: 0, elevation: 0, follow: true });
  assert(
    lightDirection(light, camera.quaternion).distanceTo(
      camera.position.clone().normalize(),
    ) < 1e-9,
  );
});

test("moving a shadow light updates the depth map while color changes and fixed lights reuse it", () => {
  const scene = new Scene(),
    renderer = { shadowMap: {} },
    camera = new PerspectiveCamera();
  const rig = studioLights(scene, renderer),
    settings = lightSettings();
  const hero = { height: 1.62, atlas: {}, scene: new Scene() };
  rig(hero, 0);
  const main = scene.children.find((o) => o.isDirectionalLight && o.castShadow);
  renderer.shadowMap.needsUpdate = false;
  Object.assign(settings.main, {
    color: "#2244aa",
    intensity: 175,
    shadow: 36,
  });
  rig.configure(settings);
  assert.equal(main.color.getHexString(), "2244aa");
  assert(Math.abs(main.intensity - 2.05 * 1.75) < 1e-8);
  assert.equal(main.shadow.intensity, 0.36);
  assert(!renderer.shadowMap.needsUpdate);
  camera.rotation.y = 1.3;
  rig.view(camera);
  assert(!renderer.shadowMap.needsUpdate);
  Object.assign(settings.main, { angle: 30, elevation: -15, follow: true });
  rig.configure(settings);
  assert(renderer.shadowMap.needsUpdate);
  renderer.shadowMap.needsUpdate = false;
  camera.rotation.y = 0.4;
  rig.view(camera);
  assert(renderer.shadowMap.needsUpdate);
  const ray = main.position.clone().sub(main.target.position).normalize();
  assert(
    ray.distanceTo(lightDirection(settings.main, camera.quaternion)) < 1e-9,
  );
  settings.room.intensity = 0;
  rig.configure(settings);
  camera.position.set(0, -2, 0.2);
  camera.lookAt(0, 0, 0);
  rig.view(camera);
  assert.equal(scene.children.find((o) => o.isHemisphereLight).intensity, 0);
  assert.equal(
    scene.children.find((o) => o.isDirectionalLight && !o.castShadow).intensity,
    0,
  );
});

test("dance contacts depend on size and closing speed, and respect regional strength", () => {
  const run = (volume, strength = 115, backside = 100, fps = 60) => {
    const options = { ...motionDefaults, strength, Backside: backside };
    const state = simulation(
      {
        height: 1.65,
        weight: 1.55,
        stance: 0.82,
        modifiers: { "buttocks/buttocks-volume": volume },
      },
      options,
      "Deep twerk",
    );
    const contacts = [];
    for (let i = 0; i < fps * 9; i++) {
      state.advance(1 / fps);
      assert.equal(state.air, 0);
      assert(state.split.length() < 0.054);
      if (state.impact) contacts.push(state.impact);
      state.advance(0);
      assert.equal(state.impact, 0);
    }
    return { contacts, state };
  };
  const full = run(1.25);
  assert(full.contacts.length > 5);
  assert(Math.max(...full.contacts) > Math.min(...full.contacts));
  assert.deepEqual(full.contacts, run(1.25, 115, 100, 30).contacts);
  assert.equal(run(-0.8).contacts.length, 0);
  for (const muted of [run(1.25, 0), run(1.25, 115, 0)]) {
    assert.equal(muted.contacts.length, 0);
    assert.equal(muted.state.split.length(), 0);
    assert(muted.state.root.y < -0.15);
  }
});

test("deep twerk isolates the pelvis, stabilizes the head and returns accessories to their original transforms", () => {
  const scene = new Group();
  function joint(name, parent, x, y, z) {
    const b = new Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    return b;
  }
  const hips = joint("Hips", scene, 0, 0.818, 0.028);
  const spine = joint("Spine", hips, 0, 0.07, -0.045);
  const mid = joint("Spine1", spine, 0, 0.06, 0.018);
  const chest = joint("Spine2", mid, 0, 0.087, 0.003);
  const neck = joint("Neck", chest, 0, 0.277, 0.034);
  const head = joint("Head", neck, 0, 0.097, 0.033);
  const left = joint("LeftUpLeg", hips, 0.111, -0.016, -0.008);
  const knee = joint("LeftLeg", left, 0.016, -0.352, 0.028);
  const foot = joint("LeftFoot", knee, 0.056, -0.377, -0.026);
  const arm = joint("LeftArm", chest, 0.182, 0.19, 0.05);
  const elbow = joint("LeftForeArm", arm, 0.156, -0.155, 0.014);
  joint("LeftHand", elbow, 0.112, -0.111, 0.144);
  const salon = new Mesh(),
    drape = new Mesh();
  drape.morphTargetDictionary = { lap: 1 };
  drape.morphTargetInfluences = [0.82, 0];
  scene.add(salon, drape);
  const origin = foot.getWorldPosition(new Vector3());
  const rig = motionRig({ scene, height: 1.546, salon, drape });
  const state = simulation({ height: 1.546 }, motionDefaults, "Deep twerk");
  const samples = [];
  for (let i = 0; i < 300; i++) {
    state.advance(1 / 60);
    rig.apply(state);
    assert(origin.distanceTo(foot.getWorldPosition(new Vector3())) < 1e-6);
    assert.equal(salon.parent, head);
    assert.equal(drape.parent, spine);
    assert.equal(
      drape.morphTargetInfluences[1],
      state.pose.down * state.pose.depth,
    );
    if (i > 60) samples.push(hips.rotation.x);
  }
  assert(Math.max(...samples) - Math.min(...samples) > 0.4);
  assert(head.getWorldDirection(new Vector3()).z > 0.93);
  rig.reset();
  assert.equal(salon.parent, scene);
  assert.equal(drape.parent, scene);
  assert.deepEqual(drape.morphTargetInfluences, [0.82, 0]);
  scene.traverse((b) => assert.equal(b.quaternion.w, 1));
  assert.deepEqual(foot.getWorldPosition(new Vector3()), origin);
});

import { roundPortrait } from "./round-profile.js";
import { sculpt, smileWeights } from "./portrait.js";
import { layeredCuts, startCut } from "./pixie-cuts.js";
import { validPortrait } from "./portrait-panel.js";
import { backupEntry, upgradePortrait } from "./portrait-upgrade.js";

test("Round portrait keeps unrelated settings and copied presets independent", () => {
  const input = {
    ...initial,
    earrings: "none",
    portrait: {},
    adornments: {},
    weight: 1.45,
    stance: 0.79,
    layers: { top: "tank_top" },
    surface: { details: { Knees: 0.87 }, tone: "#dda788" },
    tissue: { Gravity: 0.74 },
    modifiers: { "hip/hip-scale-horiz": 0.63 },
    hairDesign: {},
    hairTint: "#ffffff",
    eyelashes: "eyelashes01",
    browShave: "none",
  };
  const saved = structuredClone(input);
  const changed = roundPortrait(input);
  assert.deepEqual(input, saved);
  assert.equal(changed.modifiers["hip/hip-scale-horiz"], 0.63);
  assert.equal(changed.surface.details.Knees, 0.87);
  assert.equal(changed.tissue.Gravity, 0.74);
  for (const k of [
    "age",
    "weight",
    "gender",
    "stance",
    "layers",
    "outfit",
    "shoes",
    "muscle",
  ])
    assert.deepEqual(changed[k], input[k]);
  const base = { ...input, hair: "none", eyes: "green" };
  const restored = unpack(preset(changed, "Portrait"), base).data;
  assert.deepEqual(restored.portrait, changed.portrait);
  assert.deepEqual(restored.adornments, changed.adornments);
  const params = buildParams(changed, catalog);
  assert(!("portrait" in params || "adornments" in params));
  assert.equal(params.eyes, "grey");
  assert.equal(params.eyebrows, "none");
  for (const id of Object.keys(layeredCuts)) {
    const a = {},
      b = {};
    startCut(a, id);
    startCut(b, id);
    a.hairDesign.spikes = -1;
    assert.notEqual(b.hairDesign.spikes, -1);
    assert(hasFringe(id));
  }
});
test("Portrait and accessory settings validate colors, known styles and bounds", () => {
  assert(
    validPortrait(
      { brows: 1, browColor: "#ac9988" },
      { ear: "hoop", frame: "oval", metal: "#435261" },
    ),
  );
  for (const value of [-1, 1.5, NaN, ".2", null])
    assert(!validPortrait({ smile: value }, {}));
  assert(!validPortrait({ browColor: "pink" }, {}));
  assert(!validPortrait({}, { chain: "other" }));
  assert(!validPortrait({}, { level: 2 }));
});
test("Soft facial fields are symmetric, smile-sensitive and localized above the shoulders", () => {
  const landmarks = {
    eye: [0.032, 1.52, 0.15],
    tip: [0, 1.495, 0.186],
    lip: [0, 1.46, 0.164],
    chin: [0, 1.438, 0.157],
    wing: [0.016, 1.48, 0.17],
  };
  const sample = (d, x = 0.041, y = 1.494, z = 0.165) => {
    const output = [x, y, z];
    sculpt(landmarks, d)(x, y, z, output);
    return output;
  };
  for (const anchor of [
    landmarks.eye,
    landmarks.tip,
    landmarks.lip,
    [0.032, 1.537, 0.15],
  ]) {
    assert.deepEqual(sample({ featureHeight: 0.5 }, ...anchor), anchor);
    for (const level of [0, 1]) {
      const dy = sample({ featureHeight: level }, ...anchor)[1] - anchor[1];
      assert(Math.abs(dy - (level - 0.5) * 0.022) < 1e-6);
    }
  }
  assert.deepEqual(
    sample({ featureHeight: 1 }, ...landmarks.chin),
    landmarks.chin,
  );
  const d = {
    smile: 0.85,
    cheekLift: 0.93,
    cheekPad: 0.45,
    lowerCheek: 0.7,
    chinPad: 0.6,
  };
  const [x, y, z] = sample(d);
  assert.deepEqual(sample(d, -0.041), [-x, y, z]);
  assert(y > sample({ ...d, smile: 0 })[1] + 0.003);
  assert.deepEqual(sample(d, 0.035, 1.2, 0.1), [0.035, 1.2, 0.1]);
  assert(smileWeights(d).mouthSmile > 0.8);
  assert.equal(smileWeights({}).jawOpen, 0);
});
test("Backup is independent and unrelated profiles are skipped", async () => {
  const entry = {
    title: "Sample",
    data: { modifiers: {}, surface: { seed: 42 } },
  };
  const backup = backupEntry(entry);
  entry.data.surface.seed = 12;
  assert.equal(backup.data.surface.seed, 42);
  const storage = {
    getItem: (k) => (k === "forma" ? JSON.stringify(entry) : null),
    setItem: () => assert.fail("Unexpected write"),
  };
  assert.equal(await upgradePortrait(storage, () => true), false);
});

import { clips, collections, sequence } from "./pole-moves.js";
import { poleStage } from "./pole-rig.js";

test("Pole library contains distinct loops with continuous endpoints and seekable secondary motion", () => {
  const names = Object.values(collections).flat();
  assert.equal(new Set(names).size, 24);
  assert.equal(
    new Set(names.map((name) => JSON.stringify(sequence(name, 0.32)))).size,
    24,
  );
  for (const mode of names) {
    const state = simulation(
      { height: 1.72, weight: 1.7 },
      motionDefaults,
      mode,
    );
    state.seek(0.39);
    const offsets = state.offsets.map((v) => v.clone());
    state.seek(0.98);
    state.seek(0.39);
    offsets.forEach((v, i) =>
      assert(v.distanceTo(state.offsets[i]) < 1e-6, mode),
    );
    assert(Math.abs(state.phase - 0.39) < 0.001);
    state.seek(0);
    const start = state.root.clone();
    state.advance(clips[mode].duration);
    assert(start.distanceTo(state.root) < 1e-6, mode);
  }
});

function poleTestHero(scale) {
  const scene = new Group(),
    stage = new Scene();
  stage.add(scene);
  function add(name, parent, x, y, z) {
    const b = new Bone();
    b.name = name;
    b.position.set(x, y, z).multiplyScalar(scale);
    parent.add(b);
    return b;
  }
  const hips = add("Hips", scene, 0, 0.818, 0.028);
  const spine = add("Spine", hips, 0, 0.07, -0.045);
  const mid = add("Spine1", spine, 0, 0.06, 0.018);
  const chest = add("Spine2", mid, 0, 0.087, 0.003);
  const neck = add("Neck", chest, 0, 0.277, 0.034);
  add("Head", neck, 0, 0.097, 0.033);
  for (const [side, k] of [
    ["Right", -1],
    ["Left", 1],
  ]) {
    const thigh = add(side + "UpLeg", hips, k * 0.111, -0.016, -0.008);
    const knee = add(side + "Leg", thigh, k * 0.016, -0.352, 0.028);
    add(side + "Foot", knee, k * 0.056, -0.377, -0.026);
    const arm = add(side + "Arm", chest, k * 0.182, 0.19, 0.05);
    const elbow = add(side + "ForeArm", arm, k * 0.156, -0.155, 0.014);
    add(side + "Hand", elbow, k * 0.112, -0.111, 0.144);
  }
  return { scene, height: 1.546 * scale };
}
import { Skeleton, SkinnedMesh } from "three";
import { contactProfile } from "./contact-profile.js";
import { motionContact } from "./motion-contact.js";
import { dancer } from "./disco-dance.js";
function fittedHero(size) {
  const hero = poleTestHero(1);
  const { scene, height } = hero;
  for (const side of ["Right", "Left"]) {
    const hand = scene.getObjectByName(side + "Hand");
    for (const [i, id] of ["Middle", "Pinky", "Index", "Thumb"].entries()) {
      let parent = hand;
      for (let n = 1; n <= 4; n++) {
        const finger = new Bone();
        finger.name = hand.name + id + n;
        finger.position.set(
          n === 1 ? [0, -0.025, 0.025, 0.04][i] : 0,
          0,
          n === 1 ? 0.078 : 0.02,
        );
        parent.add(finger);
        parent = finger;
      }
    }
  }
  scene.updateMatrixWorld(true);
  const bones = [];
  scene.traverse((b) => {
    if (b.isBone) bones.push(b);
  });
  const skeleton = new Skeleton(bones),
    geo = new BufferGeometry(),
    body = new SkinnedMesh(geo);
  const points = [],
    weights = [],
    indices = [];
  for (const name of ["RightUpLeg", "LeftArm", "Spine", "Hips"]) {
    const bone = scene.getObjectByName(name);
    const pos = bone.getWorldPosition(new Vector3());
    if (name === "Spine" || name === "Hips")
      pos.y = (name === "Spine" ? 0.58 : 0.492) * height;
    else pos.lerp(bone.children[0].getWorldPosition(new Vector3()), 0.5);
    for (let i = 0; i < 32; i++) {
      const r = (name === "LeftArm" ? 0.045 : 0.09) * size;
      points.push(
        pos.x + r * Math.sin(i * 0.3),
        pos.y,
        pos.z + r * Math.cos(i * 0.3),
      );
      indices.push(bones.indexOf(bone), 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
  }
  geo.setAttribute("position", new Float32BufferAttribute(points, 3));
  geo.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
  body.material.name = "Skin";
  body.castShadow = true;
  scene.add(body);
  body.bind(skeleton);
  hero.pose = () => {};
  return { hero, body, bones };
}
test("Contact fits shaped meshes, shares depth and skin deformation, and restores the bind state", () => {
  const { hero, body, bones } = fittedHero(1.7);
  const thin = contactProfile(fittedHero(0.8).hero);
  const fit = contactProfile(hero);
  assert(fit.radii[0] > thin.radii[0] && fit.radii[6] > thin.radii[6]);
  assert(fit.core[0].radius > thin.core[0].radius);
  const rig = motionRig(hero, true);
  const surface = motionSurface(hero, []);
  const attr = body.geometry.attributes.contactWeights;
  assert.equal(attr.getX(0), 1);
  assert.equal(attr.getW(32), 1);
  assert.equal(attr.getX(96), 0);
  const shader = () => ({
    uniforms: {},
    vertexShader: "#include <begin_vertex>\n#include <skinning_vertex>",
  });
  const color = shader(),
    depth = shader();
  body.material.onBeforeCompile(color);
  body.customDepthMaterial.onBeforeCompile(depth);
  assert.equal(color.vertexShader, depth.vertexShader);
  assert(
    color.vertexShader.indexOf("transformed+=inverse") >
      color.vertexShader.indexOf("#include <skinning_vertex>"),
  );
  assert.equal(color.uniforms.capsuleA, depth.uniforms.capsuleA);
  assert.equal(color.uniforms.lapPad, depth.uniforms.lapPad);
  assert.equal(color.uniforms.lapLoad, depth.uniforms.lapLoad);
  assert.equal(color.uniforms.supine, depth.uniforms.supine);
  const sim = simulation(
    { weight: 1.6, height: hero.height },
    motionDefaults,
    "Side lunge",
  );
  sim.seek(0);
  rig.apply(sim.sample);
  surface.setMotion(sim);
  assert(color.uniforms.poleRadius.value > 0);
  assert(color.uniforms.bendIn.value.some((v) => v.w > 0.12));
  surface.setMotion(
    simulation({ weight: 1.6, height: hero.height }, motionDefaults, "Sway"),
  );
  assert.equal(color.uniforms.poleRadius.value, 0);
  rig.reset();
  surface.dispose();
  assert(!body.geometry.hasAttribute("contactWeights"));
  assert(!body.customDepthMaterial);
  assert(bones.every((b) => b.quaternion.w === 1));
});
test("Body-aware motions keep plants fixed, loop without history, and maintain finger clearance", () => {
  for (const size of [0.8, 1.7]) {
    const { hero, bones } = fittedHero(size);
    const rig = motionRig(hero, true);
    const solver = motionContact(hero);
    const pos = (b) => b.getWorldPosition(new Vector3());
    for (const name of Object.keys(clips)) {
      let start;
      for (let i = 0; i <= 24; i++) {
        const p = sequence(name, i / 24, size - 1 > 0 ? 1 : 0);
        rig.apply(p);
        solver.update({ sample: p, offsets: [] });
        const frame = bones.map(pos);
        if (i === 0) start = frame;
        if (i === 24)
          frame.forEach((v, j) => assert(v.distanceTo(start[j]) < 1e-6, name));
        for (const [j, l] of p.legs.entries())
          if (l.floor) {
            const leg = rig.legs[j];
            assert(
              Math.abs(pos(leg.c).y - leg.sole - l.floor[1] * hero.height) <
                1e-5,
              name,
            );
          }
        for (const [j, a] of p.arms.entries())
          if (typeof a === "number") {
            const hand = rig.arms[j].c;
            const v = pos(hand.getObjectByName(hand.name + "Middle1"));
            assert(Math.hypot(v.x, v.z) > 0.014 * hero.height, name);
          }
      }
    }
    rig.reset();
    const dance = dancer(hero, { weight: size, stance: 0 }, motionDefaults);
    for (const beat of [15.9, 16, 16.4, 16.7, 17.3, 18, 85, 230, 231]) {
      dance.pose(danceFrame("Auto mix", beat), beat, true);
      assert(bones.every((b) => Number.isFinite(pos(b).length())));
    }
    dance.dispose();
    assert(bones.every((b) => b.quaternion.w === 1));
  }
});

test("Pole grips, foot plants, looping transforms and reset at two scales", () => {
  for (const scale of [0.92, 1.27]) {
    const hero = poleTestHero(scale),
      { scene } = hero,
      stage = scene.parent,
      rig = motionRig(hero, true);
    const release = poleStage(hero);
    assert.equal(stage.children.length, 2);
    const joints = [...rig.legs, ...rig.arms].flatMap((k) => [k.a, k.b, k.c]);
    for (const mode of Object.keys(clips)) {
      let start, prior;
      for (let n = 0; n <= 120; n++) {
        const p = sequence(mode, n / 120, scale > 1 ? 1 : 0);
        rig.apply(p);
        const targets = joints.map((b) => b.getWorldPosition(new Vector3()));
        if (n === 0) start = targets;
        if (n === 120)
          targets.forEach((v, i) =>
            assert(v.distanceTo(start[i]) < 1e-6, mode),
          );
        if (prior)
          targets.forEach((v, i) =>
            assert(
              v.distanceTo(prior[i]) < 0.105 * hero.height,
              mode + " " + joints[i].name + " " + n,
            ),
          );
        prior = targets;
        for (let i = 0; i < 2; i++) {
          if (typeof p.arms[i] === "number") {
            const v = rig.arms[i].tip();
            assert(
              Math.hypot(v.x, v.z) < 0.014 * hero.height,
              mode + " palm " + i + " " + n,
            );
          }
          if (p.legs[i].floor)
            assert(
              Math.abs(
                rig.legs[i].tip().y -
                  rig.legs[i].sole -
                  p.legs[i].floor[1] * hero.height,
              ) < 1e-5,
              mode,
            );
        }
      }
    }
    rig.reset();
    release();
    assert.equal(stage.children.length, 1);
    assert.equal(scene.position.length(), 0);
    scene.traverse((o) => assert.equal(o.quaternion.w, 1));
  }
});

import { liquidSuit, chestSupport } from "./intimates.js";
test("Liquid Gloss replaces conflicting layers, preserves shoes and restores custom finishes", () => {
  const base = {
    ...initial,
    weight: 1.68,
    breastFirmness: 0.2,
    layers: {},
    outfit: "lounge",
    shoes: "heels",
    shoeStyle: {
      heels: { type: 1, color: "#461a53", height: 9, pattern: "patent" },
    },
  };
  const data = structuredClone(base);
  wear(data, ["blushNightie", "lift", "thong", "doublebelt", "stay"]);
  wear(data, ["liquid"]);
  assert.deepEqual(data.layers.lingerie, { body: "liquid" });
  const params = buildParams(data, catalog);
  const fit = basicFit(data, params);
  assert(fit.removeTop && fit.removeBottom && !fit.matte);
  assert(!params.underwear && !fittedBrief(data, params));
  assert.equal(params.breastFirmness, base.breastFirmness);
  assert.equal(params.garmentStyles.heels.color, base.shoeStyle.heels.color);
  const finish = { color: "#102af2", shine: 0, tension: 1 };
  data.layers.finishes = { liquid: finish };
  assert.deepEqual(unpack(preset(data, "Gloss"), base).data, data);
  assert.equal(liquidSuit(data, params).shine, 0);
  data.layers.hidebody = true;
  assert.equal(liquidSuit(data, params), undefined);
  wear(data, ["lift"]);
  assert(!liquidSuit(data));
  assert(buildParams(data, catalog).breastFirmness > base.breastFirmness);
  wear(data, ["liquid"]);
  assert.equal(liquidSuit(data).color, finish.color);
  finish.tension = 3;
  assert.throws(() => unpack(preset(data, "Gloss"), base));
});
test("stretch suit increases free travel only at chest and respects region mute", () => {
  const preview = (freeChest, Chest = 100) =>
    simulation(
      { height: 1.65, weight: 1.2, freeChest },
      { ...motionDefaults, Chest },
      "Hop",
    );
  const regular = preview(false),
    loose = preview(true),
    off = preview(true, 0);
  let normal = 0,
    free = 0;
  for (let i = 0; i < 160; i++) {
    for (const s of [regular, loose, off]) s.advance(1 / 60);
    assert.equal(off.offsets[1].length(), 0);
    normal += regular.offsets[1].lengthSq();
    free += loose.offsets[1].lengthSq();
    regular.offsets.forEach((v, i) => {
      if (i !== 1) assert.deepEqual(loose.offsets[i], v);
    });
  }
  assert(free > normal);
});
test("four new makeup palettes have distinct lipstick and shadow with full gloss", () => {
  const looks = ["The Escort", "The Stripper", "Go-go Dancer", "OnlyFans"].map(
    recipe,
  );
  for (const style of looks) assert.equal(style.Gloss, 1);
  for (const key of ["LipstickColor", "ShadowColor"])
    assert.equal(new Set(looks.map((style) => style[key])).size, 4);
});

import { splitSuit, plungeEdge, toeUV } from "./liquid.js";
test("collar cuts share normalized joints on both sides without losing triangle area", () => {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute(
      [-0.05, 0.7, 0, 0.05, 0.7, 0, 0.05, 0.9, 0, -0.05, 0.9, 0],
      3,
    ),
  );
  g.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(
      [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      4,
    ),
  );
  g.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(
      [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      4,
    ),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const bones = [
    "Neck",
    "Spine",
    "LeftHand",
    "LeftForeArm",
    "LeftFoot",
    "RightHand",
    "RightForeArm",
    "RightFoot",
  ].map((name) => {
    const b = new Bone();
    b.name = name;
    return b;
  });
  bones[0].position.y = 0.791;
  const { skin, fabric } = splitSuit(
    { geometry: g, skeleton: { bones }, worldToLocal: (v) => v },
    1,
    blendWeights,
  );
  const { position, skinWeight } = g.attributes;
  assert.equal(position.count, 7);
  for (let i = 4; i < 7; i++) {
    assert(skin.includes(i) && fabric.includes(i));
    assert(Math.abs(position.getY(i) - 0.8) < 1e-6);
    assert(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-6);
  }
  for (const indices of [skin, fabric]) {
    let area = 0;
    for (let k = 0; k < indices.length; k += 3) {
      const [a, b, c] = indices
        .slice(k, k + 3)
        .map((i) => new Vector3().fromBufferAttribute(position, i));
      const normal = b.sub(a).cross(c.sub(a));
      assert(normal.z > 0);
      area += normal.z / 2;
    }
    assert(Math.abs(area - 0.01) < 1e-6);
  }
});

test("Facial contour cards are opt-in, searchable, composable and save as ordinary sliders", () => {
  const base = {
    ...initial,
    modifiers: { "jaw/jaw-width": 0.21 },
    eyes: "blue",
    hair: "none",
    portrait: {
      smile: 0.24,
      partLips: 0.15,
      cheekPad: 0.4,
      browColor: "#563623",
    },
    surface: {},
    outfit: "lounge",
    weight: 1.3,
  };
  const sections = ["Eyes", "Nose", "Mouth", "Jaw"];
  const select = (data, key, index = 1) =>
    applyFeature(key, choices(key)[index], data, catalog);
  const id = (data, key) =>
    selectedFeature(
      choices(key),
      groups[key].slice(1).map((d) => featureField(d, data, catalog, base)),
      data,
    );
  const data = structuredClone(base);
  for (const key of sections) {
    const [neutral, shape, next] = choices(key);
    assert.equal(neutral.id, "pick-" + key + "0");
    assert.equal(next.id, "pick-" + key + "1");
    assert.equal(id(data, key), neutral.id);
    assert(
      toolIndex().some(
        (t) =>
          t.title === shape.name && t.tab === key && t.action === "presets",
      ),
    );
    select(data, key);
    assert.equal(id(data, key), shape.id);
    for (const [k, v] of Object.entries(shape.contours))
      assert.equal(data.portrait[k], v);
    for (const [k, v] of Object.entries(shape.detail))
      assert.equal(data.modifiers[k], v);
    assert.deepEqual(unpack(preset(data, "Contour"), base).data, data);
  }
  const other = structuredClone(base);
  for (const key of sections.slice().reverse()) select(other, key);
  assert.deepEqual(data, other);
  for (const [k, v] of Object.entries(base)) {
    if (k === "portrait" || k === "modifiers") {
      for (const [field, value] of Object.entries(v))
        assert.equal(data[k][field], value);
    } else assert.deepEqual(data[k], v);
  }
  data.portrait.lidRoll = 0.1;
  assert.equal(id(data, "Eyes"), undefined);
  select(data, "Eyes", 0);
  assert.equal(data.portrait.lidRoll, 0.1);
  assert.equal(data.portrait.lidShelf, undefined);
  assert.equal(data.modifiers["forma/6-6-Right"], undefined);
  assert.equal(id(data, "Nose"), choices("Nose")[1].id);
  assert.equal(id(data, "Mouth"), choices("Mouth")[1].id);
  data.portrait.chinFold = 0.4;
  assert.equal(id(data, "Jaw"), undefined);
  select(data, "Jaw", 0);
  assert.equal(data.portrait.chinFold, 0.4);
  assert.equal(data.portrait.chinDrape, undefined);
  const legacy = structuredClone(base);
  legacy.portrait.lowerLid = 0.5;
  select(legacy, "Eyes", 2);
  assert.equal(legacy.portrait.lowerLid, 0.5);
});

test("New contour controls displace the intended landmarks and leave the eyeball round", () => {
  const landmarks = {
    eye: [0.032, 1.52, 0.15],
    tip: [0, 1.495, 0.186],
    lip: [0, 1.46, 0.164],
    chin: [0, 1.438, 0.157],
    wing: [0.016, 1.48, 0.17],
  };
  for (const [key, point, axis, sign] of [
    ["lidRoll", [0.032, 1.534, 0.15], 2, 1],
    ["lidShelf", [0.032, 1.52, 0.15], 1, 1],
    ["rimCover", [0.009, 1.495, 0.176], 1, -1],
    ["lipTaper", [0.02, 1.464, 0.164], 1, -1],
    ["chinDrape", landmarks.chin, 1, -1],
    ["chinFold", [0, 1.43, 0.154], 2, -1],
  ]) {
    const at = (value, globe = false) => {
      const result = [...point];
      sculpt(landmarks, { [key]: value })(...point, result, globe);
      return result;
    };
    assert(validPortrait({ [key]: 1 }, {}));
    assert(!validPortrait({ [key]: 1.01 }, {}));
    assert.deepEqual(at(0), point);
    assert(sign * (at(1)[axis] - point[axis]) > 0.0005, key);
    if (key.startsWith("lid")) assert.deepEqual(at(1, true), point);
  }
});

test("Soft U chin rises symmetrically towards both cheeks and leaves the lips and neck fixed", () => {
  const landmarks = {
    eye: [0.032, 0.082, 0],
    tip: [0, 0.055, 0.03],
    lip: [0, 0.03, 0],
    chin: [0, 0, 0],
    wing: [0.016, 0.05, 0.02],
  };
  const shape = sculpt(landmarks, { chinFold: 1, chinDrape: 1 });
  const offset = (x, y, z) => {
    const out = [0, 0, 0];
    shape(x, y, z, out);
    return out;
  };
  for (const point of [
    landmarks.lip,
    [0, 0.021, 0],
    [0, -0.05, -0.035],
    [0.06, 0, 0],
  ])
    assert.deepEqual(offset(...point), [0, 0, 0]);
  const left = offset(-0.03, 0.011, -0.01);
  assert.deepEqual(left, offset(0.03, 0.011, -0.01));
  assert(left[2] < 0);
  assert(offset(0, 0.011, -0.01)[2] > 0);
});

test("Chin cleft at zero stays smooth with full jowls and chin roundness", () => {
  const d = {
    ...initial,
    modifiers: {},
    portrait: {},
    tissue: {
      "Jowl fullness": 1,
      "Jowl sag": 0.99,
      "Chin roundness": 1,
      "Double chin": 1,
      "Under-chin fullness": 0.95,
    },
  };
  applyFeature("Jaw", choices("Jaw")[1], d, catalog);
  const key = "chin/chin-cleft";
  assert.equal(d.modifiers[key], -1);
  assert.equal(buildParams(d, catalog).modifiers[key], undefined);
  assert.equal(d.modifiers[key], -1);
  const tissue = deformation(d.tissue);
  const marks = {
    eye: [0.032, 0.956, 0.07],
    lip: [0, 0.904, 0.08],
    chin: [0, 0.874, 0.076],
    tip: [0, 0.93, 0.1],
    wing: [0.02, 0.92, 0.09],
  };
  const at = (x, cleft) => {
    const point = [x, ...marks.chin.slice(1)],
      out = [...point];
    sculpt(marks, d.portrait, { ...d, modifiers: { [key]: cleft } })(
      ...point,
      out,
    );
    tissue.apply(...point, 1, out);
    return out;
  };
  const center = at(0, -1),
    side = at(0.006, -1);
  assert(center[2] > side[2]);
  assert(center[1] <= side[1]);
  assert.deepEqual(side.slice(1), at(-0.006, -1).slice(1));
  assert(at(0, 1)[2] < at(0.006, 1)[2]);
  assert(at(0, -1)[2] > at(0, 0)[2] && at(0, 0)[2] > at(0, 1)[2]);
});

test("Chin U-shape raises the sides independently of the fold and center cleft", () => {
  const marks = {
    eye: [0.032, 0.082, 0],
    lip: [0, 0.03, 0],
    chin: [0, 0, 0],
    tip: [0, 0.055, 0.03],
    wing: [0.016, 0.05, 0.02],
  };
  const at = (x, y) => {
    const out = [0, 0, 0];
    sculpt(marks, { chinCurve: 1 })(x, y, 0, out);
    return out;
  };
  assert(at(0, 0)[1] < -0.002);
  assert(at(0.03, 0.009)[1] > 0.0003);
  assert.deepEqual(at(0, 0.025), [0, 0, 0]);
  assert.deepEqual(at(0, -0.05), [0, 0, 0]);
  assert(validPortrait({ chinCurve: 1 }, {}));
  assert(!validPortrait({ chinCurve: -0.1 }, {}));
  assert(
    toolIndex().some((t) => t.tab === "Jaw" && t.title === "Chin U-shape"),
  );
});

import { analyzeSong } from "./disco-track.js";
import { danceFrame, routine, floorMoves, autoMoves } from "./disco-dance.js";

test("Disco detects tempo and beat offset without assuming 120 BPM", () => {
  const rate = 11000;
  for (const bpm of [72, 112, 120, 128, 145, 180]) {
    const period = 60 / bpm;
    const song = Float32Array.from({ length: rate * 20 }, (_, i) => {
      const time = i / rate;
      return time < 0.12
        ? 0
        : Math.sin(2 * Math.PI * 80 * time) *
            Math.exp(-34 * ((time - 0.12) % period));
    });
    const scan = analyzeSong(song, rate);
    assert(Math.abs(scan.bpm - bpm) < 0.1, JSON.stringify([bpm, scan.bpm]));
    assert(Math.abs(scan.offset - 0.12) < 0.02);
    assert(scan.levels.every((v) => v >= 0 && v <= 1));
  }
  assert.equal(analyzeSong(new Float32Array(50000), rate).bpm, null);
  assert.equal(analyzeSong(new Float32Array(50), rate).bpm, null);
});

test("Dance mixes cover the entire library, repeat and seek by song beat", async () => {
  const { clips } = await import("./pole-moves.js");
  assert.deepEqual([...routine].sort(), Object.keys(clips).sort());
  assert.deepEqual([...autoMoves].sort(), [...floorMoves, ...routine].sort());
  for (const [choice, moves, count] of [
    ["Auto mix", autoMoves, 16],
    ["Pole mix", routine, 16],
    ["Floor mix", floorMoves, 8],
  ]) {
    for (const [i, name] of moves.entries()) {
      const start = i * count;
      assert.equal(danceFrame(choice, start).name, name);
      assert.equal(danceFrame(choice, start + count - 0.01).name, name);
      assert.equal(danceFrame(choice, start).seconds, 0);
      assert.deepEqual(danceFrame(choice, start + 2), danceFrame(name, 2));
      assert.equal(danceFrame(name, 871.2).name, name);
      assert(Number.isFinite(danceFrame(name, 871.2).seconds));
    }
    assert.deepEqual(
      danceFrame(choice, count * moves.length),
      danceFrame(choice, 0),
    );
  }
});

import { scanMusic } from "./music-library.js";
test("Music library scans subfolders in natural order and only reads names", async () => {
  const file = (name) => ({
    name,
    kind: "file",
    getFile() {
      throw Error("unexpected audio read");
    },
  });
  const folder = (name, entries) => ({
    name,
    kind: "directory",
    async *values() {
      yield* entries;
    },
  });
  const dir = folder("Music", [
    file("Track 11.MP3"),
    file("Track 2.mp3"),
    file("cover.jpg"),
    folder("Mixes", [
      file("Track 2.mp3"),
      file("Remix.ogg"),
      file("not.wav.exe"),
    ]),
    {
      name: "Offline",
      kind: "directory",
      values() {
        throw Error("drive disconnected");
      },
    },
    file("song.flac"),
  ]);
  const { tracks, skipped } = await scanMusic(dir);
  assert.equal(skipped, 1);
  assert.deepEqual(
    tracks.map((t) => t.path + t.name),
    [
      "song.flac",
      "Track 2.mp3",
      "Track 11.MP3",
      "Mixes/Remix.ogg",
      "Mixes/Track 2.mp3",
    ],
  );
  assert.deepEqual((await scanMusic(dir, () => true)).tracks, []);
});

test("A low abdominal fold stays on the pelvis and off the pole through spins and inversions", () => {
  const { hero, body } = fittedHero(1.65);
  const h = hero.height,
    geo = body.geometry;
  const { position, skinIndex, skinWeight } = geo.attributes;
  // Start with the low fold assigned to the thigh just like the source rig.
  position.setXYZ(0, 0, 0.401 * h, 0.288 * h);
  const rig = motionRig(hero, true);
  const surface = motionSurface(hero, []);
  assert.equal(geo.attributes.contactWeights.getX(0), 0);
  assert.equal(geo.attributes.contactWeights.getX(4), 1);
  for (const name of Object.keys(clips)) {
    for (let j = 0; j < 8; j++) {
      const pose = sequence(name, j / 8, 1);
      rig.apply(pose);
      hero.scene.updateMatrixWorld(true);
      const v = new Vector3().fromBufferAttribute(position, 0);
      body.applyBoneTransform(0, v).applyMatrix4(body.matrixWorld);
      assert(Math.hypot(v.x, v.z) > 0.014 * h, name);
      assert(v.dot(contactProfile(hero).normal) > 0.014 * h, name);
    }
  }
  surface.dispose();
  rig.reset();
  assert.equal(geo.attributes.skinIndex, skinIndex);
  assert.equal(geo.attributes.skinWeight, skinWeight);
});
test("Liquid Gloss validates its cut, keeps both sleeve options and saves transparency", () => {
  const base = { ...initial, layers: {}, outfit: "none", shoes: "none" };
  const data = structuredClone(base);
  wear(data, ["liquid"]);
  for (const cut of ["strapless", "long sleeves"]) {
    data.layers.finishes = { liquid: { cut, opacity: 0.24 } };
    const item = liquidSuit(unpack(preset(data, "Test"), base).data);
    assert.equal(item.cut, cut);
    assert.equal(item.opacity, 0.24);
  }
  data.layers.finishes.liquid.cut = "invalid";
  assert.throws(() => unpack(preset(data, "Test"), base));
});
test("Strapless panels exclude the upper arm and keep the bust", () => {
  function panels(cut) {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(
        [
          0.03, 0.7, 0.12, 0.05, 0.7, 0.12, 0.06, 0.69, 0.12, 0.17, 0.695, 0,
          0.18, 0.7, 0, 0.17, 0.7, 0.01,
        ],
        3,
      ),
    );
    geometry.setAttribute(
      "skinIndex",
      new Uint16BufferAttribute(
        [1, 1, 1, 2, 2, 2].flatMap((i) => [i, 0, 0, 0]),
        4,
      ),
    );
    geometry.setAttribute(
      "skinWeight",
      new Float32BufferAttribute(Array(6).fill([1, 0, 0, 0]).flat(), 4),
    );
    geometry.setIndex([0, 1, 2, 3, 4, 5]);
    const bones = [
      "Neck",
      "Spine2",
      "LeftArm",
      "LeftHand",
      "LeftForeArm",
      "LeftFoot",
      "RightHand",
      "RightForeArm",
      "RightFoot",
    ].map((name) => Object.assign(new Bone(), { name }));
    bones[0].position.y = 0.85;
    return splitSuit(
      { geometry, skeleton: { bones }, worldToLocal: (v) => v },
      1,
      blendWeights,
      cut,
    );
  }
  assert.deepEqual(panels("strapless"), { skin: [3, 4, 5], fabric: [0, 1, 2] });
  assert.equal(panels("long sleeves").fabric.length, 6);
});
test("Liquid Gloss keeps cut, foot and support choices independent of body edits", () => {
  const base = {
    ...initial,
    modifiers: { "breast/breast-dist": 0.15 },
    layers: {},
    outfit: "none",
    weight: 0.6,
    shoes: "none",
    breastSize: 0.5,
    breastFirmness: 0.38,
  };
  const data = structuredClone(base);
  wear(data, ["liquid"]);
  const { cut, feet, bra } = liquidSuit(data);
  assert.deepEqual([cut, feet, bra], ["plunge", "footed", "braless"]);
  for (const size of [0.15, 0.75, 3]) {
    data.breastSize = size;
    const fits = [];
    for (const bra of ["braless", "bra", "push-up"]) {
      data.layers.finishes = {
        liquid: { cut, feet: bra === "bra" ? "ankle" : "footed", bra },
      };
      const saved = unpack(preset(data, "Suit"), base).data;
      const params = buildParams(saved, catalog);
      assert.deepEqual(saved, data);
      assert.equal(data.breastFirmness, base.breastFirmness);
      assert.deepEqual(data.modifiers, base.modifiers);
      const support = chestSupport(saved, params);
      const sim = simulation(
        {
          height: 1.65,
          weight: 1.2,
          freeChest: true,
          chestSupport: support,
          breastSize: size,
        },
        motionDefaults,
        "Hop",
      );
      let energy = 0;
      for (let i = 0; i < 160; i++) {
        sim.advance(1 / 60);
        energy += sim.offsets[1].lengthSq();
      }
      fits.push([
        params.breastFirmness,
        params.modifiers["breast/breast-trans"] ?? 0,
        -params.modifiers["breast/breast-dist"],
        -energy,
      ]);
    }
    for (let i = 0; i < 4; i++)
      assert(fits[0][i] < fits[1][i] && fits[1][i] < fits[2][i]);
  }
  for (const key of ["bra", "feet", "cut"]) {
    data.layers.finishes = { liquid: { [key]: "invalid" } };
    assert.throws(() => unpack(preset(data, "Invalid"), base));
  }
});
test("Plunge curves around paired landmarks and returns to the side hem", () => {
  const edge = (x, y) => plungeEdge((779.33 + x) / 2048, y / 2048, 0.02);
  assert(edge(0, 619) < 0 && edge(0, 745) > 0);
  for (const x of [-113, 113]) assert(edge(x, 619) > 0 && edge(x, 560) < 0);
  assert.equal(edge(290, 620), 0.02);
});
test("Toe binding is local to each foot, leaving the skin UVs intact", () => {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute(
      [
        0.1, 0.012, 0.12, 0.1, 0.012, 0.091, 0.1, 0.7, 0.1, -0.1, 0.01, 0.078,
        -0.1, 0.01, 0.049, -0.1, 0.68, 0.07,
      ],
      3,
    ),
  );
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const uv = toeUV(g, 1, [0.12, 0.078]);
  assert(!g.attributes.uv);
  for (const i of [1, 4]) assert(Math.abs(uv.getX(i) - 0.5) < 0.0001);
  for (const i of [2, 5]) assert.equal(uv.getX(i), 0);
});

import { poses, poseModel, poseDrive } from "./studio-poses.js";

test("Studio poses are reversible across builds and keep the preview skeleton intact", () => {
  assert.equal(new Set(poses.map((p) => p.id)).size, poses.length);
  for (const weight of [0.7, 1.75]) {
    const { hero, body, bones } = fittedHero(weight);
    const data = { weight, stance: 0.81 };
    const original = structuredClone(data);
    const calls = [];
    hero.pose = (amount) => calls.push(amount);
    const at = (b) =>
      hero.scene.getObjectByName(b).getWorldPosition(new Vector3());
    const snapshot = () =>
      bones.map((b) => [...b.position.toArray(), ...b.quaternion.toArray()]);
    const before = snapshot(),
      root = hero.scene.position.clone();
    const indices = body.geometry.attributes.skinIndex;
    const distance = at("RightUpLeg").distanceTo(at("RightLeg"));
    for (const pose of poses.filter((p) => p.apply)) {
      const view = poseModel(hero, pose, data);
      assert.equal(calls.at(-1), 0);
      assert.equal(body.geometry.attributes.skinIndex, indices);
      const [center, dir, dist] = view.frame({ aspect: 0.8, fov: 25 });
      assert(
        [...center.toArray(), ...dir.toArray(), dist].every(Number.isFinite),
      );
      assert(dist > 0);
      assert(
        Math.abs(at("RightUpLeg").distanceTo(at("RightLeg")) - distance) < 1e-6,
      );
      const posed = snapshot();
      assert.notDeepEqual(posed, before);
      if (pose.id === "back") {
        assert(at("Head").z < at("Hips").z - 0.4);
        assert(at("RightLeg").y > at("Hips").y + 0.1);
        assert(at("LeftLeg").x - at("RightLeg").x > 0.5);
      }
      if (pose.id === "four") {
        assert(at("Head").z > at("Hips").z + 0.4);
        assert(at("RightLeg").y < at("Hips").y - 0.2);
        assert(Math.abs(at("RightHand").y - at("RightLeg").y) < 0.11);
      }
      if (pose.id === "reach") assert(at("LeftHand").y > at("Head").y);
      view.portrait(() => assert.deepEqual(snapshot(), before));
      assert.deepEqual(snapshot(), posed);
      const time = view.animate(0.28, 100, 115);
      const moving = snapshot();
      assert.notDeepEqual(moving, posed);
      assert(moving.flat().every(Number.isFinite));
      assert(
        Math.abs(at("RightUpLeg").distanceTo(at("RightLeg")) - distance) < 1e-6,
      );
      view.animate(0, 100, 115, time);
      assert.deepEqual(snapshot(), moving);
      view.reset();
      assert.deepEqual(snapshot(), before);
      assert.deepEqual(root, hero.scene.position);
      assert.equal(body.geometry.attributes.contactWeights, undefined);
      assert.equal(calls.at(-1), data.stance);
      assert.deepEqual(data, original);
    }
  }
});

test("Floor poses use stance width and keep measured focus points in world space", () => {
  const { hero } = fittedHero(1.6);
  hero.moundTarget = () => new Vector3(1, 2, 3);
  for (const pose of poses.filter((p) => ["back", "four"].includes(p.id))) {
    const span = [0, 1].map((stance) => {
      const view = poseModel(hero, pose, { weight: 1.6, stance });
      const [target] = view.focus(
        "mound",
        hero.moundTarget(),
        new Vector3(1, 0, 0),
        1,
      );
      assert.deepEqual(target, hero.moundTarget());
      const knee = hero.scene
        .getObjectByName("LeftLeg")
        .getWorldPosition(new Vector3());
      view.reset();
      return knee.x;
    });
    assert(span[1] > span[0]);
  }
});

import {
  pelvicContact,
  supportWeights,
  upperMoundSize,
} from "./pelvic-contact.js";

function padSample(tissue, depth = 0.056, spread = 0, weight = 1.8, h = 1) {
  const point = (s, y, z, t) => ({
    p: new Vector3(s, y, z).multiplyScalar(h),
    spread: s,
    depth: t,
    fade: 1,
  });
  const q = point(
    spread,
    0.401,
    0.15 - (depth - 0.03) * (0.105 / 0.073),
    depth,
  );
  const sample = [
    point(0, 0.409, 0.15, 0.03),
    point(0, 0.432, 0.11, 0.068),
    point(0, 0.45, 0.045, 0.103),
    point(0.046, 0.419, 0.1, 0.073),
  ];
  const shape = pelvicContact(
    sample,
    h,
    { weight, tissue },
    Math.max(0, weight - 0.8),
  );
  shape?.(q);
  return q.p.divideScalar(h);
}

test("full pads round independently without stacking their peaks into a spike", () => {
  for (const [name, t, other] of [
    ["Mons fullness", 0.056, 0.089],
    ["Lower mound fullness", 0.089, 0.056],
  ]) {
    const path = Array.from(
      { length: 21 },
      (_, i) => padSample({ [name]: i / 20 }, t).y,
    );
    for (let i = 1; i < path.length; i++) {
      assert(path[i] < path[i - 1]);
      assert(path[i - 1] - path[i] < 0.002);
    }
    const gain = path[0] - path.at(-1);
    assert(gain > 0.01);
    assert(
      Math.abs(
        padSample({ [name]: 1 }, other).y - padSample({ [name]: 0 }, other).y,
      ) <
        gain * 0.2,
    );
  }
  const max = {
    "Mons fullness": 1,
    "Lower mound fullness": 1,
    "Mons projection": 1,
    "Lower mound projection": 1,
  };
  let prev = padSample(max, 0.036);
  for (let k = 37; k <= 99; k++) {
    const q = padSample(max, k / 1000);
    assert(q.y > 0.37 && q.y < 0.42);
    assert(q.z < prev.z && q.distanceTo(prev) < 0.004);
    prev = q;
  }
});

test("pelvic contact shares pressure across the shoulders and preserves boundaries", () => {
  const full = { "Mons fullness": 1, "Mons width": 1, "Upper inner thighs": 1 };
  const left = padSample(full, 0.056, -0.02);
  const right = padSample(full, 0.056, 0.02);
  assert(left.clone().setX(-left.x).distanceTo(right) < 1e-9);
  assert(right.distanceTo(padSample(full, 0.056, 0.02, 1.8, 1.92)) < 1e-9);
  assert(right.y > padSample(full).y);
  assert(right.y < padSample({ ...full, "Mons width": 0 }, 0.056, 0.02).y);
  assert(padSample(full).y > padSample({ ...full, "Upper inner thighs": 0 }).y);
  assert.equal(padSample(full, 0.12).y, 0.401);
  assert.equal(padSample(full, 0.056, 0.071).y, 0.401);
  assert.equal(padSample(full, 0.056, 0, 0.55).y, 0.401);
  assert.equal(pelvicContact([], 1, { weight: 1.8 }, 1), undefined);
});

test("the apron stays with the hips while the outer thigh keeps its leg weights", () => {
  const joints = [0, 1, -1, 0, 0];
  const sample = (spread) => {
    const q = {
      spread,
      r: new Vector3(0, -0.04, 0.085),
      weights: [
        [1, 0.6],
        [2, 0.2],
        [3, 0.15],
        [4, 0.05],
      ],
    };
    supportWeights(q, joints, 0, 1);
    assert(q.weights.length <= 4);
    assert(Math.abs(q.weights.reduce((n, [, w]) => n + w, 0) - 1) < 1e-8);
    return new Map(q.weights);
  };
  assert(Math.abs(sample(0).get(0) - 0.8) < 1e-6);
  assert(sample(0.044).get(0) > 0 && sample(0.044).get(0) < 0.8);
  assert.equal(sample(0.14).get(1), 0.6);
});

test("upper mound size reduces the finished profile without changing the original maximum", () => {
  const tissue = {
    "Mons fullness": 0.57,
    "Mons width": 0.8,
    "Mons projection": 0.62,
    "Lower mound fullness": 0.17,
    "Lower mound width": 0.5,
    "Lower mound projection": 0.53,
  };
  const original = { weight: 1.78, tissue };
  assert.equal(upperMoundSize(original, 1), undefined);
  const resized = (size) =>
    upperMoundSize(
      { ...original, tissue: { ...tissue, "Upper mound size": size } },
      1,
    );
  assert.equal(resized(1), undefined);
  function delta(size, t = 0.056, x = 0, h = 1) {
    const q = { depth: t, spread: x, fade: 1, p: new Vector3() };
    resized(size)?.(q, h);
    return q.p.divideScalar(h);
  }
  const min = delta(0);
  assert(min.y > 0.02 && min.z < -0.005);
  assert.equal(min.x, 0);
  for (let i = 0; i <= 100; i++) {
    const v = delta(i / 100);
    assert(v.distanceTo(min.clone().multiplyScalar(1 - i / 100)) < 1e-9);
  }
  assert(
    delta(0.25, 0.048, -0.016, 1.7).distanceTo(delta(0.25, 0.048, 0.016)) <
      1e-9,
  );
  // Blend through the junction to avoid a ledge and stop before the perineum.
  assert(delta(0, 0.089).length() < min.length() * 0.7);
  assert(delta(0, 0.102).length() < min.length() * 0.2);
  for (const t of [0.002, 0.111, 0.134, undefined]) {
    const q = { depth: t, spread: 0, fade: 1, p: new Vector3() };
    resized(0)(q, 1);
    assert.equal(q.p.length(), 0);
  }
  assert.equal(delta(0, 0.055, 0.065).length(), 0);
});

test("upper mound size survives save and only opts into fitted briefs when reduced", () => {
  const base = { ...initial, weight: 0.5, tissue: {} };
  const params = { bottom: "bikini_bottom" };
  for (const size of [1, 0.75, 0]) {
    const edited = { ...base, tissue: { "Upper mound size": size } };
    const saved = unpack(preset(edited, "Upper"), base).data;
    assert.deepEqual(saved, edited);
    assert.equal(Boolean(fittedBrief(saved, params)), size < 1);
  }
});

import { vintagePanel } from "./fabric.js";
test("vintage hosiery starts alone and fits independent bra and brief choices", () => {
  const base = {
    ...initial,
    weight: 1.65,
    outfit: "office",
    layers: {},
    shoes: "heels",
    breastFirmness: 0.21,
  };
  const data = structuredClone(base);
  wear(data, ["liquid"]);
  wear(data, ["vintage"]);
  assert.deepEqual(data.layers.lingerie, { hose: "vintage" });
  const params = buildParams(data, catalog);
  const fit = basicFit(data, params);
  assert(fit.removeTop && fit.removeBottom && fit.matte);
  assert(!params.underwear && !fittedBrief(data, params));
  assert.equal(params.shoes, "heels");
  assert.deepEqual(basePieces(data), {});
  assert.equal(params.breastFirmness, base.breastFirmness);
  wear(data, ["thong"]);
  assert.equal(fittedBrief(data, buildParams(data, catalog)).id, "thong");
  assert(basicFit(data, buildParams(data, catalog)).removeTop);
  wear(data, ["softcup"]);
  const layered = buildParams(data, catalog);
  assert(!basicFit(data, layered).removeTop);
  assert(layered.breastFirmness > base.breastFirmness);
  assert.equal(selection(data, "hose").id, "vintage");
  delete data.layers.lingerie.brief;
  assert(basicFit(data, buildParams(data, catalog)).removeBottom);
  assert.equal(selection(data, "bra").id, "softcup");
  wear(data, ["liquid"]);
  assert.deepEqual(data.layers.lingerie, { body: "liquid" });
});
test("stocking and insert dyes round-trip and reject out-of-range finishes", () => {
  const base = { ...initial, outfit: "none", layers: {} };
  const data = structuredClone(base);
  wear(data, ["vintage"]);
  const finish = {
    color: "#998866",
    opacity: 0,
    gussetColor: "#221144",
    gussetOpacity: 1,
  };
  data.layers.finishes = { vintage: finish };
  wear(data, ["stay"]);
  wear(data, ["vintage"]);
  assert.deepEqual(unpack(preset(data, "Nylon"), base).data, data);
  for (const bad of [
    { gussetOpacity: -0.01 },
    { gussetOpacity: 1.01 },
    { gussetColor: "beige" },
  ]) {
    data.layers.finishes.vintage = { ...finish, ...bad };
    assert.throws(() => unpack(preset(data, "Nylon"), base));
  }
});
test("vintage panels place the insert between thighs and run from high waist to toe", () => {
  assert.equal(vintagePanel(0.08, 0.12, 0, 0.64), undefined);
  assert.equal(vintagePanel(0.08, 0.11, 0, 0.63), "waist");
  assert.equal(vintagePanel(0.06, 0.035, 0.09, 0.55), "reinforced");
  assert.equal(vintagePanel(0.004, -0.058, 0.031, 0.46, 0), "gusset");
  for (const leg of [-0.85, 0.85])
    assert.notEqual(vintagePanel(0.004, -0.058, 0.031, 0.46, leg), "gusset");
  assert.equal(vintagePanel(0.07, -0.33, 0, 0.19), "leg");
  assert.equal(vintagePanel(0.07, -0.49, 0.09, 0.03), "toe");
});
test("heavier builds pad the seat and hamstring without widening the center", () => {
  const depth = (mass, x, y) =>
    profile(
      thighFolds({ ...defaults, apronFold: 0 }, mass, 0.75),
      x,
      y,
      -0.06,
      -0.08,
    )[1];
  for (const y of [-0.035, -0.115]) {
    assert(depth(1.8, 0.06, y) < depth(0.65, 0.06, y) - 0.005);
    assert.equal(depth(1.8, 0, y), depth(0.65, 0, y));
  }
});

import { ageLook } from "./aging.js";
test("Aging is reversible at 50 and does not overwrite hair, skin or body settings", () => {
  const saved = {
    age: 0.42,
    weight: 1.68,
    hairTint: "#261902",
    hairDesign: { gray: 0.35 },
    portrait: { featureHeight: 0.75 },
    surface: { details: { "Age spots": 0.3 } },
    tissue: { Firmness: 0.48 },
  };
  const original = structuredClone(saved);
  const low = ageLook({ ...saved, aging: 0.01 }),
    high = ageLook({ ...saved, aging: 1 });
  assert(high.surface.details["Age spots"] > low.surface.details["Age spots"]);
  assert(high.hairDesign.gray > low.hairDesign.gray);
  assert(high.tissue.Firmness < low.tissue.Firmness);
  assert(high.portrait.elasticity < low.portrait.elasticity);
  assert.notEqual(high.hairTint, saved.hairTint);
  assert.equal(high.age, saved.age);
  assert.equal(high.weight, saved.weight);
  assert.equal(high.portrait.featureHeight, saved.portrait.featureHeight);
  assert.deepEqual(ageLook({ ...saved, aging: 0.5 }), {
    ...original,
    aging: 0.5,
  });
  assert.deepEqual(saved, original);
});

test("Every pose drives the springs and keeps its paused jiggle through a rebuild", () => {
  for (const { id, apply } of poses) {
    if (!apply) continue;
    const options = { ...motionDefaults };
    const create = () =>
      simulation(
        { weight: 1.7, height: 1.65, bellySize: 0.95 },
        options,
        (t, out) => poseDrive(id, 1.65, t, out),
      );
    const first = create(),
      next = create();
    first.advance(0.35);
    next.seek(first.time);
    assert(first.offsets.every((v) => v.length() > 0));
    assert.deepEqual(next.offsets, first.offsets);
    options.strength = 0;
    next.advance(0);
    assert(next.offsets.every((v) => v.length() === 0));
    assert.deepEqual(next.root, first.root);
  }
});

test("Appearance scales round trip and default to neutral for older files", () => {
  const base = {
    modifiers: {},
    tissue: {},
    surface: {},
    layers: {},
    portrait: {},
    bellySize: 0.5,
    aging: 0.5,
  };
  assert.deepEqual(unpack(preset({}, "Legacy"), base).data, base);
  for (const key of ["bellySize", "aging"]) {
    for (const value of [0.01, 1])
      assert.equal(
        unpack(preset({ [key]: value }, "Range"), base).data[key],
        value,
      );
    for (const value of [0, 1.01, NaN])
      assert.throws(() => unpack(preset({ [key]: value }, "Bad"), base));
  }
});

import { armChestContact, torsoFolds } from "./folds.js";
test("Underarm compression is bilateral, rounded and ordered on larger builds", () => {
  const bind = (x, y, z, out) => {
    out[0] = x;
    out[1] = y;
    out[2] = z;
  };
  assert.equal(armChestContact({}, 0.65, 1, bind), undefined);
  const contact = armChestContact(
    { breastSize: 1.1, tissue: { "Triceps hang": 1, "Upper arm fat": 1 } },
    1.8,
    1,
    bind,
  );
  const at = (x, y = 0.721, z = 0.016) => {
    const out = [x, y, z];
    contact(x, y, z, out);
    return out;
  };
  const inner = at(0.098),
    outer = at(0.125);
  assert(inner[0] > 0.098 && outer[0] < 0.125);
  assert(outer[0] - inner[0] < 0.003);
  assert(inner[2] > 0.016 && outer[2] > 0.016);
  assert.deepEqual(at(-0.098), [-inner[0], inner[1], inner[2]]);
  for (const [x, y] of [
    [0.04, 0.72],
    [0.19, 0.82],
    [0.24, 0.7],
    [0.12, 0.6],
  ])
    assert.deepEqual(at(x, y), [x, y, 0.016]);
  for (const y of [0.66, 0.695, 0.72, 0.74, 0.775]) {
    let prev = 0;
    for (let x = 0.05; x <= 0.212; x += 0.0005) {
      const [a] = at(x, y);
      assert(a > prev);
      prev = a;
    }
  }
});

test("Each underarm releases as its elbow lifts relative to the chest", () => {
  const { hero, body } = fittedHero(1.7);
  const right = hero.scene.getObjectByName("RightForeArm");
  const left = hero.scene.getObjectByName("LeftForeArm");
  const solver = motionContact(hero);
  const release = () => {
    solver.update({ offsets: [] });
    return solver.uniforms.armRelease.value.toArray();
  };
  assert.deepEqual(release(), [0, 0]);
  right.position.y = -0.05;
  const [partial, other] = release();
  assert(partial > 0 && partial < 1 && other === 0);
  right.position.y = 0.15;
  assert.deepEqual(release(), [1, 0]);
  hero.scene.rotation.x = Math.PI / 2;
  assert.deepEqual(release(), [1, 0]);
  left.position.y = 0.14;
  assert.deepEqual(release(), [1, 1]);
  body.geometry.setAttribute(
    "armRecovery",
    new Float32BufferAttribute(
      new Float32Array(body.geometry.attributes.position.count * 2),
      2,
    ),
  );
  const surface = motionSurface(hero, []);
  for (const m of [body.material, body.customDepthMaterial]) {
    const shader = {
      uniforms: {},
      vertexShader: "#include <begin_vertex>\n#include <skinning_vertex>",
    };
    m.onBeforeCompile(shader);
    assert(shader.vertexShader.includes("#define FORMA_ARM_RECOVERY"));
    assert(
      shader.vertexShader.indexOf("transformed.xz+=armRecovery") <
        shader.vertexShader.indexOf("#include <skinning_vertex>"),
    );
  }
  surface.dispose();
});

test("Torso rolls sharpen with definition and taper across regions on larger builds", () => {
  const fold = (depth, weight = 1.75) =>
    torsoFolds({ tissue: { "Fold definition": depth } }, weight);
  const at = (f, x, y, z, h = 1) => {
    const d = [0, 0, 0];
    f(x, y, z, h, d);
    return d;
  };
  assert.equal(fold(0), undefined);
  assert.equal(fold(0.5, 0.6), undefined);
  assert(torsoFolds({ bellySize: 1 }, 0.7));
  const soft = fold(0.25),
    strong = fold(0.92);
  const crease = at(strong, 0, 0.593, 0.09)[2];
  assert(crease < at(soft, 0, 0.593, 0.09)[2] && crease < 0);
  assert(at(strong, 0, 0.619, 0.09)[2] > 0);
  assert(at(strong, 0, 0.572, 0.09)[2] > 0);
  assert(at(strong, 0, 0.59, -0.07)[2] > 0);
  assert(at(strong, 0.112, 0.702, 0)[0] < 0);
  assert.deepEqual(at(strong, 0.25, 0.59, 0), [0, 0, 0]);
  assert.deepEqual(at(strong, 0, 0.818, 0.11), [0, 0, 0]);
  assert.deepEqual(at(strong, 0, 0.417, 0.11), [0, 0, 0]);
  assert.equal(at(strong, 0, 0.593, 0.09, 2)[2], crease * 2);
  for (let y = 0.51; y < 0.79; y += 0.002) {
    const [a, , b] = at(strong, -0.1, y, 0.034),
      [x, , z] = at(strong, 0.1, y, 0.034);
    assert(Math.abs(a + x) < 1e-8 && Math.abs(b - z) < 1e-8);
    assert(Math.abs(a) < 0.025 && Math.abs(b) < 0.025);
  }
});

test("Vintage hosiery keeps shadows and respects changes in upper coverage", () => {
  const data = { ...initial, weight: 1.54, outfit: "none", layers: {} };
  const fit = () => basicFit(data, buildParams(data, catalog));
  wear(data, ["vintage"]);
  const renderer = { shadowMap: {} },
    lights = studioLights(new Scene(), renderer);
  lights(
    { height: 1.76, atlas: { chest: [], fit: fit() }, scene: new Scene() },
    0,
  );
  assert(renderer.shadowMap.enabled);
  wear(data, ["softcup"]);
  assert(!fit().matte && fit().stockings);
  wear(data, ["hip"]);
  assert(!fit().matte);
  data.layers.hidebra = true;
  assert(fit().matte);
  delete data.layers.hidebra;
  assert(!fit().matte);
  setTopless(data, true);
  assert(
    basicFit(fittingSettings(data), buildParams(fittingSettings(data), catalog))
      .matte,
  );
});

import { paintAreolas } from "./areola.js";

test("Pigment controls change the painted shape independently of position", () => {
  function draw(options) {
    const result = [];
    let part;
    const ctx = {
      canvas: { width: 2048, height: 2048 },
      save() {
        part = { stops: [] };
      },
      restore() {
        result.push(part);
      },
      scale(x, y) {
        part.axes = [x, y];
      },
      translate(x, y) {
        part.center = [x, y];
      },
      rotate(r) {
        part.angle = r;
      },
      transform() {},
      createRadialGradient() {
        return { addColorStop: (r, c) => part.stops.push([r, c]) };
      },
      fillRect() {
        part.alpha = this.globalAlpha;
      },
    };
    const frames = [-1, 1].map((side) => ({
      side,
      x: 780 + 112 * side,
      y: 619,
      scaleX: 1,
      scaleY: 1,
      shear: 0,
    }));
    paintAreolas(ctx, frames, options);
    return result;
  }
  const small = draw({ size: 0.15 }),
    large = draw({
      size: 0.9,
      shape: 0.8,
      angle: 0.8,
      balance: 0.8,
      strength: 0.91,
      color: "#364675",
      softness: 0.9,
    });
  assert.deepEqual(
    large.map((a) => a.center),
    small.map((a) => a.center),
  );
  assert(
    large[0].axes[0] > small[0].axes[0] && large[0].axes[1] > large[0].axes[0],
  );
  assert(large[1].axes[0] > large[0].axes[0]);
  assert.equal(large[0].angle, -large[1].angle);
  assert.equal(large[0].stops[0][1], "#364675");
  assert(large[0].stops[2][0] < small[0].stops[2][0]);
  assert.equal(large[0].alpha, 0.91);
  assert.deepEqual(draw({ size: 0 }), []);
  assert.deepEqual(draw({ strength: 0 }), []);
});

import { exportMatte } from "./matte.js";
import { updateSuit } from "./liquid.js";
import { MeshPhysicalMaterial } from "three";

test("Clothing and Accessories have separate destinations and edits", () => {
  const index = toolIndex();
  assert(
    index.some(
      (i) =>
        i.title === "Bare Minimum" &&
        i.tab === "Outfit" &&
        i.path === "Clothing / Looks",
    ),
  );
  assert(
    index.some(
      (i) => i.tab === "Jewelry" && i.path.startsWith("Accessories /"),
    ),
  );
  const d = {
    ...initial,
    layers: {},
    outfit: "street",
    accessories: ["sport_socks"],
    earrings: "studs",
    adornments: { frame: "oval" },
  };
  const before = structuredClone(d);
  equip(d, "outfit", noClothing);
  assert.deepEqual(d.accessories, before.accessories);
  assert.equal(d.earrings, "studs");
  assert.deepEqual(d.adornments, before.adornments);
  d.earrings = "pearl_drops";
  restoreOutfit(d, before);
  assert.equal(d.earrings, "pearl_drops");
  assert.equal(d.outfit, "street");
});
test("bra panels and straps share the selected alpha through GLB export", () => {
  for (const opacity of [0, 0.38, 1]) {
    const d = {
      ...initial,
      layers: { finishes: { softcup: { opacity } } },
      outfit: "none",
    };
    wear(d, ["softcup", "hip"]);
    const fit = basicFit(d, buildParams(d, catalog));
    const json = {
      materials: ["Bikini top", "Bikini strings", "Skin"].map((name) => ({
        name,
        pbrMetallicRoughness: {},
      })),
      meshes: [{ primitives: [0, 1, 2].map((material) => ({ material })) }],
    };
    exportMatte(json, fit);
    assert.equal(json.materials.length, opacity === 0 ? 1 : 3);
    assert.equal(
      json.meshes[0].primitives.at(-1).material,
      json.materials.length - 1,
    );
    assert.equal(fit.matte, opacity < 1);
    for (const m of json.materials.slice(0, -1))
      assert.equal(m.pbrMetallicRoughness.baseColorFactor?.[3] ?? 1, opacity);
  }
});
test("Liquid Gloss can go fully clear and back without leaving a lining or a shadow", () => {
  const d = { ...initial, outfit: "none", layers: {} };
  wear(d, ["liquid"]);
  const hero = { suit: new Mesh(undefined, new MeshPhysicalMaterial()) };
  for (const opacity of [1, 0.66, 0, 0.07, 1]) {
    d.layers.finishes = { liquid: { opacity } };
    updateSuit(hero, liquidSuit(d));
    assert.equal(hero.suit.material.opacity, opacity);
    assert.equal(hero.suit.visible, opacity > 0);
    assert.equal(hero.suit.castShadow, opacity === 1);
    assert.equal(hero.suit.material.depthWrite, opacity === 1);
    assert.equal(basicFit(d, buildParams(d, catalog)).matte, opacity < 1);
  }
});
test("clear one-piece garments only keep selected underwear", () => {
  for (const id of ["mist", "blushNightie", "bare", "vintage"]) {
    const d = {
      ...initial,
      weight: 1.67,
      outfit: "none",
      layers: { finishes: { [id]: { opacity: 0 } } },
    };
    wear(d, [id]);
    const params = buildParams(d, catalog);
    const fit = basicFit(d, params);
    assert(fit.removeTop && fit.removeBottom && fit.matte, id);
    assert.equal(fittedBrief(d, params), undefined);
    wear(d, ["softcup", "hip"]);
    const dressed = buildParams(d, catalog);
    assert(!basicFit(d, dressed).removeTop);
    assert.equal(fittedBrief(d, dressed).id, "hip");
  }
});

import { dye, knit } from "./fabric.js";
test("all standalone babydolls retain studio skin at their standard opacity", () => {
  const base = { ...initial, weight: 1.6, outfit: "none", layers: {} };
  for (const { id, slot } of Object.values(lingerie)) {
    if (slot !== "slip") continue;
    const data = structuredClone(base);
    wear(data, [id]);
    const saved = unpack(preset(data, id), base).data;
    const fit = () => basicFit(saved, buildParams(saved, catalog));
    assert.deepEqual(saved.layers.lingerie, { slip: id });
    assert(fit().removeTop && fit().removeBottom && !fit().matte, id);
    saved.layers.solo = "slip";
    assert(!fit().matte, id);
    saved.layers.finishes = { [id]: { opacity: 0 } };
    assert(fit().matte, id);
  }
});
test("Blush uses one dye even for a saved contrasting trim, other slips still allow trim", () => {
  const d = {
    ...initial,
    outfit: "none",
    layers: {
      finishes: {
        blushNightie: { trim: "#ffffff" },
        bell: { trim: "#123456" },
      },
    },
  };
  wear(d, ["blushNightie"]);
  const item = () => dye(selection(d, "slip"));
  assert.deepEqual(item().main, [255, 195, 218]);
  assert.deepEqual(item().edge, item().main);
  d.layers.finishes.blushNightie.color = "#dd7799";
  assert.deepEqual(item().edge, [221, 119, 153]);
  assert.equal(d.layers.finishes.blushNightie.trim, "#ffffff");
  wear(d, ["bell"]);
  assert.deepEqual(item().edge, [18, 52, 86]);
});
test("composited brief, gusset and nightie lose all pigment when clear", (t) => {
  const old = globalThis.document;
  t.after(() => {
    if (old) globalThis.document = old;
    else delete globalThis.document;
  });
  let pixels;
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createImageData: () => ({ data: new Uint8ClampedArray(16) }),
        putImageData: (img) => {
          pixels = img.data;
        },
      }),
    }),
  };
  const d = {
    ...initial,
    outfit: "none",
    layers: {
      finishes: {
        vintage: { opacity: 0, gussetOpacity: 0 },
        hip: { opacity: 0 },
        blushNightie: { opacity: 0 },
      },
    },
  };
  const params = { top: "bikini_top", bottom: "bikini_bottom" };
  const sample = (x, y, z) => {
    const pos = [x, y, z, x, y, z, x, y, z];
    knit(
      d,
      { height: 1, atlas: { canvas: { width: 2, height: 2 } }, params },
      {
        idx: [0, 1, 2],
        pos,
        fitted: pos,
        uv: [0, 0, 1, 0, 0, 1],
        armWeight: () => 0,
        hip: 0.5,
        brief: selection(d, "brief"),
      },
    );
    return pixels[3];
  };
  wear(d, ["vintage", "hip"]);
  const insert = () => sample(0, 0.46, 0.032);
  assert.equal(insert(), 0);
  d.layers.finishes.hip.opacity = 0.5;
  assert.equal(insert(), 128);
  d.layers.finishes.vintage.gussetOpacity = 0.5;
  assert(insert() > 170 && insert() < 195);
  d.layers.finishes.vintage.gussetOpacity = 1;
  assert.equal(insert(), 255);
  assert.equal(sample(0.08, 0.31, 0.03), 0);
  wear(d, ["blushNightie"], true);
  assert.equal(sample(0.06, 0.69, 0.11), 0);
  assert.equal(sample(0.072, 0.785, 0.04), 0);
  d.layers.finishes.blushNightie.opacity = lingerie.blushNightie.opacity;
  d.layers.finishes.blushNightie.trim = "#ffffff";
  for (const xyz of [
    [0.06, 0.69, 0.11],
    [0.04, 0.47, 0.05],
    [0.072, 0.785, 0.04],
    [0.065, 0.61, 0.08],
  ]) {
    assert(sample(...xyz) > 0);
    assert.deepEqual([...pixels.slice(0, 3)], [255, 195, 218]);
  }
  d.layers.finishes.blushNightie.opacity = 1;
  assert.equal(sample(0.072, 0.785, 0.04), 255);
});

import { dyeIris, dyeBrow, irises } from "./face-color.js";
import { paintArch } from "./portrait-detail.js";
import { editFacialHair } from "./mesh-hair.js";
import { resetPortrait } from "./portrait-panel.js";

test("face search takes each adjustment straight to its editing area", () => {
  const index = toolIndex();
  for (const [tab, titles] of Object.entries({
    Jaw: ["Chin height", "Jowl sag", "Jowl fullness"],
    Brows: ["Eyebrow spacing", "Eyebrow color"],
    Eyes: ["Eye color"],
  }))
    for (const title of titles) {
      const matches = index.filter((i) => i.title === title);
      assert.deepEqual(
        matches.map((i) => i.tab),
        [tab],
        title,
      );
      if (title.startsWith("Jowl "))
        assert(matches[0].words.includes("jowels"));
    }
});
test("save and reset custom brow settings independently of eye color", () => {
  const base = {
    ...initial,
    weight: 0.6,
    eyes: "blue",
    portrait: {},
    tissue: {},
    outfit: "lounge",
    layers: {},
  };
  const d = {
    ...base,
    eyes: "#ab7654",
    portrait: { browSpacing: 0.8, browColor: "#123456" },
  };
  const saved = unpack(preset(d, "Tint"), base).data;
  assert.deepEqual(saved, d);
  assert.equal(buildParams(saved, catalog).eyes, "grey");
  assert.equal(buildParams(base, catalog).eyes, "blue");
  assert.deepEqual(
    Object.keys(irises).sort(),
    ["gray_green", ...catalog.eyes.map((e) => e.id)].sort(),
  );
  assert(!validPortrait({ browSpacing: 1.1 }, {}));
  resetPortrait("Brows", saved);
  assert.deepEqual(saved.portrait, {});
  assert.equal(saved.eyes, d.eyes);
});
test("custom color preserves both pupils, sclera and eyebrow hair transparency", () => {
  const pixels = new Uint8ClampedArray(100 * 100 * 4).fill(154);
  dyeIris(pixels, 100, 100, "#00ab38");
  const pixel = (x, y) =>
    Array.from(pixels.slice((100 * y + x) * 4, (100 * y + x) * 4 + 4));
  for (const [x, y] of [
    [77, 29],
    [36, 70],
  ])
    assert.deepEqual(pixel(x, y), [0, 171, 56, 154]);
  for (const [x, y] of [
    [70, 29],
    [29, 70],
    [5, 5],
  ])
    assert.deepEqual(pixel(x, y), [154, 154, 154, 154]);
  const brow = new Uint8ClampedArray([
    10, 10, 10, 0, 40, 40, 40, 120, 60, 60, 60, 255,
  ]);
  dyeBrow(brow, "#ad7231");
  assert.deepEqual([...brow.slice(0, 4)], [10, 10, 10, 0]);
  assert(brow[8] > brow[4] && brow[4] > brow[5] && brow[5] > brow[6]);
  assert.deepEqual([brow[7], brow[11]], [120, 255]);
});
test("brow spacing tapers at the temples on preset mesh and painted strands", () => {
  const g = new BufferGeometry();
  const pos = new Float32BufferAttribute(
    [
      -0.05, 1.45, 0.102, -0.01, 1.46, 0.13, 0.01, 1.46, 0.13, 0.05, 1.45,
      0.102,
    ],
    3,
  );
  g.setAttribute("position", pos);
  g.setIndex([0, 1, 2, 1, 2, 3]);
  g.computeVertexNormals();
  const mesh = new Mesh(g);
  mesh.material.name = "Eyebrows";
  editFacialHair({ scene: mesh }, { portrait: { browSpacing: 1 } });
  assert.equal(pos.getX(1), -pos.getX(2));
  assert.equal(pos.getX(0), -pos.getX(3));
  assert(pos.getX(2) - 0.01 > pos.getX(3) - 0.05 && pos.getX(3) > 0.05);
  for (const side of [-1, 1]) {
    function strokes(browSpacing) {
      const lines = [];
      paintArch(
        null,
        { brows: 1, browSpacing, browGray: 0, browColor: "#674233" },
        (...args) => lines.push(args),
        side,
        "none",
      );
      return lines.sort((a, b) => a[0] - b[0]);
    }
    const natural = strokes(0.5),
      wide = strokes(1);
    assert(
      wide.every((line, i) => line[0] > natural[i][0] && line[6] === "#674233"),
    );
    assert(wide[0][0] - natural[0][0] > wide.at(-1)[0] - natural.at(-1)[0]);
  }
});

test("all lined babydolls keep studio skin over clear or tinted pantyhose in either order", () => {
  const base = { ...initial, outfit: "none", layers: {} };
  for (const { id, slot } of Object.values(lingerie)) {
    if (slot !== "slip") continue;
    for (const order of [
      [id, "vintage"],
      ["vintage", id],
    ]) {
      const d = structuredClone(base);
      for (const key of order) wear(d, [key]);
      d.layers.finishes = {
        [id]: { opacity: 1 },
        vintage: { opacity: 0.87, gussetOpacity: 0.85 },
      };
      const saved = unpack(preset(d, "Lined"), base).data;
      assert.deepEqual(saved.layers.lingerie, { slip: id, hose: "vintage" });
      const fit = () => basicFit(saved, buildParams(saved, catalog));
      assert.equal(fit().matte, false, order.join(" + "));
      for (const opacity of [0, 0.39, 1]) {
        for (const gussetOpacity of [0, 0.37, 0.38, 0.85, 1]) {
          saved.layers.finishes.vintage = { opacity, gussetOpacity };
          saved.layers.finishes[id].opacity = 1 - 0.62;
          assert.equal(fit().matte, false, id);
          saved.layers.finishes[id].opacity = 1 - 0.63;
          assert.equal(fit().matte, true, id);
        }
      }
      saved.layers.finishes[id].opacity = 1;
      saved.layers.solo = "hose";
      assert(fit().matte);
    }
  }
});

test("covered tops allow 62 percent gusset transparency independent of the leg slider", () => {
  const d = { ...initial, outfit: "none", layers: {} };
  wear(d, ["vintage", "supportive"]);
  const fit = () => basicFit(d, buildParams(d, catalog));
  for (const opacity of [0, 0.39, 1]) {
    for (const percent of [0, 12, 13, 25, 50, 61, 62, 63, 100]) {
      d.layers.finishes = {
        vintage: { opacity, gussetOpacity: 1 - percent / 100 },
      };
      assert.equal(fit().matte, percent > 62);
    }
  }
  wear(d, ["hip"]);
  assert(!fit().matte);
  d.layers.hidebrief = true;
  assert(fit().matte);
  d.layers.finishes.vintage.gussetOpacity = 1;
  d.layers.hidebra = true;
  assert(fit().matte);
});

test("Blush nightie and Vintage pantyhose keep regular skin in either order and across save/load", () => {
  const base = {
    ...initial,
    weight: 1.73,
    outfit: "none",
    layers: {},
    shoes: "heels",
  };
  for (const ids of [
    ["vintage", "blushNightie"],
    ["blushNightie", "vintage"],
  ]) {
    const d = structuredClone(base);
    for (const id of ids) wear(d, [id]);
    assert.deepEqual(d.layers.lingerie, {
      slip: "blushNightie",
      hose: "vintage",
    });
    const saved = unpack(preset(d, "Paired"), base).data;
    const fit = () => basicFit(saved, buildParams(saved, catalog));
    assert(
      fit().stockings && fit().removeTop && fit().removeBottom && !fit().matte,
    );
    const material = {
      name: "Skin",
      normalTexture: { index: 1 },
      pbrMetallicRoughness: { metallicRoughnessTexture: { index: 2 } },
    };
    const json = {
      materials: [structuredClone(material), { name: "Bikini top" }],
      meshes: [],
    };
    exportMatte(json, fit());
    assert.deepEqual(json.materials, [material]);
    saved.layers.hideslip = true;
    assert(fit().matte);
    delete saved.layers.hideslip;
    saved.layers.solo = "slip";
    assert(!fit().matte);
    delete saved.layers.solo;
    saved.layers.finishes = { blushNightie: { opacity: 0 } };
    assert(fit().matte);
    saved.layers.finishes.blushNightie.opacity = 0.8;
    assert(!fit().matte);
    saved.layers.finishes.vintage = { gussetOpacity: 0 };
    assert(!fit().matte);
    wear(saved, ["softcup", "hip"]);
    saved.layers.finishes.softcup = { opacity: 0.42 };
    assert.equal(fit().braOpacity, 0.42);
    assert(!fit().matte);
  }
});

function projectingFold(depth, apronFit = 1, softness = 1) {
  const { hero, body } = fittedHero(1.7);
  const h = hero.height;
  hero.apron = { apronFit, softness };
  // Put a broad projecting fold on the pelvis ring of the test body.
  const pos = body.geometry.attributes.position;
  for (let i = 96; i < 128; i++)
    pos.setXYZ(i, (i - 111.5) * 0.01 * h, 0.436 * h, depth * h);
  return { hero, ...motionContact(hero) };
}

test("Lower abdominal support follows each raised thigh and releases at extension", () => {
  function sample(depth, apronFit) {
    const { hero, uniforms, update } = projectingFold(depth, apronFit);
    const at = (right, left, offsets = []) => {
      hero.scene.getObjectByName("RightUpLeg").rotation.x = -right;
      hero.scene.getObjectByName("LeftUpLeg").rotation.x = -left;
      update({ offsets });
      return uniforms.lapLoad.value.clone();
    };
    return { uniforms, at };
  }
  const { uniforms, at } = sample(0.24, 1);
  assert.equal(at(0, 0).length(), 0);
  const half = at(0.96, 0);
  const high = at(1.52, 0);
  assert(half.x > 0 && half.x < high.x && high.y === 0);
  assert(at(0, 1.54).x === 0);
  const both = at(1.52, 1.52);
  assert(both.x === high.x && both.y > 0);
  const [right, left] = uniforms.lapPad.value;
  assert(right.x < left.x && right.w > 0 && left.w === right.w);
  const start = right.clone();
  at(1.52, 1.52, [new Vector3(0.014, 0, 0)]);
  assert(Math.abs(right.x - start.x - 0.014) < 1e-6);
  assert.equal(at(0, 0).length(), 0);
  assert.equal(sample(0.108, 1).at(1.52, 1.52).length(), 0);
  assert.equal(sample(0.24, 0).at(1.52, 1.52).length(), 0);
  assert(sample(0.176, 1).at(1.52, 0).x < high.x);
});

test("Supine settling follows gravity and projection with either or both knees raised or extended", () => {
  function sample(depth, softness = 1) {
    const { hero, uniforms, update } = projectingFold(depth, 1, softness);
    return (tilt, right = 0, left = 0) => {
      hero.scene.rotation.x = -tilt;
      hero.scene.getObjectByName("RightUpLeg").rotation.set(-right, 0, -0.72);
      hero.scene.getObjectByName("LeftUpLeg").rotation.set(-left, 0, 0.72);
      update({ offsets: [] });
      return [...uniforms.supine.value, ...uniforms.lapLoad.value];
    };
  }
  const back = Math.PI / 2;
  const at = sample(0.25);
  assert.deepEqual(at(back), [1, 1, 0, 0]);
  assert.deepEqual(at(back, 1.6, 0), at(back));
  assert.deepEqual(at(1.73, 1.6, 1.6), at(back));
  assert.deepEqual(at(-back), [0, 0, 0, 0]);
  const incline = at(0.7, 1.5, 1.5);
  assert(incline[1] > 0 && incline[1] < 1 && incline[2] > 0);
  assert.deepEqual(at(0), [0, 0, 0, 0]);
  assert.equal(sample(0.11)(back)[1], 0);
  assert(sample(0.17)(back)[1] < at(back)[1]);
  assert(sample(0.25, 0.72)(back)[1] < at(back)[1]);
});

test("Knees up anchors a low abdominal fold during playback and restores the original influences", () => {
  const { hero, body } = fittedHero(1.7);
  const g = body.geometry,
    h = hero.height;
  const { position, skinIndex, skinWeight } = g.attributes;
  position.setXYZ(0, 0, 0.401 * h, 0.288 * h);
  hero.apron = { apronFit: 0.95 };
  const view = poseModel(
    hero,
    poses.find((p) => p.id === "back"),
    { weight: 1.7, stance: 0.8 },
  );
  const at = () =>
    hero.scene.getObjectByName("LeftHand").getWorldPosition(new Vector3());
  assert.equal(g.attributes.contactWeights.getX(0), 0);
  assert.equal(g.attributes.contactWeights.getX(4), 1);
  const before = at();
  view.animate(0, 100, 115, 0.31);
  assert(at().distanceTo(before) > 0.001);
  assert.equal(g.attributes.contactWeights.getX(0), 0);
  view.reset();
  assert.equal(g.attributes.skinIndex, skinIndex);
  assert.equal(g.attributes.skinWeight, skinWeight);
  assert.equal(g.attributes.contactWeights, undefined);
});

import { hemContact } from "./motion-surface.js";
test("Nightie tracks the two moving knees in skirt space independently of world rotation", () => {
  const { hero } = fittedHero(1.5),
    h = hero.height;
  const skirt = new Mesh(new BufferGeometry());
  skirt.geometry.setAttribute(
    "position",
    new Float32BufferAttribute([-0.2, 0.4, -0.1, 0.2, 0.6, 0.1], 3),
  );
  skirt.morphTargetDictionary = { lap: 1 };
  skirt.morphTargetInfluences = [0, 0.27];
  hero.scene.add(skirt);
  hero.scene.rotation.x = 1.27;
  hero.scene.position.set(0.9, 1, 0.2);
  const contact = motionContact(hero),
    cloth = hemContact(skirt, h);
  contact.update({ offsets: [] });
  cloth.update(contact.uniforms);
  const { hemKnee, hemRange } = cloth.uniforms;
  assert.equal(hemRange.value.z, 0.27);
  for (const [i, side] of ["Right", "Left"].entries()) {
    const knee = hero.scene
      .getObjectByName(side + "Leg")
      .getWorldPosition(new Vector3());
    const local = skirt.worldToLocal(knee).divideScalar(h);
    assert(local.distanceTo(new Vector3().copy(hemKnee.value[i])) < 1e-6);
    assert(hemKnee.value[i].w > 0);
  }
  const original = hemKnee.value.map((p) => p.clone());
  hero.scene.getObjectByName("RightUpLeg").rotation.z += 0.32;
  contact.update({ offsets: [] });
  cloth.update(contact.uniforms);
  assert(!hemKnee.value[0].equals(original[0]));
  assert(hemKnee.value[1].equals(original[1]));
});

import { extensions, extendLash } from "./lashes.js";
import { braStyles, pastieShapes } from "./intimates.js";
import { braPattern } from "./foundation.js";
test("26 eye shapes keep unique starts, thumbnails and independent hair controls", () => {
  const eyes = choices("Eyes");
  assert.equal(eyes.length, 26);
  assert.equal(new Set(eyes.map((x) => JSON.stringify(x.values))).size, 26);
  for (const e of eyes)
    assert(existsSync("public/thumbs/" + e.id + ".webp"), e.id);
  for (const key of [
    "Eyebrow hair height",
    "Eyebrow hair fullness",
    "False eyelashes",
    "Upper back rolls",
    "Back waist fullness",
    "Back roll drop",
    "Cup size",
    "Crotchless panties",
  ]) {
    assert(
      toolIndex().some((x) => x.title === key),
      key,
    );
  }
  const strokes = (browLevel, browFullness) => {
    const lines = [];
    paintArch(
      null,
      { brows: 1, browLevel, browFullness },
      (...a) => lines.push(a),
      1,
      "none",
    );
    return lines;
  };
  assert(strokes(0.5, 1).length > strokes(0.5, 0).length);
  assert(strokes(1, 0.5)[0][1] < strokes(0, 0.5)[0][1]);
  const d = { ...initial, portrait: { browLevel: 0.9, browFullness: 0.28 } };
  assert(validPortrait(d.portrait));
  resetPortrait("Brows", d);
  assert.deepEqual(d.portrait, {});
});
test("lash extensions preserve lower strips, mirror the upper tips and use the installed mesh", () => {
  assert.equal(Object.keys(extensions).length, 12);
  for (const eyelashes of Object.keys(extensions)) {
    assert.equal(
      buildParams({ ...initial, eyelashes }, catalog).eyelashes,
      "eyelashes04",
    );
    function tip(s, v) {
      const p = { x: 0, y: 0, z: 0 };
      extendLash(
        p,
        { getX: () => 0.81, getY: () => v + (s < 0 ? 0.32 : 0) },
        0,
        eyelashes,
        s,
      );
      return p;
    }
    const l = tip(-1, 0.44),
      r = tip(1, 0.44);
    assert(r.y > 0 && r.z > 0);
    assert(Math.abs(r.x + l.x) + Math.abs(l.y - r.y) < 1e-8);
    assert.deepEqual(tip(1, 0.15), { x: 0, y: 0, z: 0 });
  }
});
test("maximum back deposits settle with gravity and keep smooth, ordered surface rows", () => {
  const keys = [
    "Underarm folds",
    "Upper back rolls",
    "Lower back rolls",
    "Bra-line fold",
    "Back roll drop",
    "Lumbar pads",
    "Upper glutes",
    "Flanks",
    "Back waist fullness",
    "Love handles",
    "Fold definition",
  ];
  function probe(Gravity) {
    const tissue = {
      ...Object.fromEntries(keys.map((k) => [k, 1])),
      Gravity,
      Firmness: 0,
    };
    const d = deformation(tissue),
      roll = torsoFolds({ tissue }, 1.8);
    return (x, t, v) => {
      const a = [x, t, v];
      d.apply(x, t, v, 1, a);
      roll(x, t, v, 1, a);
      return a;
    };
  }
  const heavy = probe(1),
    light = probe(0);
  assert(heavy(0.055, 0.65, -0.049)[1] < light(0.055, 0.65, -0.049)[1]);
  for (const x of [0, 0.04, 0.075, 0.097, 0.119])
    for (const z of [-0.085, -0.046, -0.018, 0]) {
      let prev = heavy(x, 0.48, z);
      for (let y = 0.481; y < 0.8; y += 0.001) {
        const a = heavy(x, y, z);
        assert(a[1] > prev[1], JSON.stringify({ x, y, z, a, prev }));
        assert(Math.hypot(...a.map((q, i) => q - prev[i])) < 0.004);
        prev = a;
      }
    }
});
test("seven fitted styles leave saved dimensions untouched and support independent cup sizing", () => {
  assert.equal(braStyles.length, 7);
  const base = {
    ...initial,
    breastSize: 0.84,
    weight: 1.65,
    outfit: "none",
    layers: {},
  };
  const support = {};
  for (const id of braStyles) {
    assert(existsSync("public/thumbs/int-" + id + ".webp"));
    const d = structuredClone(base);
    wear(d, [id, "hip"]);
    d.layers.finishes = { [id]: { cup: 0 } };
    const params = buildParams(d, catalog);
    assert(!basicFit(d, params).matte);
    support[id] = chestSupport(d, params);
    d.layers.finishes[id].cup = 1;
    assert.deepEqual(buildParams(d, catalog), params);
    assert.deepEqual(d.modifiers, {});
    assert.equal(d.breastSize, 0.84);
    if (id === "pasties") {
      for (const shape of pastieShapes) {
        d.layers.finishes[id].shape = shape;
        assert.equal(basicFit(d, params).upper.shape, shape);
        assert.deepEqual(unpack(preset(d, "Patch"), base).data, d);
      }
      d.layers.finishes[id].shape = "bad";
      assert.throws(() => unpack(preset(d, "Bad shape"), base));
    } else {
      const coverage = (cup) => {
        const pattern = braPattern(
          { ...lingerie[id], cup },
          [0.05, 0.18],
          0.84,
        );
        let n = 0;
        for (let x = 0; x < 0.13; x += 0.002)
          for (let y = 0.06; y < 0.3; y += 0.002)
            n += Number(!!pattern(x, y, 0.07, false));
        return n;
      };
      assert(coverage(1) > coverage(0), id);
      assert.deepEqual(unpack(preset(d, "Fit"), base).data, d);
      d.layers.finishes[id].cup = 2;
      assert.throws(() => unpack(preset(d, "Bad cup"), base));
    }
  }
  assert(
    support.pushUp > support.supportive && support.supportive > support.tieBra,
  );
  assert.equal(support.pasties, 0);
});
test("the open brief binds both sides of the opening and uses the stylized preview", () => {
  const d = { ...initial, weight: 0.9, outfit: "none", layers: {} };
  wear(d, ["supportive", "openBrief"]);
  const params = buildParams(d, catalog);
  assert(basicFit(d, params).matte);
  const brief = fittedBrief(d, params);
  for (const front of [true, false]) {
    assert.equal(briefCut(brief, 0, -0.05, front, 0.5, 0.08), 0);
    assert.equal(
      briefCut(brief, front ? 0.013 : 0.011, -0.05, front, 0.5, 0.08),
      2,
    );
    assert(briefCut(brief, 0, 0.02, front, 0.5, 0.08));
  }
});

import { completeLook } from "./surface.js";
test("cycling all 26 eye shapes retains proportions, individual sides, color, makeup and custom fine adjustments", () => {
  const original = {
    ...initial,
    modifiers: {
      "eyes/eye-scale": 0.44,
      "eyes/eye-scale:decr|incr": 0.44,
      "eyes/eye-trans": -0.35,
      "eyes/eye-trans:in|out": -0.35,
      "eyes/eye-bag": 0.32,
      "eyes/eye-height1": 0.51,
      "eyes/eye-eyefold-angle": 0.27,
      "forma/6-10-Left": 0.29,
      "forma/6-6-Right": -0.12,
      "forma/6-11-Right": -0.4,
      "eyes/eye-push1": 0.4,
    },
    eyes: "#aabbcc",
    eyelashes: "showgirl",
    surface: { paint: recipe("Everyday") },
    tissue: { "Lash fan": 0.85 },
    portrait: { lowerLid: 0.9, hood: 0.6, lidRoll: 0.64 },
  };
  const d = structuredClone(original);
  for (const shape of [...choices("Eyes"), choices("Eyes")[0]]) {
    applyFeature("Eyes", shape, d, catalog);
    for (const [key, value] of Object.entries(original.modifiers))
      assert.equal(d.modifiers[key], value, shape.name + " " + key);
    for (const k of ["eyes", "eyelashes", "surface", "tissue"])
      assert.deepEqual(d[k], original[k]);
    for (const [key, value] of Object.entries(original.portrait))
      assert.equal(d.portrait[key], value);
    const fields = groups.Eyes.slice(1).map((desc) =>
      featureField(desc, d, catalog, initial),
    );
    if (!shape.contours)
      assert.equal(selectedFeature(choices("Eyes"), fields, d), shape.id);
  }
});
test("Mouth height targets actual vertical translation and survives every lip preset", () => {
  const d = { ...initial, modifiers: {} };
  const move = groups.Mouth.find(([name]) => name === "Mouth height");
  const slider = featureField(move, d, catalog, initial);
  assert.equal(slider.value, 0.5);
  slider.set(0.25);
  const key = "mouth/mouth-trans:down|up";
  assert.deepEqual(d.modifiers, { [key]: -0.5 });
  slider.set(0.875);
  for (const o of choices("Mouth")) {
    applyFeature("Mouth", o, d, catalog);
    assert.equal(buildParams(d, catalog).modifiers[key], 0.75);
  }
  assert(
    toolIndex().some(
      (t) =>
        t.title === "Mouth height" &&
        t.tab === "Mouth" &&
        t.words.includes("up down"),
    ),
  );
  slider.reset();
  assert(!(key in d.modifiers));
});
test("whole-look adjustments preserve custom pigment settings and round-trip without cumulative changes", () => {
  const source = {
    ...recipe("Soft Glam"),
    Intensity: 0.66,
    LipstickColor: "#aa1451",
  };
  const cool = completeLook({ ...source, Warmth: 0, Finish: 0 });
  const warm = completeLook({ ...source, Warmth: 1, Finish: 1 });
  assert.equal(cool.Gloss, 0);
  assert.equal(cool.Highlighter, 0);
  assert(warm.Gloss > source.Gloss && warm.Highlighter > source.Highlighter);
  for (const key of ["ShadowColor", "LipstickColor", "BlushColor"])
    assert.notEqual(cool[key], warm[key]);
  for (const k of ["Intensity", "Liner", "Mascara", "Lipstick"])
    assert.equal(warm[k], source[k]);
  assert.deepEqual(completeLook(source), source);
  assert.equal(source.LipstickColor, "#aa1451");
  const d = {
    ...initial,
    surface: { paint: { ...source, Warmth: 1, Finish: 1 } },
  };
  assert.deepEqual(
    completeLook(
      unpack(preset(d, "Golden"), { ...initial, surface: {} }).data.surface
        .paint,
    ),
    warm,
  );
});

import { lifeFrame, withLife } from "./life.js";
import { toothShow, upperSmile } from "./portrait.js";
import { poseMoves } from "./disco-dance.js";

test("Smile controls keep legacy tooth placement and control each row", () => {
  assert.deepEqual(toothShow({ smile: 0.6, partLips: 0.3 }), {
    upper: 0,
    lower: 0,
  });
  assert(validPortrait(upperSmile));
  assert(!validPortrait({ lowerTeeth: 2 }));
  const { upper, lower } = toothShow(upperSmile);
  assert(upper < -0.004 && lower < upper);
  assert.equal(toothShow({ ...upperSmile, lowerTeeth: 0.2 }).upper, upper);
  assert.equal(toothShow({ ...upperSmile, upperTeeth: 0.4 }).lower, lower);
});
test("Idle breath and blink are temporary, with fixed head and extremities", () => {
  const hero = poleTestHero(1);
  const scene = hero.scene,
    head = scene.getObjectByName("Head"),
    eye = new Bone();
  eye.name = "LeftEye";
  head.add(eye);
  head.morphTargetDictionary = { eyeBlinkLeft: 0, mouthSmile: 1 };
  head.morphTargetInfluences = [0.1, 0.6];
  const position = (name) =>
    scene.getObjectByName(name).getWorldPosition(new Vector3());
  const fixed = ["Head", "LeftHand", "RightHand", "LeftFoot", "RightFoot"];
  const before = fixed.map(position),
    chest = position("Spine2");
  assert.equal(lifeFrame(1.73).blink, 1);
  assert.equal(lifeFrame(1.94).blink, 0);
  assert.throws(
    () =>
      withLife(hero, 1.74, () => {
        assert.equal(head.morphTargetInfluences[0], 1);
        assert(head.morphTargetInfluences[1] > 0.6);
        assert(eye.quaternion.w < 1);
        assert(chest.distanceTo(position("Spine2")) > 0.001);
        fixed.forEach((n, i) =>
          assert(before[i].distanceTo(position(n)) < 1e-8),
        );
        throw Error("draw failed");
      }),
    /draw failed/,
  );
  assert.equal(eye.quaternion.w, 1);
  assert.deepEqual(head.morphTargetInfluences, [0.1, 0.6]);
  assert(chest.distanceTo(position("Spine2")) < 1e-8);
});
test("Runway walk alternates feet, loops on two beats and resets after Disco", () => {
  for (const size of [0.75, 1.7]) {
    const { hero, bones } = fittedHero(size);
    const walk = simulation(
      { height: hero.height, weight: size },
      motionDefaults,
      "Runway walk",
    );
    const rig = motionRig(hero),
      start = walk.root.clone();
    const feet = ["LeftFoot", "RightFoot"].map((k) =>
      hero.scene.getObjectByName(k),
    );
    const pos = (b) => b.getWorldPosition(new Vector3());
    const rest = feet.map(pos);
    for (const phase of [0.25, 0.75, 1]) {
      walk.seek(phase);
      rig.apply(walk);
      feet.forEach((foot, i) =>
        assert(
          pos(foot).distanceTo(rest[i].clone().add(walk.stride.steps[i])) <
            1e-6,
        ),
      );
      if (phase !== 1)
        assert(
          walk.stride.steps[phase === 0.25 ? 1 : 0].y > 0.04 * hero.height,
        );
    }
    assert(walk.root.distanceTo(start) < 1e-7);
    assert.equal(danceFrame("Runway walk", 2).phase, 0);
    rig.reset();
    const dance = dancer(hero, { weight: size, stance: 0 }, motionDefaults);
    for (const name of [
      "Runway walk",
      ...poseMoves,
      "Body wave",
      "Runway walk",
    ]) {
      for (const beat of [0, 0.2, 10]) {
        dance.pose(danceFrame(name, beat), beat, true);
        assert(bones.every((b) => Number.isFinite(pos(b).length())));
        withLife(hero, beat, () =>
          assert(bones.every((b) => Number.isFinite(pos(b).length()))),
        );
      }
    }
    dance.dispose();
    assert(bones.every((b) => b.quaternion.w === 1));
  }
});

import { foldWash, exportWash, applyMatte } from "./matte.js";
import { ShaderLib } from "three";
test("stylization persists at both endpoints without changing outfit coverage", () => {
  const base = { ...initial, surface: {}, outfit: "lounge", layers: {} };
  for (const surface of [
    {},
    { stylization: 0 },
    { stylization: 0.5, illustrated: true },
    { stylization: 1, illustrated: false },
  ]) {
    const d = unpack(preset({ ...base, surface }, "Paint"), base).data;
    assert.deepEqual(d.surface, surface);
    assert(!basicFit(d, buildParams(d, catalog)).matte);
    d.outfit = "no_clothing";
    assert(basicFit(d, buildParams(d, catalog)).matte);
  }
  for (const surface of [
    { stylization: -0.01 },
    { stylization: 1.01 },
    { stylization: "1" },
    { stylization: null },
    { stylization: NaN },
    { illustrated: 1 },
  ])
    assert.throws(
      () => unpack(preset({ ...base, surface }, "Bad paint"), base),
      /Invalid skin style/,
    );
});
test("paint shading follows concavity and shares a live dial with the shader", () => {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
  );
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  assert.deepEqual([...foldWash(g).array], [0, 0, 0]);
  g.attributes.normal.setXYZ(0, 0.6, 0, 0.8);
  const material = new MeshPhysicalMaterial();
  const hero = {
    scene: new Scene(),
    atlas: { material, illustrated: true, ink: { value: 0 } },
  };
  const mesh = new Mesh(g, material);
  hero.scene.add(mesh);
  applyMatte(hero, { matte: false, braOpacity: 1 });
  assert.equal(hero.atlas.chest, undefined);
  assert(mesh.material.isMeshLambertMaterial);
  const shader = { ...ShaderLib.lambert, uniforms: {} };
  mesh.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /float bands/);
  assert.match(shader.vertexShader, /vWash=foldWash/);
  const colors = [];
  g.setAttribute(
    "restColor",
    new Float32BufferAttribute(new Array(9).fill(0.8), 3),
  );
  for (const value of [0, 0.5, 1]) {
    hero.atlas.ink.value = value;
    assert.equal(shader.uniforms.formaInk.value, value);
    const attributes = { POSITION: 0 };
    const json = {
      materials: [{ name: "Skin" }],
      meshes: [{ primitives: [{ material: 0, attributes }] }],
      accessors: [{ count: 3 }],
    };
    exportWash(hero.atlas, json, (bytes) => {
      colors.push(new Float32Array(bytes.buffer));
      return 0;
    });
    assert.equal(json.accessors[attributes.COLOR_0].count, 3);
  }
  for (let i = 0; i < 9; i++)
    assert(
      colors[2][i] > 0 &&
        colors[2][i] < colors[1][i] &&
        colors[1][i] < colors[0][i] &&
        colors[0][i] < 0.8,
    );
  assert.equal(g.attributes.restColor.getX(0), Math.fround(0.8));
});

import { media, inkLabels, updateInk } from "./illustration.js";
test("finish presets retain independent edits, share the dial and validate imported detail", () => {
  const base = { ...initial, surface: {} };
  const ink = updateInk({});
  const controls = ink.controls;
  assert.equal(ink.value, 0.5);
  assert.equal(controls.ink_outline.value, 0.5);
  assert.equal(controls.ink_grain.value, 0);
  assert.equal(Object.keys(inkLabels).length, 11);
  assert.equal(Object.keys(media).length, 6);
  const grain = controls.ink_grain;
  const edits = {
    Pencil: { grain: 0, hatch: 1 },
    Comic: { grain: 1, dots: 0 },
  };
  for (const [inkStyle, defaults] of Object.entries(media)) {
    assert(existsSync("public/thumbs/ink-" + inkStyle + ".webp"));
    const surface = {
      inkStyle,
      inkDetails: edits,
      stylization: 0.37,
      illustrated: true,
    };
    const saved = unpack(preset({ ...base, surface }, "Finish"), base).data
      .surface;
    assert.deepEqual(saved, surface);
    updateInk(ink, saved);
    assert.equal(ink.value, 0.37);
    assert.equal(ink.controls.ink_grain, grain);
    for (const key of Object.keys(inkLabels)) {
      assert(
        Number.isFinite(defaults[key]) &&
          defaults[key] >= 0 &&
          defaults[key] <= 1,
      );
      if (key === "folds") continue;
      assert.equal(
        controls["ink_" + key].value,
        edits[inkStyle]?.[key] ?? defaults[key],
      );
    }
  }
  for (const surface of [
    { inkStyle: "constructor" },
    { inkStyle: "other" },
    { inkDetails: null },
    { inkDetails: [] },
    { inkDetails: { Invalid: {} } },
    ...[
      { grain: -1 },
      { grain: NaN },
      { dots: 2 },
      { scale: "1" },
      { hatching: 0.1 },
      { constructor: 0.5 },
      null,
      [],
    ].map((value) => ({ inkDetails: { Pencil: value } })),
  ])
    assert.throws(
      () => unpack(preset({ ...base, surface }, "Bad ink"), base),
      /Invalid skin style/,
    );
});
test("exported fold colors follow packed triangle corners on compact meshes", () => {
  const g = new BufferGeometry();
  g.setIndex([2, 0, 1]);
  g.setAttribute("foldWash", new Float32BufferAttribute([0.35, 0.45, 0.9], 1));
  const atlas = { washGeometry: g, ink: updateInk({}) };
  const attributes = { POSITION: 0 };
  const json = {
    materials: [{ name: "Skin" }],
    meshes: [{ primitives: [{ material: 0, attributes, indices: 1 }] }],
    accessors: [
      { count: 5 },
      { componentType: 5123, count: 3, bufferView: 0, byteOffset: 2 },
    ],
    bufferViews: [{ byteOffset: 2 }],
  };
  const body = new Uint8Array(new Uint16Array([0, 0, 4, 2, 1]).buffer);
  let colors;
  const bake = () =>
    exportWash(
      atlas,
      json,
      (b) => {
        colors = new Float32Array(b.buffer);
        return 1;
      },
      body,
    );
  bake();
  assert.equal(colors.length, 15);
  assert.equal(colors[0], 1);
  assert(colors[12] < colors[3] && colors[3] < colors[6] && colors[6] < 1);
  updateInk(atlas.ink, { inkDetails: { Classic: { folds: 0 } } });
  bake();
  assert(colors.every((c) => c === 1));
  let previous = 1;
  for (let slider = 1; slider <= 100; slider++) {
    updateInk(atlas.ink, {
      stylization: 1,
      inkDetails: { Classic: { folds: slider / 100 } },
    });
    bake();
    assert(colors[13] > 0 && colors[13] < previous);
    previous = colors[13];
  }
});

import { studyLook, studyRatio, studyUniforms } from "./study.js";
test("Pencil Study uses the unclothed matte mesh without replacing the saved wardrobe or finish", () => {
  const original = {
    ...initial,
    outfit: "lounge",
    layers: {
      lingerie: { bra: "supportive" },
      finishes: { supportive: { opacity: 1 } },
    },
    shoes: "heels",
    surface: {
      inkStyle: "Comic",
      stylization: 0.86,
      inkDetails: { Pencil: { grain: 0.05 } },
    },
  };
  const before = structuredClone(original);
  const view = studyLook(original);
  const fit = basicFit(view, buildParams(view, catalog));
  assert(fit.bare && fit.matte);
  assert.deepEqual(view.layers, {});
  assert.equal(view.shoes, "none");
  assert.equal(view.surface.inkStyle, "Pencil");
  assert.deepEqual(original, before);
  assert.deepEqual(studyLook(view), view);
});
test("Pencil Study supersamples inside the viewport and GPU limits, then restores the previous ratio", () => {
  assert.equal(studyRatio(900, 600, 1, 2, 8192), 2);
  assert.equal(studyRatio(900, 600, 1, 3, 8192), 3);
  assert.equal(studyRatio(4000, 250, 1, 3, 8192), 8192 / 4000);
  assert.equal(studyRatio(2000, 2000, 1, 3, 8192), 1.5);
  assert.equal(studyRatio(900, 600, 2, 1, 8192), 2);
  assert.equal(studyRatio(900, 600, 1.25, 0, 8192), 1.25);
});
test("Pencil Study uses live graphite controls and independent ridge and fold shading", () => {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
  );
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  g.attributes.normal.setXYZ(0, -0.6, 0, 0.8);
  const material = new MeshPhysicalMaterial();
  const ink = updateInk({ study: studyUniforms() });
  const hero = {
    scene: new Scene(),
    atlas: { material, illustrated: true, ink },
  };
  const mesh = new Mesh(g, material);
  hero.scene.add(mesh);
  applyMatte(hero, { matte: false, braOpacity: 1 });
  assert(g.attributes.studyRidge.getX(0) > 0);
  assert.equal(g.attributes.foldWash.getX(0), 0);
  const shader = { ...ShaderLib.lambert, uniforms: {} };
  mesh.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /outgoingLight=studyDrawing/);
  assert.match(shader.vertexShader, /vRidge=studyRidge/);
  assert.equal(shader.uniforms.study_pressure, ink.study.study_pressure);
  assert.notEqual(studyUniforms().study_pressure, ink.study.study_pressure);
});

test("Automatic keeps the illustrated shader off for topless fittings and pantyhose alone", () => {
  for (const outfit of ["street", "none", "vintage"]) {
    const d = {
      ...initial,
      outfit,
      layers: {},
      surface: { inkStyle: "Pencil", stylization: 1 },
    };
    if (outfit === "vintage") wear(d, ["vintage"]);
    else setTopless(d, true);
    const fit = () => {
      const current = fittingSettings(d);
      return basicFit(current, buildParams(current, catalog));
    };
    assert(fit().removeTop && fit().matte);
    assert.equal(fit().illustrated, false, outfit);
    d.surface.illustrated = true;
    assert(fit().illustrated);
    delete d.surface.illustrated;
    if (outfit === "vintage") {
      d.layers.finishes = { vintage: { opacity: 0.05, gussetOpacity: 0.88 } };
      assert.equal(fit().illustrated, false);
      d.layers.finishes.vintage.gussetOpacity = 0;
      assert(fit().illustrated);
      wear(d, ["hip"]);
      assert.equal(fit().illustrated, false);
      wear(d, ["softcup"]);
      assert(!fit().matte && !fit().illustrated);
      d.layers.hidebra = true;
      assert(fit().matte && !fit().illustrated);
    } else {
      setTopless(d, false);
      assert(!fit().illustrated && !fit().matte);
    }
    d.outfit = "no_clothing";
    assert(fit().illustrated);
  }
});

test("plain fitting uses a diffuse material without ink or a baked wash", () => {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
  );
  g.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  const material = new MeshPhysicalMaterial(),
    mesh = new Mesh(g, material);
  const hero = {
    scene: new Scene(),
    atlas: { material, illustrated: false, ink: null },
  };
  hero.scene.add(mesh);
  applyMatte(hero, { matte: true, braOpacity: 1 });
  assert(mesh.material.isMeshLambertMaterial);
  assert.equal(g.attributes.foldWash, undefined);
  assert.equal(hero.atlas.washGeometry, undefined);
  const shader = { ...ShaderLib.lambert, uniforms: {} };
  mesh.material.onBeforeCompile(shader);
  assert.doesNotMatch(shader.fragmentShader, /formaInk/);
  exportWash(hero.atlas, {}, () => assert.fail("unexpected pigment wash"));
});

import {
  settings as livingDefaults,
  choices as livingChoices,
} from "./living.js";
import { cage as softCage } from "./dynamics.js";
import { fullyDressed } from "./living-materials.js";
import { performanceFrame, expressionKeys } from "./performance.js";

test("Living studio normalizes stored values and keeps the lab transient", () => {
  const s = livingDefaults({
    quality: "broken",
    lens: -1,
    wet: Infinity,
    heat: true,
    weight: 1.65,
    backdrop: "bad",
    personality: "Shy",
    attention: 0,
  });
  assert.equal(s.quality, "Live");
  assert.equal(s.lens, 24);
  assert.equal(s.wet, 61);
  assert.equal(s.attention, 0);
  assert.equal(s.personality, "Shy");
  assert.equal(s.backdrop, true);
  assert(!("heat" in s || "weight" in s));
});
test("Every expression and temperament blends within morph limits, including a delayed blink", () => {
  const left = lifeFrame(1.69),
    right = lifeFrame(1.674);
  for (const personality of livingChoices.personality)
    for (const expression of livingChoices.expression) {
      const s = {
        ...livingDefaults({
          personality,
          expression,
          intensity: 100,
          asymmetry: 100,
        }),
        animate: true,
      };
      const f = performanceFrame(s, 1.69, left, right, 1);
      assert(f.values.eyeBlinkLeft > f.values.eyeBlinkRight);
      for (const k of expressionKeys)
        assert(f.values[k] >= 0 && f.values[k] <= 1);
      const paused = performanceFrame(
        { ...s, animate: false },
        1.69,
        left,
        right,
        1,
      );
      assert.equal(paused.breath, 0);
      assert.equal(paused.values.eyeBlinkLeft, 0);
      if (expression === "Laugh") assert(paused.values.jawOpen > 0.3);
    }
});
test("Live rig restores expression, eye, head and accessories after an interrupted render", () => {
  const hero = poleTestHero(1.7),
    scene = hero.scene,
    head = scene.getObjectByName("Head");
  const salon = (hero.salon = new Mesh());
  scene.add(salon);
  const eye = new Bone();
  eye.name = "LeftEye";
  head.add(eye);
  const original = head.quaternion.clone();
  head.morphTargetDictionary = { jawOpen: 0 };
  head.morphTargetInfluences = [0.1];
  const s = { ...livingDefaults({ expression: "Laugh" }), animate: true };
  assert.throws(
    () =>
      withLife(
        hero,
        1.55,
        () => {
          assert.equal(salon.parent, head);
          assert(head.morphTargetInfluences[0] > 0.1);
          throw Error("interrupt");
        },
        s,
        { position: new Vector3(0.2, 1.7, 1) },
      ),
    /interrupt/,
  );
  assert.equal(salon.parent, scene);
  assert(original.equals(head.quaternion));
  assert.equal(eye.quaternion.w, 1);
  assert.equal(head.morphTargetInfluences[0], 0.1);
});
test("Cage shares load, respects body mass and remains stable at both extremes", () => {
  const inputs = Array.from({ length: 8 }, () => new Vector3());
  const gravity = new Vector3(0, 1, -1);
  const run = (mass, firmness, rate = 60, enabled = 100) => {
    const advance = softCage(1.8),
      s = livingDefaults({
        firmness,
        density: 100 - firmness,
        damping: 0,
        gravity: enabled,
      });
    let result;
    for (let i = 0; i < rate * 2; i++)
      result = advance(inputs, 1 / rate, gravity, s, mass);
    assert(result.every((v) => v.length() <= 0.090001));
    return result;
  };
  const heavy = run(1, 0);
  assert(heavy[0].length() > run(0, 0)[0].length());
  assert(heavy[0].length() > run(1, 100)[0].length());
  assert(heavy[0].distanceTo(run(1, 0, 30)[0]) < 1e-5);
  assert(run(0.5, 50, 60, 0)[0].length() < 1e-9);
  inputs[0].z = 0.05;
  const loaded = run(0.5, 50, 60, 0);
  assert(loaded[2].length() > 1e-6);
  assert.equal(inputs[0].z, 0.05);
});
test("Detailed skin and the portrait kit require complete clothing and the regular skin mode", () => {
  const params = { top: "tank_top", bottom: "resort_shorts" };
  assert(fullyDressed({ params, atlas: {} }));
  for (const atlas of [
    { illustrated: true },
    { fit: { matte: true } },
    { chest: {} },
  ])
    assert(!fullyDressed({ params, atlas }));
  for (const top of [undefined, "bikini_top", "none"])
    assert(!fullyDressed({ params: { ...params, top } }));
  assert(!fullyDressed({ params: { ...params, bottom: "bikini_bottom" } }));
});

import { actFrame, routines, stageShow } from "./routine.js";
import { speechKeys, phonemes, syllables } from "./speech.js";

test("Smile passes through closed lips, leads with eyes, opens and fully releases authored weights", () => {
  const hero = poleTestHero(1),
    head = hero.scene.getObjectByName("Head");
  const keys = ["mouthSmile", "mouthUpperUp", "jawOpen", "eyeSquintRight"];
  const base = [0.61, 0.23, 0.31, 0.05];
  head.morphTargetDictionary = Object.fromEntries(keys.map((k, i) => [k, i]));
  head.morphTargetInfluences = base.slice();
  const s = {
    ...livingDefaults({ expression: "Smile", intensity: 100, speech: "Off" }),
    animate: true,
  };
  function read(cueTime) {
    const sample = withLife(hero, 2, () => head.morphTargetInfluences.slice(), {
      ...s,
      cueTime,
    });
    assert.deepEqual(head.morphTargetInfluences, base);
    return sample;
  }
  assert.deepEqual(read(0), base);
  assert.deepEqual(read(0.36).slice(0, 3), [0, 0, 0]);
  assert(read(0.36)[3] > base[3]);
  assert(read(0.63)[0] > 0 && read(0.63)[2] === 0);
  assert(read(1.55)[2] > 0.16);
  assert.deepEqual(read(3.5), base);
  assert.deepEqual(read(600), base);
});
test("Held vowels and consonants use independent native targets, with bounded crossfades and silence", () => {
  for (const [speech, id] of Object.entries(phonemes)) {
    const s = {
      ...livingDefaults({ speech, expression: "Smile", articulation: 100 }),
      animate: true,
    };
    const f = performanceFrame(s, 1.5, lifeFrame(1.5), lifeFrame(1.484));
    assert.equal(f.values["viseme_" + id], 1);
    assert.equal(f.values.mouthSmile, 0);
    assert.equal(f.blend.jawOpen, 1);
  }
  for (let phrase = 0; phrase < 4; phrase++) {
    for (let i = -10; i <= 300; i++) {
      const blend = syllables(i / 100, phrase);
      assert(Object.keys(blend).every((k) => speechKeys.includes(k)));
      const sum = Object.values(blend).reduce((a, b) => a + b, 0);
      assert(sum >= 0 && sum <= 1);
      if (i <= 0 || i >= 225) assert.equal(sum, 0);
    }
  }
});
test("Live phrases share a rest stance, walk plants one foot and the mixed performance includes all acts", () => {
  const s = livingDefaults({ personality: "Friendly + flirty" });
  const feet = [new Vector3(0.07, 0, 0), new Vector3(-0.07, 0, 0)];
  const names = new Set();
  for (let i = 0; i < 9; i++) {
    const frame = actFrame(i * 6, s, true, feet);
    names.add(frame.name);
    assert(
      frame.root.length() < 1e-6 && frame.steps.every((p) => p.length() < 1e-6),
    );
    assert.equal(frame.turn, 0);
  }
  assert.deepEqual(names, new Set(routines.slice(1)));
  s.routine = "Fabric caress";
  assert.equal(actFrame(1, s, false, feet).name, "Hands on hips");
  s.routine = "Sway walk";
  let last = actFrame(0, s, true, feet);
  for (let i = 1; i <= 600; i++) {
    const frame = actFrame(i / 100, s, true, feet);
    assert(
      frame.steps.some(
        (p, j) => p.y === 0 && p.distanceTo(last.steps[j]) < 1e-4,
      ),
    );
    assert(frame.root.distanceTo(last.root) < 0.005);
    last = frame;
  }
});
test("Live sequence drives the fitted rig and releases pose, accessories and material patches on stop", () => {
  for (const size of [0.7, 1.62]) {
    const { hero, bones, body } = fittedHero(size);
    hero.liveDressed = true;
    const hair = (hero.salon = new Mesh());
    hero.scene.add(hair);
    const original = bones.map((b) => b.quaternion.clone()),
      patch = body.material.onBeforeCompile;
    const s = livingDefaults({ personality: "Friendly + flirty" });
    const show = stageShow(hero, { weight: size }, s);
    let turned = false;
    for (let i = 0; i < 540; i++) {
      const cue = show.advance(0.1);
      if (
        cue.name === "Turn & shake" &&
        Math.abs(hero.scene.quaternion.y) > 0.99
      )
        turned = true;
      assert(bones.every((b) => b.matrixWorld.elements.every(Number.isFinite)));
    }
    assert(turned);
    show.reset();
    assert.equal(hero.liveMotion, undefined);
    assert.equal(body.material.onBeforeCompile, patch);
    assert.equal(hair.parent, hero.scene);
    assert(bones.every((b, i) => original[i].equals(b.quaternion)));
  }
});

import { sundayLook, plum, lilac } from "./sunday.js";
test("Sunday separates keep character identity, restore the dress and round-trip as editable pieces", () => {
  const base = {
    ...initial,
    weight: 1.58,
    shoeStyle: {},
    outfit: "office",
    shoes: "sneakers",
    makeup: 0,
    layers: {},
    accessories: [],
    earrings: "none",
    earringMetal: "silver",
    adornments: { frame: "oval" },
    surface: {},
    portrait: { smile: 0.44 },
  };
  const d = structuredClone(base);
  sundayLook(d);
  assert.equal(d.weight, base.weight);
  assert.deepEqual(d.portrait, base.portrait);
  assert.equal(d.adornments.frame, "oval");
  assert(d.adornments.manicure && d.adornments.purse && d.adornments.wedding);
  assert.equal(d.surface.paint.name, "Sunday Best");
  assert(chestSupport(d, buildParams(d, catalog)) > 0);
  assert.equal(d.adornments.purseColor, plum);
  assert.equal(heelStyle(d).color, plum);
  assert.deepEqual(d.layers.lingerie, {
    bra: "cone",
    brief: "polyester",
    hose: "whiteTights",
  });
  assert.equal(buildParams(d, catalog).garmentStyles.peplum_top.color, lilac);
  d.layers.finishes = {
    whiteTights: { gussetColor: "#f7f7fa", gussetOpacity: 0.87 },
    cone: { color: "#e1c1a0", cup: 0.65 },
  };
  d.layers.hidedress = true;
  assert.equal(buildParams(d, catalog).top, "bikini_top");
  assert.equal(selection(d, "bra").color, "#e1c1a0");
  delete d.layers.hidedress;
  wear(d, ["supportive", "whiteTights", "polyester"]);
  assert.equal(buildParams(d, catalog).top, "peplum_top");
  assert.equal(selection(d, "bra").id, "supportive");
  assert.equal(selection(d, "hose").id, "whiteTights");
  assert.deepEqual(unpack(preset(d, "Easter"), base).data, d);
  d.adornments.purseColor = "oops";
  assert.throws(() => unpack(preset(d, "Invalid"), base));
});
test("Stiletto boots share the heel editor and can be swapped for pumps", () => {
  const d = {
    ...initial,
    shoes: "heels",
    layers: {},
    shoeStyle: {
      heels: {
        type: 1,
        boot: true,
        height: 10,
        color: "#241925",
        pattern: "patent",
      },
    },
  };
  assert(existsSync("public/thumbs/int-boot.webp"));
  assert.equal(unpack(preset(d, "Boots"), d).data.shoeStyle.heels.boot, true);
  assert.equal(heelStyle(d).height, 10);
  d.layers.hideShoes = true;
  assert.equal(heelStyle(d), undefined);
  equip(d, "shoes", "heels");
  assert(!d.shoeStyle.heels.boot);
  assert.equal(heelStyle(d).color, "#241925");
});

import { beatMap } from "./disco-track.js";
import { runwayCue, runwayCamera } from "./catwalk.js";
import { runwayRoom } from "./runway.js";
import * as Stage from "three";

test("Runway travels the deck, dances at the review mark and returns on the musical clock", () => {
  const levels = new Float32Array(6000);
  for (let i = 0; i < 119; i++) levels[Math.round(i * 50.4)] = 1;
  const beats = beatMap({ levels, bpm: 120, offset: 0, rate: 100 });
  assert(Math.abs(beats(50.4) - 100) < 0.09);
  assert.equal(runwayCue(0).z, -3.2);
  assert.equal(runwayCue(8).z, -1.6);
  assert.equal(runwayCue(52).z, -1.6);
  assert.equal(runwayCue(64).z, -3.2);
  assert.equal(runwayCue(27).squat, 1);
  assert(runwayCue(27, 1).intensity > runwayCue(27, 0).intensity);
  for (let i = 0; i < 640; i++) {
    const b = i * 0.1,
      c = runwayCue(b);
    if (b >= 16 && b <= 44) assert.equal(c.z, 0);
    const camera = runwayCamera(b, c, 9 / 16);
    assert([...camera.from, ...camera.to].every(Number.isFinite));
  }
});
test("Runway seeks, follows the knees and restores the editor on exit", () => {
  for (const weight of [0.8, 1.55]) {
    const { hero, bones } = fittedHero(weight);
    const scene = new Stage.Scene(),
      light = new Stage.DirectionalLight(),
      camera = new Stage.PerspectiveCamera();
    scene.add(hero.scene, light);
    const rest = bones.map((b) => b.quaternion.clone());
    const room = runwayRoom(scene, hero, { weight }, motionDefaults);
    assert.equal(light.visible, false);
    const draw = (beat, name = "Runway show") =>
      room.draw(beat, 0.6, 1, camera, name, false, true);
    assert.equal(draw(51), "Runway walk");
    assert.equal(draw(27), "Wide squat");
    const pos = (name) =>
      hero.scene.getObjectByName(name).getWorldPosition(new Vector3());
    for (const side of ["Left", "Right"]) {
      const d = pos(side + "Hand").distanceTo(pos(side + "Leg")) / hero.height;
      assert(d < 0.16, "hand distance " + d);
    }
    const foot = pos("LeftFoot");
    draw(4, "Disco reach");
    draw(27);
    assert(foot.distanceTo(pos("LeftFoot")) < 1e-5);
    room.dispose();
    assert.equal(light.visible, true);
    assert.equal(scene.children.length, 2);
    assert(hero.scene.parent === scene);
    bones.forEach((b, i) =>
      assert(b.quaternion.angleTo(rest[i]) < 1e-6, b.name),
    );
  }
});
