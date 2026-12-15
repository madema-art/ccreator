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

import { choices, groups, recipes } from "./features.js";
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

import { looks, footwear } from "./wardrobe.js";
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
