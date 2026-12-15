// Run with npm run dev already serving the project on the default Vite port.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.route("**/gallery-renderer.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><body></body>",
    }),
  );
  await page.goto("http://localhost:5173/gallery-renderer.html");
  const ids = await page.evaluate(async () => {
    window.preview = await import("/scripts/preview-scene.js");
    return preview.items.map(({ id, key }) => ({ id, key }));
  });
  const filter = process.argv[2] || "";
  for (const [index, { id, key }] of ids.entries()) {
    if (
      !filter
        .split(",")
        .some(
          (filterKey) =>
            !filterKey ||
            key === filterKey ||
            id.startsWith("pick-" + filterKey),
        )
    )
      continue;
    const image = await page.evaluate((i) => preview.render(i), index);
    await writeFile(
      "public/thumbs/" + id + ".webp",
      Buffer.from(image, "base64"),
    );
    console.log(id);
  }
} finally {
  await browser.close();
}
