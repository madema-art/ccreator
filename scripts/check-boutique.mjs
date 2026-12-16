import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
mkdirSync("work/boutique", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1430, height: 890 } });
p.setDefaultTimeout(105000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message)).on("console", (m) => {
  if (m.type() === "error") {
    console.log(m.text());
    errors.push(m.text());
  }
});
try {
  await p.addInitScript(
    () =>
      (localStorage.forma ??= JSON.stringify({
        data: { age: 0.54, gender: 0, weight: 0.53, breastSize: 0.68 },
        title: "Studio",
      })),
  );
  await p.goto("http://localhost:3000/");
  const ready = () => p.waitForSelector("#export:enabled");
  const click = async (s) => p.locator(s).first().click();
  const part = async (name) =>
    p.locator("#regions button").filter({ hasText: name }).first().click();
  const capture = async (name) => {
    await p.waitForTimeout(150);
    await p
      .locator("aside")
      .screenshot({ path: "work/boutique/" + name + ".png" });
  };
  const wear = (title) => click('aside button[title="' + title + '"]');
  const state = () => p.evaluate(() => JSON.parse(localStorage.forma).data);
  await ready();
  await p.click("#home");
  await p.locator("nav button").filter({ hasText: "Outfit" }).click();
  await part("Lingerie");
  await capture("store");
  await wear("Midnight");
  await click(".tryon button");
  await capture("details");
  await p.fill('[aria-label="Opacity"]', "59");
  await p.fill('[aria-label="Push-up lift"]', "75");
  await p.selectOption("aside select:visible", "Satin");
  await p.fill('[aria-label="Trim color"]', "#e9bca1");
  await p.getByRole("button", { name: "Garnet", exact: true }).click();
  await ready();
  assert.equal((await state()).layers.finishes.bloom.opacity, 0.59);
  await p.click("#undo");
  assert.equal((await state()).layers.finishes.bloom.color, undefined);
  await p.click("#redo");
  await p.getByRole("button", { name: "Babydolls", exact: true }).click();
  await wear("Empire mini");
  await part("Shoes");
  await wear("Block");
  await p.fill('[aria-label="Heel height"]', "9");
  await p.selectOption("aside select:visible", "patent");
  await p.getByRole("button", { name: "Garnet", exact: true }).click();
  await capture("shoes");
  await ready();
  const settings = await state();
  await p.screenshot({ path: "work/boutique/look.png" });
  await p.reload();
  await ready();
  assert.deepEqual((await state()).layers, settings.layers);
  assert.deepEqual((await state()).shoeStyle, settings.shoeStyle);
  const [d] = await Promise.all([
    p.waitForEvent("download"),
    p.click("#export"),
  ]);
  await d.saveAs("work/boutique/combined.glb");
  const bytes = readFileSync("work/boutique/combined.glb");
  const model = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  const skirt = model.meshes[0].primitives.find(
    (part) => model.materials[part.material].name === "Empire mini",
  );
  assert.equal(model.materials[skirt.material].alphaMode, "BLEND");
  assert.ok(
    skirt.attributes.JOINTS_0 !== undefined &&
      skirt.attributes.WEIGHTS_0 !== undefined,
  );
  assert.ok(model.materials.some((m) => m.name === "Heels"));
  assert.deepEqual(errors, []);
  console.log(
    "Passed edit, undo/redo, layering, heels, persistence and export",
  );
} finally {
  await browser.close();
}
