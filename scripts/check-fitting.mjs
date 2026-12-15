import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { wear, ensembles } from "../intimates.js";
const dir = "work/fitting";
mkdirSync(dir, { recursive: true });
const sample = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2])).data
  : { gender: 0, age: 0.53, weight: 1.8, hang: 1, pelvis: 0.78 };
const data = {
  ...sample,
  hair: "salonWaves",
  layers: {},
  stance: 0,
  gusset: 0.5,
  shoes: "none",
};
wear(data, ensembles.ivory.slice(1), true);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1460, height: 940 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  }).on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  p.setDefaultTimeout(120000);
  await p.addInitScript(
    (data) =>
      (localStorage.forma ??= JSON.stringify({ data, title: "Fit test" })),
    data,
  );
  await p.goto(process.env.STUDIO_URL || "http://localhost:3000/");
  const ready = () => p.waitForSelector("#export:enabled");
  const state = () => p.evaluate(() => JSON.parse(localStorage.forma).data);
  const button = (s) =>
    p.getByRole("button", { name: s, exact: true }).first().click();
  const tab = (name) =>
    p.locator("nav button").filter({ hasText: name }).first().click();
  const shot = (name) => p.screenshot({ path: dir + "/" + name + ".png" });
  await ready();
  console.log("loaded");
  await tab("Body");
  await button("Pelvis");
  await button("Inspect fit");
  await ready();
  assert.equal((await state()).stance, 0.82);
  await shot("inspection");
  await button("Underside");
  await button("Wide");
  await ready();
  assert.equal((await state()).stance, 1);
  await p.click("#undo");
  assert.equal((await state()).stance, 0.82);
  await p.click("#redo");
  await button("Minimal brief");
  await p.getByLabel("Pelvic contour", { exact: true }).fill("69");
  await p.getByLabel("Gusset width", { exact: true }).fill("77");
  await p.getByLabel("Upper inner thighs", { exact: true }).fill("42");
  await p.getByLabel("Mons projection", { exact: true }).fill("60");
  await ready();
  await shot("wide");
  await button("Rest");
  await ready();
  assert.equal((await state()).stance, 0);
  await button("Wide");
  await ready();
  console.log("pelvis controls passed");
  await p.click("#home");
  await tab("Hair");
  await p.locator('aside [title="Coil halo"]').click();
  await p.locator("summary").filter({ hasText: "Shape & highlights" }).click();
  await p.getByLabel("Highlights", { exact: true }).fill("89");
  await ready();
  await shot("salon");
  await p.reload();
  await ready();
  const saved = await state();
  assert.equal(saved.tissue["Pelvic contour"], 0.69);
  assert.equal(saved.layers.lingerie.brief, "minimal");
  assert.equal(saved.gusset, 0.77);
  assert.equal(saved.stance, 1);
  assert.equal(saved.hairDesign.highlights, 0.89);
  assert.equal(saved.hair, "salonCloud");
  console.log("saved");
  const [d] = await Promise.all([
    p.waitForEvent("download"),
    p.click("#export"),
  ]);
  await d.saveAs(dir + "/fit.glb");
  const bytes = readFileSync(dir + "/fit.glb"),
    len = bytes.readUInt32LE(12),
    json = JSON.parse(bytes.toString("utf8", 20, 20 + len));
  const names = json.materials.map((m) => m.name);
  assert(
    !names.includes("Bikini bottom") && !names.includes("Bikini waist ties"),
  );
  const brief = json.meshes[0].primitives.filter(
    (part) => names[part.material] === "Fitted brief",
  );
  assert.equal(brief.length, 1);
  assert.equal(json.materials[brief[0].material].alphaMode, "OPAQUE");
  const skin = json.meshes[0].primitives.find(
    (part) => names[part.material] === "Skin",
  );
  for (const part of [skin, brief[0]]) {
    const n = json.accessors[part.attributes.POSITION].count;
    for (const id of Object.values(part.attributes))
      assert.equal(json.accessors[id].count, n);
    const weights = json.accessors[part.attributes.WEIGHTS_0],
      view = json.bufferViews[weights.bufferView];
    const data = new Float32Array(
      bytes.buffer,
      bytes.byteOffset + 28 + len + view.byteOffset,
      n * 4,
    );
    for (let i = 0; i < data.length; i += 4)
      assert(
        Math.abs(data[i] + data[i + 1] + data[i + 2] + data[i + 3] - 1) <
          0.0001,
      );
  }
  const hair = json.meshes[0].primitives.find(
    (part) => names[part.material] === "Hair",
  );
  assert(hair);
  const a = json.accessors[hair.attributes.JOINTS_0];
  const joint = bytes.readUInt16LE(
    28 + len + json.bufferViews[a.bufferView].byteOffset,
  );
  assert.equal(json.nodes[json.skins[0].joints[joint]].name, "Head");
  assert.equal(json.accessors[hair.attributes.COLOR_0].count, a.count);
  assert.equal(
    json.accessors[hair.indices].componentType,
    a.count >= 65536 ? 5125 : 5123,
  );
  assert.deepEqual(errors, []);
  console.log("Passed stance, fit, hair, persistence, export", a.count);
} finally {
  await browser.close();
}
