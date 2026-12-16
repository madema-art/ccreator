import { openHem } from "./open-hem.js";
import { cupRise, cupRow } from "./cup-fit.js";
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
// Pass foot pitch into Ara before it builds the shoes, skeleton and floor.
// The numeric style fields survive the worker's parameter normalization.
replaceOnce(
  "xp(A,e.base.arrays.regions,e.base.meta.joints)",
  "xp(A,e.base.arrays.regions,e.base.meta.joints,(t.garmentStyles.heels?.number??24)%16)",
);
// Solve for the requested heel rise in Ara units. Small feet may reach
// the pitch limit first. Always pose from the original vertices.
replaceOnce(
  "function xp(e,t,n){let r=Xe(",
  [
    "function xp(e,t,n,cm){let pitch=cm*4.5,trial=new Float32Array(e);",
    "for(let step=0;step<4;step++){",
    "trial.set(e);pitch=Math.min(52,Math.max(4,pitch));",
    "pitchFeet(trial,t,n,pitch);",
    "let foot=Xe(trial,new Float32Array(e.length),t,n),floor=Infinity;",
    "for(let id of foot.verts(L.foot))floor=Math.min(floor,trial[id*3+1]);",
    "let shoe=Sp(foot,1,floor-R(.45),1);if(!shoe)break;",
    "let delta=cm-shoe.rise/R(1);if(Math.abs(delta)<.07)break;",
    "pitch+=delta*4.6;",
    "}e.set(trial)}",
    "function pitchFeet(e,t,n,pitch){let yp=pitch*Math.PI/180,r=Xe(",
  ].join(""),
);
replaceOnce("mid:z.lerp(i,a,.45)", "rise:te-n,mid:z.lerp(i,a,.45)");
replaceOnce("build:Cp};function Ep", "build:Cp,number:24};function Ep");
replaceOnce("Sp(n,e,i)).filter", "Sp(n,e,i,Math.floor(t.number/16))).filter");
replaceOnce(
  "function Sp(e,t,n){let r=e.verts",
  "function Sp(e,t,n,profile){let r=e.verts",
);
replaceOnce(
  "i=R(1)*(1-t)**1.6+R(.32),a=ee.x-R(.6)*t",
  "i=R([.44+.7*(1-t)**2,.28+1.04*(1-t)**1.6,1.28+.17*(1-t),.48+3.5*(t-.48)**2,.43+1.18*(1-t)][profile]),a=ee.x-R(profile===0?-.7:.6)*t",
);
// Style number zero preserves the original bikini string color.
replaceOnce("build:dg}];function pg", "build:dg,number:0}];function pg");
replaceOnce(
  "Yh=e=>K(`Bikini strings`,null,{color:e.color,",
  "Yh=e=>K(`Bikini strings`,null,{color:e.number?e.color2:e.color,",
);
// A fuller arc at the sides of the lined support cups.
replaceOnce(
  "build:lg},{id:`bikini_bottom`",
  "build:lg,number:0},{id:`bikini_bottom`",
);
replaceOnce(
  "for(let e of i)ig(a,e);",
  "for(let e of i){ig(a,e);e.support=Math.max(0,t.number-1)/100}",
);
replaceOnce(
  "m=R(.8)*Math.sin(Math.PI*l)*(d-.5)*2",
  "m=R(.8+2.6*t.support)*Math.sin(Math.PI*l)*(d-.5)*2",
);
const inline = (fn) =>
  JSON.stringify(fn.toString().replace(/\s+/g, " ")).slice(1, -1);
// With an open hem the legs and pelvis are visible from below. Keep
// those vertices up to 10 cm above the hip joint (Ara uses decimetres).
// Retain the original torso, footwear and headwear masks.
replaceOnce(
  "if(b){let e=new Uint8Array(I.length),t=new Uint8Array(I.length);for(let t of b.arrays.deleteVerts)e[t]=1;",
  `const lined=b&&(${inline(openHem)})(t.outfit),waist=lined?Xe(A,oe,ne,e.base.meta.joints).L.hipY+1:0;` +
    "if(b){let e=new Uint8Array(I.length),t=new Uint8Array(I.length);for(let t of b.arrays.deleteVerts)if(!lined||A[t*3+1]>waist)e[t]=1;",
);
replaceOnce(
  "Se.push([Ne,{...c,name:`Outfit`,...d}])",
  "Se.push([Ne,{...c,name:`Outfit`,...d,doubleSided:lined||c.doubleSided}])",
);

// Fit the curved hem before surface projection so the trim, bridge, and
// side ties are all built from the same fitted boundary as the cup.
insertAfter(
  "for(let e of i){ig(a,e);e.support=Math.max(0,t.number-1)/100}",
  `for(const panel of i)panel.rise=(${inline(cupRise)})(n.L.neckY,n.L.hipY,panel.nipple[1]);`,
);
replaceOnce(
  "g=p+(t.apex[1]-p)*l,_=e.hit",
  `g=p+(t.apex[1]-p)*(${inline(cupRow)})(l,d,t.rise),_=e.hit`,
);
for (const part of ["triangle", "string"]) {
  const start =
    "(" +
    part +
    ")`,slot:`" +
    (part === "triangle" ? "top" : "bottom") +
    "`,patterns:";
  replaceOnce(
    start + "[`foil`,`solid`,`ankara`,`leopard`]",
    start + "[`foil`,`solid`,`ankara`,`leopard`,`lace`,`satin`,`velvet`]",
  );
}
if (worker !== original) writeFileSync(file, worker);

// Register one-sided adjustments alongside the original mirrored morphs.
import { sideSliders } from "./face-controls.js";
const catalogFile = "public/assets/catalog.json";
const catalog = JSON.parse(readFileSync(catalogFile, "utf8"));
catalog.sliders.push({
  category: "Face",
  group: "Individual sides",
  sliders: sideSliders(catalog),
});
writeFileSync(catalogFile, JSON.stringify(catalog));
