import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fitFace, measure } from "./face-geometry.js";
const c = JSON.parse(
  readFileSync(new URL("./face-calibration.json", import.meta.url)),
);
test("landmark measurements ignore scale, translation and camera roll", () => {
  const points = Array.from({ length: 478 }, (_, i) => [
    i % 31,
    Math.floor(i / 31),
    i % 5,
  ]);
  points[33] = [5, 6, 1];
  points[263] = [24, 6, 1];
  const before = measure(points).features;
  const after = measure(
    points.map(([x, y, z]) => [15 + 4 * x - 3 * y, 50 + 3 * x + 4 * y, z * 5]),
  ).features;
  for (const name in before)
    assert(Math.abs(before[name] - after[name]) < 1e-6, name);
});
test("an identical portrait keeps the neutral shape, changes drive independent controls", () => {
  const zero = fitFace(c, c.base, c.base);
  assert(Object.values(zero).every((v) => v === 0));
  const target = {
    ...c.base,
    mouthWidth: c.base.mouthWidth + 4,
    eyeOpen: c.base.eyeOpen - 2,
    noseWidth: c.base.noseWidth + 3,
    nostrils: c.base.nostrils + 2,
  };
  const out = fitFace(c, target, c.base);
  assert(out["mouth/mouth-scale-horiz"] > 0.2);
  assert(out["nose/nose-scale-horiz"] > 0.1);
  assert(out["eyes/eye-height2"] < 0);
  assert.equal(out["eyes/eye-height2"], out["eyes/eye-height2:decr|incr"]);
});
test("extreme inputs stay within the native ranges, including the refinement pass", () => {
  const ids = new Set(
    JSON.parse(readFileSync("public/assets/catalog.json")).sliders.flatMap(
      (g) => g.sliders.map((s) => s.id),
    ),
  );
  for (const direction of [-1, 1]) {
    const target = Object.fromEntries(
      Object.keys(c.base).map((k) => [k, direction * 1e3]),
    );
    const out = fitFace(c, target, c.male, fitFace(c, target, c.base));
    for (const [id, value] of Object.entries(out)) {
      assert(ids.has(id), id);
      assert(Number.isFinite(value) && Math.abs(value) <= 0.75, id);
      if (id.includes("eye-height3")) assert(Math.abs(value) <= 0.18);
    }
  }
});
