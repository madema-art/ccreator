// Verify an exported base outfit, including the skin pixels under the mesh.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const files = process.argv.slice(2);
assert(files.length, "Pass one or more GLBs with a bikini");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage();
  for (const path of files) {
    const bytes = await readFile(path);
    const length = bytes.readUInt32LE(12);
    const model = JSON.parse(bytes.toString("utf8", 20, 20 + length));
    const names = model.materials.map((m) => m.name);
    for (const part of ["Bikini top", "Bikini bottom"])
      assert.equal(
        names.filter((m) => m === part).length,
        1,
        path + " " + part,
      );
    assert(!names.includes("Briefs"), path);
    const skin = model.materials.find(
      (m) => m.name === "Skin",
    ).pbrMetallicRoughness;
    const image =
      model.images[model.textures[skin.baseColorTexture.index].source];
    const view = model.bufferViews[image.bufferView];
    const start = 28 + length + (view.byteOffset || 0);
    const count = await page.evaluate(
      async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const ctx = new OffscreenCanvas(img.width, img.height).getContext("2d");
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, img.width, img.height);
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const rgb = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
          if (rgb === 0x31343e || rgb === 0x424650) count++;
        }
        return count;
      },
      "data:" +
        image.mimeType +
        ";base64," +
        bytes.toString("base64", start, start + view.byteLength),
    );
    // Allow coincidental matches in hair and skin. The old bands filled over 100k pixels.
    assert(
      count < 100,
      path + " contains painted underwear (" + count + " pixels)",
    );
    console.log(path, "one bikini, no duplicate bands");
  }
} finally {
  await browser.close();
}
