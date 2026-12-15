import { cpSync } from "node:fs";
cpSync("node_modules/ara3d-data/assets", "public/assets", { recursive: true });

// Ara 0.29's inline worker masks skin under fitted garments. Preserve
// the continuous body under the bikini without changing hair deletion.
import { readFileSync, writeFileSync } from "node:fs";
const file = "node_modules/ara3d/dist/index.js";
const original = readFileSync(file, "utf8");
let worker = original;
function insertAfter(hook, code) {
  if (worker.split(hook).length !== 2)
    throw Error("Review Ara bikini fitting before upgrading.");
  if (!worker.includes(hook + code)) worker = worker.replace(hook, hook + code);
}
insertAfter("le[t]|=e.hides[t];", "if(t.bottom===`bikini_bottom`)le.fill(0);");

// The stock fitter drops the whole bottom if one sample misses the hips.
// Retry only the failed panel, tapering its outer edges toward the center
// while keeping the lower seam and the other panel in place.
insertAfter(
  "g=h(`front`),_=h(`back`),v=[];",
  [
    "for(let retry=1,front=u,back=d;(!g||!_)&&retry<=10;retry++){",
    "const scale=.92**retry;",
    "if(!g){u=x=>front(0)+(front(x)-front(0))*scale;g=h('front')}",
    "if(!_){d=x=>back(0)+(back(x)-back(0))*scale;_=h('back')}",
    "}",
  ].join(""),
);
if (worker !== original) writeFileSync(file, worker);
