import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
const data = {
  age: 0.53,
  weight: 1.4,
  outfit: "none",
  layers: {},
  shoes: "none",
  hair: "none",
};
const dir = "work/basics";
mkdirSync(dir, { recursive: true });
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
  const slider = (name, n) =>
    p.locator(`input[aria-label="${name}"]`).fill(String(n));
  const openPiece = (name) =>
    p.locator("aside summary").filter({ hasText: name }).click();
  async function checkExport(name, top, bottom) {
    await ready();
    const [d] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#export"),
    ]);
    const path = dir + "/" + name + ".glb";
    await d.saveAs(path);
    const bytes = readFileSync(path);
    const glb = JSON.parse(
      bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
    );
    const materials = glb.meshes.flatMap((m) =>
      m.primitives.map((q) => glb.materials[q.material]),
    );
    assert(!materials.some((m) => /Bikini/.test(m.name)));
    for (const [id, alpha] of [
      ["Micro top", top],
      ["Fitted brief", bottom],
    ]) {
      const items = materials.filter((m) => m.name === id);
      assert.equal(items.length, alpha ? 1 : 0);
      if (alpha) {
        const texture =
          glb.textures[items[0].pbrMetallicRoughness.baseColorTexture.index];
        const sampler = glb.samplers[texture.sampler];
        assert.equal(sampler.wrapS, 33071);
        assert.equal(sampler.wrapT, id === "Micro top" ? 33071 : 10497);
        assert.equal(items[0].pbrMetallicRoughness.baseColorFactor[3], alpha);
        assert.equal(
          items[0].alphaMode,
          alpha < 1 ? "BLEND" : id === "Micro top" ? "MASK" : "OPAQUE",
        );
      }
    }
    console.log("verified", name);
  }
  await ready();
  await tab("Outfit");
  await openPiece("Micro bottom");
  await p.locator("aside").screenshot({ path: dir + "/editor.png" });
  await checkExport("default", 1, 1);
  await slider("Gusset width", 28);
  await slider("Waist height", 66);
  await slider("Panel coverage", 40);
  await slider("Micro bottom color", "#aa1155");
  await slider("Micro bottom opacity", 63);
  await openPiece("Micro top");
  await slider("Cup coverage", 65);
  await slider("Micro top opacity", 55);
  await checkExport("sheer", 0.55, 0.63);
  await button("Topless");
  await button("Inspect breasts");
  await ready();
  await slider("Both · lower to higher", 63);
  await ready();
  await p.reload();
  await ready();
  assert.equal((await state()).layers.topless, true);
  assert.equal((await state()).surface.areola.vertical, 0.63);
  await checkExport("fitting", 0, 0.63);
  await tab("Body");
  await button("Breasts");
  await button("Restore top");
  await ready();
  assert(!(await state()).layers.topless);
  assert.equal((await state()).basics.bottom.color, "#aa1155");
  assert.equal((await state()).gusset, 0.28);
  await checkExport("restored", 0.55, 0.63);
  assert.deepEqual(errors, []);
  console.log("Base layers, fit controls and saved outfit verified");
} finally {
  await browser.close();
}
