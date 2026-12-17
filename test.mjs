import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const p = await b.newPage();
p.on("console", (m) => console.log(m.text().slice(0, 850))).on(
  "pageerror",
  (e) => console.log(e.message.slice(0, 500)),
);
p.on("response", (r) => {
  if (r.status() >= 400) console.log(r.url());
}).on("requestfailed", (r) => console.log(r.url()));
await p.goto("http://localhost:3000");
await p.click("#free");
await p.waitForSelector("#export:enabled", { timeout: 90000 });
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const activeFeature = () => p.getAttribute("aside", "data-tab");
const originalFeature = await activeFeature();
assert.notEqual(originalFeature, "Nose");
const stage = await p.locator("#modelView > canvas").boundingBox();
const noseX = stage.x + stage.width / 2;
const noseY = stage.y + stage.height / 2;
await p.mouse.click(noseX, noseY);
assert.equal(await activeFeature(), originalFeature);
await p.mouse.dblclick(noseX, noseY);
assert.equal(await activeFeature(), "Nose");
await p.fill("#slider0", "73");
await p.waitForSelector("#export:enabled");
await p.click("#undo");
assert.equal(await p.inputValue("#slider0"), "50");
await p.click("#redo");
assert.equal(await p.inputValue("#slider0"), "73");
assert.equal(await p.locator("#views").count(), 0);
await p.waitForSelector("#export:enabled", { timeout: 90000 });
const selectTab = (label) =>
  p
    .locator("nav button,#regions button")
    .filter({ hasText: new RegExp("^" + label + "$") })
    .click();
const choose = (name) =>
  p.locator('.picker button[title="' + name + '"]').click();
assert.equal(await p.locator(".picker img").count(), 24);
// Only sample the stage so the category rail and slider values do not
// influence comparisons of the camera before and after each gesture.
const view = () =>
  p.screenshot({ clip: { x: 300, y: 210, width: 400, height: 300 } });
const initial = await view();
await p.mouse.move(515, 360);
await p.mouse.wheel(0, -200);
await p.waitForTimeout(240);
const zoomed = await view();
assert(!initial.equals(zoomed));
await p.mouse.down({ button: "right" });
await p.mouse.move(550, 405, { steps: 3 });
await p.mouse.up({ button: "right" });
const panned = await view();
assert(!zoomed.equals(panned));
await p.mouse.down();
await p.mouse.move(630, 375, { steps: 3 });
await p.mouse.up();
const rotated = await view();
assert(!panned.equals(rotated));
assert.equal(await activeFeature(), "Nose");
await selectTab("Outfit");
assert((await view()).equals(rotated));
await p.click("#home");
const fitted = await view();
assert(!fitted.equals(rotated));
await p.mouse.dblclick(515, 185);
assert(!(await view()).equals(fitted));
await selectTab("Nose");
await choose("Button");
assert.equal(await p.inputValue("#slider0"), "42");
assert.equal(await p.inputValue("#slider1"), "24");
await p.click("#undo");
assert.equal(await p.inputValue("#slider0"), "73");
assert.equal(await p.inputValue("#slider1"), "50");
await p.click("#redo");
await p.click('[data-mode="adjust"]');
assert.equal(await p.locator(".picker").isVisible(), false);
await p.fill("#slider0", "60");
await selectTab("Eyes");
await choose("Almond");
await selectTab("Nose");
assert.equal(await p.inputValue("#slider0"), "60");
assert.equal(await p.inputValue("#slider1"), "24");
await selectTab("Body");
const preserved = async () =>
  Promise.all([0, 1, 4].map((i) => p.inputValue("#slider" + i)));
const bodyBefore = await preserved();
await choose("Absolute unit");
assert.equal(await p.inputValue("#slider2"), "100");
assert.equal(await p.inputValue("#slider3"), "92");
assert.deepEqual(await preserved(), bodyBefore);
await choose("Morbidly obese");
assert.equal(await p.inputValue("#slider3"), "180");
await p.click("#undo");
assert.equal(await p.inputValue("#slider3"), "92");

await selectTab("Face");
await p.click('[data-mode="presets"]');
for (const sex of ["Female", "Male"]) {
  await p.getByRole("button", { name: sex, exact: true }).click();
  assert.equal(await p.locator("aside details .gallery button").count(), 10);
}
await p.click("aside details .gallery button");
await p.click('aside summary:text("Describe your character")');
await p.fill(
  "#brief",
  "tall white male, 260 lbs, short blond hair parted to the side, 52 years old, Dutch heritage",
);
await p.click(".prompt button");
await p.click('nav button:text("Body")');
assert.equal(await p.inputValue("#slider4"), "52");
await choose("Morbidly obese");
assert.equal(await p.inputValue("#slider3"), "180");
const part = (label) =>
  p
    .locator("#regions")
    .getByRole("button", { name: label, exact: true })
    .click();
