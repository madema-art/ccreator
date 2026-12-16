// Regression check for the retired photo workflow in both creation modes.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const hits = [];
  page.on("request", (r) => {
    if (/assets\/face\/|face-fit|face-scan|mediapipe/i.test(r.url()))
      hits.push(r.url());
  });
  await page.addInitScript(() => {
    localStorage.formaGuide = JSON.stringify({ step: 7 });
    localStorage.forma = JSON.stringify({
      title: "Guide",
      data: { outfit: "street" },
    });
  });
  await page.goto(process.env.STUDIO_URL || "http://127.0.0.1:3000");
  await page.waitForSelector("#pick .gallery");
  assert.equal(
    await page
      .locator("#referencePicker,#photoStudio,input[accept*='image']")
      .count(),
    0,
  );
  await page.click("#free");
  await page.click('[data-mode="presets"]');
  await page.waitForSelector(".faceStarts img:visible");
  assert.equal(
    await page
      .locator("#referencePicker,#photoStudio,input[accept*='image']")
      .count(),
    0,
  );
  assert.deepEqual(hits, []);
  console.log("Guide and editor run without photo reconstruction.");
} finally {
  await browser.close();
}
