import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1330, height: 870 },
  });
  page.setDefaultTimeout(90000);
  const errors = [];
  page
    .on("pageerror", (e) => errors.push(e.message))
    .on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 300));
    });
  await page.addInitScript(() => {
    localStorage.formaGuide ??= JSON.stringify({ step: 16 });
    localStorage.forma ??= JSON.stringify({
      title: "Model",
      data: {
        weight: 0.63,
        age: 0.48,
        hair: "bob01",
        outfit: "street",
        shoes: "heels",
        earrings: "studs",
        accessories: ["sport_socks", "neck_scarf"],
        tissue: { "Shoulder width": 0.49 },
      },
    });
  });
  const draft = () => page.evaluate(() => JSON.parse(localStorage.forma).data);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const ready = () => page.waitForSelector("#export:enabled");
  await page.goto(process.env.STUDIO_URL || "http://127.0.0.1:3000");
  await click("No clothing");
  const removed = await draft();
  assert.equal(removed.outfit, "no_clothing");
  assert.equal(removed.shoes, "none");
  assert.deepEqual(removed.layers, {});
  assert.deepEqual(removed.accessories, []);
  assert.equal(removed.earrings, "none");
  await page.click("#undo");
  assert.equal((await draft()).shoes, "heels");
  assert.equal((await draft()).outfit, "street");
  await page.click("#redo");
  await page.click("#free");
  await ready();
  await page.click("#home");
  await click("Outfit");
  assert.equal(
    await page.locator(".removeOutfit").getAttribute("aria-pressed"),
    "true",
  );
  if (process.env.CHECK_IMAGES)
    await page.screenshot({ path: "work/illustrated.png" });
  await click("Wardrobe");
  assert.equal(await page.locator(".worn").count(), 0);
  await click("Lingerie");
  assert.equal(
    await page.locator(".removeOutfit").getAttribute("aria-pressed"),
    "true",
  );
  await click("Body");
  await page.fill("#slider3", "140");
  await ready();
  if (process.env.CHECK_IMAGES)
    await page.screenshot({ path: "work/illustrated-large.png" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#export"),
  ]);
  const bytes = await readFile(await download.path());
  const glb = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  const materials = glb.materials.map((m) => m.name);
  console.log("Export materials", materials);
  assert(
    !materials.some((m) =>
      /bikini|brief|shoe|waist|heel|sock|scarf|jacket|underwear/i.test(m),
    ),
  );
  assert(materials.includes("Hair"));
  const skin = glb.meshes[0].primitives.find(
    (p) => materials[p.material] === "Skin",
  );
  assert(glb.materials[skin.material].extensions.KHR_materials_unlit);
  const color = glb.accessors[skin.attributes.COLOR_0];
  assert.equal(color.count, glb.accessors[skin.attributes.POSITION].count);
  assert(color.normalized && color.type === "VEC4");
  assert(glb.skins.length);
  await click("Outfit");
  await click("Restore outfit");
  const restored = await draft();
  assert.equal(restored.outfit, "street");
  assert.equal(restored.shoes, "heels");
  assert.equal(restored.weight, 1.4);
  assert.deepEqual(restored.accessories, ["sport_socks", "neck_scarf"]);
  await ready();
  await page.click("#undo");
  assert.equal((await draft()).outfit, "no_clothing");
  await page.reload();
  await ready();
  assert.equal((await draft()).outfit, "no_clothing");
  await click("Outfit");
  await click("Bikini & bare feet");
  await ready();
  const dressed = await draft();
  assert.equal(dressed.outfit, "none");
  assert.equal(dressed.weight, 1.4);
  for (const k of ["age", "hair", "tissue", "modifiers"])
    assert.deepEqual(dressed[k], removed[k]);
  assert.deepEqual(errors, []);
  console.log(
    "Guide, undo/redo, wardrobe, sculpt, GLB, reload and dress passed",
  );
} finally {
  await browser.close();
}
