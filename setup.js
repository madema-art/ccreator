import { cpSync } from "node:fs";
cpSync("node_modules/ara3d-data/assets", "public/assets", { recursive: true });

// Ara 0.29's inline worker masks skin under fitted garments. Preserve
// the continuous body under the bikini without changing hair deletion.
import { readFileSync, writeFileSync } from "node:fs";
const file = "node_modules/ara3d/dist/index.js";
const original = readFileSync(file, "utf8");
let worker = original;
function replaceOnce(source, replacement) {
  if (worker.includes(replacement)) return;
  if (worker.split(source).length !== 2)
    throw Error("Review Ara bikini construction before upgrading.");
  worker = worker.replace(source, replacement);
}
function insertAfter(hook, code) {
  replaceOnce(hook, hook + code);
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
// A ray cast up between the thighs can miss the underside and hit the
// abdomen or chest. Use the existing seam interpolation for those misses.
// Both panel ends share the same height. Only follow hits below that line.
insertAfter("c=i.hit(o,s);", "if(c&&c.p[1]>n[1])c=null;");

// Run the fitter before triangulation so the gusset and panel share an
// identical edge. On deep builds the first row can span several cm over a
// convex surface. Give it a little clearance that fades over the next row.
replaceOnce(
  "h=[np(f,.12),np(p,.12),np(tp(a,R(.3),ep.below,1),.12)];",
  [
    "gusset=tp(a,R(.3),ep.below,1);",
    "for(const panel of [f,p]){",
    "for(let col=0;col<panel[0].length;col++){",
    "const edge=panel[0][col],next=panel[1][col];",
    "const drop=Math.min(R(.9),R(.3)+.18*Math.abs(edge[2]-next[2]));",
    "edge[1]-=drop;next[1]-=drop*.5;",
    "}",
    "}",
    "gusset[0]=f[0];gusset[gusset.length-1]=p[0];",
    "let h=[np(f,.12),np(p,.12),np(gusset,.12)];",
  ].join(""),
);

// Remove the extra metallic piping mesh around the two fabric panels.
// The independent side straps and bows are still built by the worker.
replaceOnce(
  "let y=(e,t)=>V(rp(e).map(e=>z.madd(e,t,R(.06))),R(.1),!0,5);v.push({mesh:B([y(f,ep.front),y(p,ep.back)]),material:Yh(t)});let b=kf(n,G),x=Xh(n,G),S=[];",
  "let b=kf(n,G),x=Xh(n,G),S=[];/* untrimmed bikini panels */",
);
// Ara calls both the cup trim and the side ties "Bikini strings". Mark
// the ties at construction so the waistband fitter can leave the top alone
// even when both garments reach the same height.
replaceOnce(
  "v.push({mesh:B(S),material:Yh(t)})",
  "v.push({mesh:B(S),material:{...Yh(t),name:`Bikini waist ties`}})",
);
if (worker !== original) writeFileSync(file, worker);
