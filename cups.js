import * as T from "three";
import { chestFrames } from "./areola.js";
import { dye, weave } from "./fabric.js";

// A rounded triangle with its own hem. The transparent border is clipped
// in both the viewer and glTF, independently of the overall fabric opacity.
function cupMap(item) {
  const canvas = document.createElement("canvas");
  const size = 512;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const { main, edge } = dye(item);
  const cloth = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const a = Math.min(1, weave(item.fabric, x / 96, y / 96));
      const i = 4 * (y * size + x);
      for (let c = 0; c < 3; c++)
        cloth.data[i + c] = main[c] * (0.52 + 0.48 * a);
      cloth.data[i + 3] = 255;
    }
  ctx.putImageData(cloth, 0, 0);
  const panel = new Path2D(
    "M 223 57 Q 256 8 289 57 Q 381 183 470 360 Q 490 409 438 430 Q 256 487 74 430 Q 22 409 42 360 Q 131 183 223 57 Z",
  );
  ctx.globalCompositeOperation = "destination-in";
  ctx.fill(panel);
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "rgb(" + edge.join(",") + ")";
  ctx.lineWidth = 13;
  ctx.stroke(panel);
  ctx.strokeStyle = "#ffffff80";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.stroke(panel);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 8;
  return map;
}

// Copy only triangles near the two UV landmarks. Keep their exact bone
// weights and follow the sculpt, including edits made during a fitting.
export function fitCups(hero, item) {
  let skin;
  hero.scene.traverse((o) => {
    if (o.material?.name === "Skin") skin = o;
  });
  const { attributes: a, index } = skin.geometry;
  const frames = hero.atlas.chest ?? chestFrames(a);
  const ids = [],
    indices = [],
    lookup = new Map();
  const uv = a.uv;
  const span = 34 + item.coverage * 39;
  for (const f of frames) {
    const nearby = (i) =>
      Math.abs(uv.getX(i) * 2048 - f.x) < 108 &&
      Math.abs(uv.getY(i) * 2048 - f.y) < 114;
    lookup.clear();
    for (let k = 0; k < index.count; k += 3) {
      const tri = index.array.subarray(k, k + 3);
      if (!tri.some(nearby)) continue;
      for (const i of tri) {
        if (!lookup.has(i)) {
          lookup.set(i, ids.length);
          ids.push([i, f]);
        }
        indices.push(lookup.get(i));
      }
    }
  }
  const g = new T.BufferGeometry();
  for (const key of ["position", "normal", "skinIndex", "skinWeight", "uv"]) {
    const attr = a[key];
    const dest = new T.BufferAttribute(
      new attr.array.constructor(ids.length * attr.itemSize),
      attr.itemSize,
      attr.normalized,
    );
    ids.forEach(([i], j) => dest.copyAt(j, attr, i));
    g.setAttribute(key, dest);
  }
  g.setIndex(indices);
  const p = new T.Vector3(),
    n = new T.Vector3();
  hero.updateCups = () => {
    const { position, normal, uv: tex } = g.attributes;
    ids.forEach(([i, f], j) => {
      n.fromBufferAttribute(a.normal, i);
      p.fromBufferAttribute(a.position, i).addScaledVector(n, 0.0011);
      position.setXYZ(j, p.x, p.y, p.z);
      normal.setXYZ(j, n.x, n.y, n.z);
      const y = (uv.getY(i) * 2048 - f.y) / f.scaleY;
      const x = (uv.getX(i) * 2048 - f.x - f.shear * y) / f.scaleX;
      tex.setXY(j, 0.5 + x / (2 * span), 0.55 + y / (2.3 * span));
    });
    position.needsUpdate = normal.needsUpdate = tex.needsUpdate = true;
  };
  hero.updateCups();
  const material = new T.MeshStandardMaterial({
    name: "Micro top",
    map: cupMap(item),
    roughness: item.fabric === "Satin" ? 0.5 : 0.77,
    alphaTest: item.opacity === 1 ? 0.5 : 0.001,
    opacity: item.opacity,
    transparent: item.opacity < 1,
    depthWrite: item.opacity === 1,
  });
  const cups = (hero.cups = new T.SkinnedMesh(g, material));
  cups.bind(skin.skeleton, skin.bindMatrix);
  cups.frustumCulled = false;
  skin.parent.add(cups);
}
