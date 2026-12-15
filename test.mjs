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
await p.waitForSelector("#export:enabled", { timeout: 22000 });
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
await p.mouse.click(492, 374);
console.log(await p.textContent("h2"));
assert.equal((await p.textContent("h2")).trim(), "Nose");
await p.fill("#slider0", "73");
await p.waitForSelector("#export:enabled");
await p.click("#undo");
assert.equal(await p.inputValue("#slider0"), "50");
await p.click("#redo");
assert.equal(await p.inputValue("#slider0"), "73");
await p.click('nav button:text("Face")');
await p.click('aside summary:text("Starting faces")');
for (const sex of ["Female", "Male"]) {
  await p.getByRole("button", { name: sex, exact: true }).click();
  assert.equal(await p.locator("aside details .gallery button").count(), 10);
}
await p.click("aside details .gallery button");
await p.fill(
  "#brief",
  "tall white male, 260 lbs, short blond hair parted to the side, 52 years old, Dutch heritage",
);
await p.click(".prompt button");
await p.click('nav button:text("Body")');
assert.equal(await p.inputValue("#slider4"), "52");
await p.fill("#slider3", "180");
await p.waitForSelector("#export:enabled", { timeout: 45000 });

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
await b.close();
