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
