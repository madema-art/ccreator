import { cpSync } from "node:fs";
cpSync("node_modules/ara3d-data/assets", "public/assets", { recursive: true });

// Ara 0.29's inline worker subtracts skin under every fitted garment.
// Our base garments already have an opaque atlas backing. Keep their
// underlying faces before subdivision (hair deletion stays independent).
import { readFileSync, writeFileSync } from "node:fs";
const file = "node_modules/ara3d/dist/index.js";
const worker = readFileSync(file, "utf8");
const hook = "le[t]|=e.hides[t];";
const patch = hook + "if(t.bottom===`bikini_bottom`)le.fill(0);";
if (worker.split(hook).length !== 2)
  throw Error("Review Ara clothing masks before upgrading.");
if (!worker.includes(patch)) writeFileSync(file, worker.replace(hook, patch));
