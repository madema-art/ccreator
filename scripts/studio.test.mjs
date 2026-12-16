import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1420, height: 870 } });
const errors = [];
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
p.on("pageerror", (e) => errors.push(e.message)).on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 200));
});
p.setDefaultTimeout(120000);
const shot = async (name) => {
  await p.waitForTimeout(400);
  await p.screenshot({ path: "/tmp/" + name + ".png" });
};
const ready = () => p.waitForSelector("#export:enabled");
const nav = (name) =>
  p
    .locator("nav button")
    .filter({ hasText: new RegExp("^" + name + "$") })
    .click();
const press = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const draft = () => p.evaluate(() => JSON.parse(localStorage.forma).data);
try {
  await p.goto("http://localhost:3000");
  await p.click("#free");
  await ready();
  await press("Presets");
  await p.locator('summary:text("Facial heritage")').click();
  await press("Sofia");
  await p.getByRole("slider", { name: "Blend portraits" }).fill("36");
  assert.equal((await draft()).portraits.amount, 0.36);
  await nav("Skin");
  await p.locator(".hex").fill("#9752db");
  await p.locator(".hex").press("Enter");
  await ready();
  assert.equal((await draft()).surface.tone, "#9752db");
  await press("Natural variation");
  await ready();
  await shot("variation");
  await press("Makeup");
  await press("Old Hollywood");
  await ready();
  await p.waitForSelector(".makeupGrid img[src]");
  await shot("look");
  await nav("Body");
  await press("Distribution");
  await p.locator('summary:text("Neck & upper back")').click();
  await p.getByRole("slider", { name: "Dorsocervical pad" }).fill("97");
  await press("Shoulders");
  await p.getByRole("slider", { name: "Shoulder width" }).fill("95");
  await p.click("#home");
  await shot("bodyUI");
  await nav("Outfit");
  await press("Wardrobe");
  await p.locator('summary:text("Tops")').click();
  await press("Lace top");
  await p.locator('summary:text("Bottoms")').click();
  await press("Fitted mini skirt");
  await press("Solo");
  assert.equal((await draft()).layers.solo, "top");
  await press("All");
  await press("Hide");
  assert.equal((await draft()).layers.hidetop, true);
  await press("Show");
  await ready();
  await shot("wardrobeUI");
  await press("Jewelry");
  await press("Big hoops");
  await press("Gold necklace");
  await ready();
  await shot("jewels");
  await p.click("#library");
  await press("Save copy");
  const [d] = await Promise.all([
    p.waitForEvent("download"),
    press("Download"),
  ]);
  const json = JSON.parse(fs.readFileSync(await d.path()));
  assert.equal(json.data.tissue["Shoulder width"], 0.95);
  assert.equal(json.version, 2);
  assert(json.data.accessories.includes("gold_necklace"));
  await press("Close");
  await p.click("#new");
  await p.click("#library");
  await p.locator('dialog input[type="file"]').setInputFiles(await d.path());
  await ready();
  assert.deepEqual(await draft(), json.data);
  assert.deepEqual(errors, []);
  console.log("extended browser tests passed");
} finally {
  await b.close();
}
