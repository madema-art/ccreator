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
    await page.screenshot({ path: "work/matte.png" });
  await click("Wardrobe");
  assert.equal(await page.locator(".worn").count(), 0);
  await click("Lingerie");
  assert.equal(
    await page.locator(".removeOutfit").getAttribute("aria-pressed"),
    "true",
  );
  await click("Edit areolas");
  assert(await page.locator(".areola[open]").isVisible());
  await click("Oval");
  await click("Berry pigment");
  await page.getByLabel("Areola size", { exact: true }).fill("65");
  await page.getByLabel("Pigment strength", { exact: true }).fill("100");
  const pigment = (await draft()).surface.areola;
  assert.equal(pigment.color, "#884455");
  assert.equal(pigment.size, 0.65);
  assert.equal(pigment.shape, 0.77);
  await click("Reset areolas");
  assert.deepEqual((await draft()).surface.areola, {});
  await page.click("#undo");
  assert.deepEqual((await draft()).surface.areola, pigment);
  await ready();
  if (process.env.CHECK_IMAGES)
    await page.screenshot({ path: "work/matte-controls.png" });
  await click("Body");
  await page.fill("#slider3", "140");
  await ready();
  if (process.env.CHECK_IMAGES)
    await page.screenshot({ path: "work/matte-large.png" });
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
  const material = glb.materials[skin.material];
  assert(!material.extensions?.KHR_materials_unlit);
  assert.equal(skin.attributes.COLOR_0, undefined);
  const pbr = material.pbrMetallicRoughness;
  assert.equal(pbr.roughnessFactor, 1);
  assert.equal(pbr.metallicFactor, 0);
  const texture = glb.textures[pbr.baseColorTexture.index];
  const view = glb.bufferViews[glb.images[texture.source].bufferView];
  const offset = 28 + bytes.readUInt32LE(12) + view.byteOffset;
  const pixels = await page.evaluate(
    async (data) => {
      const png = await (await fetch("data:image/png;base64," + data)).blob();
      const bitmap = await createImageBitmap(png);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      return [666.45, 892.2, 779].map((x) =>
        Array.from(
          ctx.getImageData(
            (x * bitmap.width) / 2048,
            (619 * bitmap.height) / 2048,
            1,
            1,
          ).data,
        ),
      );
    },
    bytes.subarray(offset, offset + view.byteLength).toString("base64"),
  );
  for (const center of pixels.slice(0, 2)) {
    for (const [i, expected] of [136, 68, 85, 255].entries())
      assert(Math.abs(center[i] - expected) < 8, JSON.stringify(pixels));
    assert.notDeepEqual(center, pixels[2]);
  }
  assert(glb.skins.length);
  await click("Outfit");
  await click("Restore outfit");
  const restored = await draft();
  assert.equal(restored.outfit, "street");
  assert.equal(restored.shoes, "heels");
  assert.equal(restored.weight, 1.4);
  assert.deepEqual(restored.surface.areola, pigment);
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
  assert.deepEqual(dressed.surface.areola, pigment);
  for (const k of ["age", "hair", "tissue", "modifiers"])
    assert.deepEqual(dressed[k], removed[k]);
  assert.deepEqual(errors, []);
  console.log(
    "Guide, undo/redo, wardrobe, sculpt, areolas, matte GLB, reload and dress passed",
  );
} finally {
  await browser.close();
}
