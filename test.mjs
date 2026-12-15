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
let [download] = await Promise.all([
  p.waitForEvent("download"),
  p.click("#export"),
]);
let bytes = await readFile(await download.path());
assert.equal(bytes.toString("ascii", 0, 4), "glTF");
let model = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
assert(model.meshes.length && model.skins.length);
console.log("GLB", bytes.length, model.meshes.length, model.skins.length);
await b.close();