const build = (label) =>
  p
    .locator(".builds")
    .getByRole("button", { name: label, exact: true })
    .click();
await part("Breasts");
await p.fill("#slider0", "250");
await part("Backside");
await p.fill("#slider4", "81");
assert.equal(await p.inputValue("#slider4"), "81");
await part("Abdomen");
await build("Low & full");
assert.equal(await p.inputValue("#slider3"), "65");
await p.fill("#slider3", "76");
assert.equal(await p.inputValue("#slider1"), "84");
await part("Backside");
await build("Lifted");
assert.equal(await p.inputValue("#slider5"), "45");
await p.fill("#slider5", "62");
assert.equal(await p.inputValue("#slider1"), "84");
await p.fill("#slider1", "78");
await selectTab("Outfit");
assert.equal(await p.locator("aside .gallery button").count(), 39);
await p.locator('button[title="Streetwear"]').click();
await part("Shoes");
assert.equal(await p.locator("aside .gallery button").count(), 15);
await p.locator('button[title="Sneakers"]').click();
await p.waitForSelector("#export:enabled", { timeout: 90000 });
const dressed = await p.evaluate(() => JSON.parse(localStorage.forma).data);
assert.equal(dressed.outfit, "street");
assert.equal(dressed.shoes, "sneakers");
assert.equal(dressed.breastSize, 2.5);
assert.equal(dressed.apronFold, 0.76);
assert.equal(dressed.seatFold, 0.62);
await part("Looks");
await p.click(".basepick");
await selectTab("Hair");
await part("Facial hair");
await p.locator('button[title="Full beard"]').click();
await part("Body hair");
await build("Dense");
assert.equal(await p.inputValue("#slider1"), "95");
const draft = await p.evaluate(() => JSON.parse(localStorage.forma).data);
assert.equal(draft.lift, 0.78);
assert.equal(draft.hang, 0.84);
assert.equal(draft.facialHair, "full_beard");
assert.equal(draft.outfit, "none");
assert.equal(draft.shoes, "none");
await p.waitForSelector("#export:enabled", { timeout: 90000 });

let [download] = await Promise.all([
  p.waitForEvent("download"),
  p.click("#export"),
]);
let bytes = await readFile(await download.path());
assert.equal(bytes.toString("ascii", 0, 4), "glTF");
let model = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
assert(model.meshes.length && model.skins.length);
console.log("GLB", bytes.length, model.meshes.length, model.skins.length);
const bin = 28 + bytes.readUInt32LE(12);
const skin = model.materials.find((m) => m.name === "Skin");
const img =
  model.images[
    model.textures[skin.pbrMetallicRoughness.baseColorTexture.index].source
  ];
assert.equal(img.name, "skin-hair.png");
assert.equal(
  bytes.readUInt32BE(bin + model.bufferViews[img.bufferView].byteOffset),
  0x89504e47,
);
assert(model.materials.some((m) => m.name === "Bikini top"));
assert(!model.materials.some((m) => m.name.includes("shorts")));
const positions =
  model.accessors[model.meshes[0].primitives[0].attributes.POSITION];
const offset =
  bin +
  (model.bufferViews[positions.bufferView].byteOffset || 0) +
  (positions.byteOffset || 0);
for (let i = 0; i < positions.count * 3; i++) {
  const v = bytes.readFloatLE(offset + 4 * i);
  assert(
    Number.isFinite(v) &&
      v >= positions.min[i % 3] &&
      v <= positions.max[i % 3],
  );
}
const original = await p.inputValue("#title");
await p.click("#new");
await p.click('button.frameChoice:has-text("Balanced")');
await p.click("#next");
await p.click("#back");
assert.equal(
  await p.locator(".frameChoice[aria-pressed=true]").textContent(),
  "Balanced",
);
for (let i = 0; i < 19; i++) {
  assert.equal(
    await p.locator(".quest progress").getAttribute("value"),
    String(i + 1),
  );
  if (i === 5 || i === 6) {
    await p.fill("#pick input", "300");
    assert.equal(await p.locator("#pick output").textContent(), "300");
  }
  if (i === 8) await p.click("#roll");
  if (i === 18) await p.fill("#pick input", "Rae");
  await p.click("#next");
}
assert.equal(await p.inputValue("#title"), "Rae");
await p.waitForSelector("#export:enabled", { timeout: 90000 });
const [extreme] = await Promise.all([
  p.waitForEvent("download"),
  p.click("#export"),
]);
const extremeBytes = await readFile(await extreme.path());
const extremeModel = JSON.parse(
  extremeBytes.toString("utf8", 20, 20 + extremeBytes.readUInt32LE(12)),
);
const shape =
  extremeModel.accessors[
    extremeModel.meshes[0].primitives[0].attributes.POSITION
  ];
assert(shape.min[2] < -0.22 && shape.max[2] > 0.31);
await p.click("#recover");
assert.equal(await p.inputValue("#title"), original);
await b.close();
