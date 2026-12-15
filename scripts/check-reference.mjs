import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Exercise the guide and editor with the same in-memory image.
  await page.addInitScript(
    () => (localStorage.formaGuide ??= JSON.stringify({ step: 7 })),
  );
  await page.goto(process.env.STUDIO_URL || "http://127.0.0.1:3000");
  const pick = page.locator("#referencePicker");
  const img = page.locator(".photoSurface img");
  const persisted = () => page.evaluate(() => JSON.stringify(localStorage));
  await pick.waitFor();
  const draft = () => page.evaluate(() => JSON.parse(localStorage.forma).data);
  const initial = await draft();
  const traffic = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (
      r.method() !== "GET" ||
      r.url().includes("private-photo") ||
      (url.protocol.startsWith("http") &&
        url.origin !== new URL(page.url()).origin)
    )
      traffic.push(r.url());
  });
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    pick.click(),
  ]);
  await chooser.setFiles("public/thumbs/face1.webp");
  await img.waitFor();
  const src = await img.getAttribute("src");
  assert(src.startsWith("blob:"));
  await page.waitForSelector('#photoStudio[data-state="done"]');
  const fitted = await draft();
  assert(Object.keys(fitted.modifiers).length > 25);
  assert.notDeepEqual(fitted.modifiers, initial.modifiers);
  assert.match(fitted.surface.tone, /^#[0-9a-f]{6}$/);
  for (const key of [
    "gender",
    "age",
    "height",
    "weight",
    "hair",
    "layers",
    "tissue",
    "outfit",
  ])
    assert.deepEqual(fitted[key], initial[key]);
  await page.click("#acceptFace");
  assert.match(await page.textContent(".quest h2"), /hairstyle/);
  assert.deepEqual(await draft(), fitted);
  await page.click("#undo");
  assert.deepEqual(await draft(), initial);
  await page.click("#redo");
  assert.deepEqual(await draft(), fitted);
  await page.click("#next");
  assert.equal(await img.getAttribute("src"), src);
  await page.click("#free");
  await page.waitForSelector("#export:enabled");
  const bounds = await page.locator("main").boundingBox();
  const left = await img.boundingBox();
  assert(left.width > 0);
  assert.equal(
    (await page.locator("canvas").first().boundingBox()).width,
    Math.round(bounds.width / 2),
  );
  const drafts = await persisted();
  await page.mouse.move(left.x + left.width / 2, left.y + left.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    left.x + left.width / 2 + 22,
    left.y + left.height / 2 - 15,
    { steps: 4 },
  );
  await page.mouse.up();
  const dragged = await img.boundingBox();
  assert(Math.abs(dragged.x - left.x - 22) < 1);
  await page.click('[title="Zoom photo in"]');
  const zoomed = await img.boundingBox();
  assert(zoomed.width > left.width);
  await page.click("#overlay");
  const overlay = await img.boundingBox();
  assert(Math.abs(overlay.width - zoomed.width) < 1);
  assert(Math.abs(overlay.y - zoomed.y) < 1);
  await page.fill(".refAdjust input", "27");
  assert.equal(
    await page
      .locator(".photoSurface")
      .evaluate((el) => getComputedStyle(el).opacity),
    "0.27",
  );
  const hit = () =>
    page.evaluate(() => {
      const { x, y, width, height } = document
        .querySelector("main")
        .getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2).tagName;
    });
  assert.equal(await hit(), "SPAN");
  await page.click("#refMove");
  assert.equal(await hit(), "CANVAS");
  await page.click('[title="Hide reference"]');
  assert(!(await img.isVisible()));
  await page.click("#showReference");
  assert.equal(await img.getAttribute("src"), src);
  assert.equal(await persisted(), drafts);
  await page.click('nav button:text-is("Nose")');
  await page.fill("#slider0", "64");
  await page.click("#undo");
  assert.equal(await img.getAttribute("src"), src);
  await page.click('nav button:text-is("Face")');
  await page.locator("main input[type=file]").setInputFiles({
    name: "broken.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  await page.waitForSelector("#refError:not(:empty)");
  assert.equal(await img.getAttribute("src"), src);
  await pick.evaluate(async (el) => {
    const canvas = document.createElement("canvas");
    const blob = await new Promise((resolve) => canvas.toBlob(resolve));
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([blob], "private-photo.png", { type: "image/png" }),
    );
    el.dispatchEvent(new DragEvent("drop", { dataTransfer }));
  });
  await page.waitForFunction(
    (old) => document.querySelector(".photoSurface img")?.src !== old,
    src,
  );
  await page.waitForSelector('#photoStudio[data-state="failed"]');
  assert.match(await page.textContent("#photoStudio p"), /No clear face/);
  assert.equal(await persisted(), drafts);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.click("#overlay");
  await page.click('[title="Remove reference"]');
  assert.equal(await img.count(), 0);
  assert(!(await page.locator("#showReference").isVisible()));
  await page
    .locator("main input[type=file]")
    .setInputFiles("public/thumbs/face1.webp");
  await img.waitFor();
  await page.click("#rematch");
  assert.equal(await persisted(), drafts);
  await page.click("#new");
  assert.equal(await img.count(), 0);
  assert(!(await persisted()).includes("blob:"));
  assert.deepEqual(traffic, []);
  assert.deepEqual(errors, []);
  console.log("Face reference passed in the guide, editor and narrow layout.");
} finally {
  await browser.close();
}
