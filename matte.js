import { MeshLambertMaterial } from "three";
import { bindNipples } from "./nipple-position.js";
import { chestFrames } from "./areola.js";

// Flatten the body to a single pigment. The face occupies its own region of
// Ara's 2048² UV layout, also used by the makeup brushes in surface.js.
export async function matteAtlas(bitmap, stockings = false) {
  const canvas = document.createElement("canvas");
  const { width, height } = bitmap;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.scale(width / 2048, height / 2048);
  ctx.drawImage(bitmap, 0, 0, 2048, 2048);
  const patch = ctx.getImageData(
    Math.round(width * 0.79),
    Math.round(height * 0.51),
    12,
    12,
  ).data;
  const rgb = [0, 0, 0];
  for (let i = 0; i < patch.length; i += 4)
    for (let j = 0; j < 3; j++) rgb[j] += patch[i + j] / 144;
  const color = rgb.map(Math.round).join(",");
  const fill = ctx.createRadialGradient(1720, 1058, 191, 1720, 1058, 320);
  fill.addColorStop(0, "rgba(" + color + ",0)");
  fill.addColorStop(1, "rgb(" + color + ")");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 2048, 2048);
  if (stockings) {
    // Keep the illustration diffuse, with soft tonal variation instead
    // of a flat flood fill. Do not project a photograph onto the body.
    const wash = ctx.createLinearGradient(0, 0, 0, 2048);
    wash.addColorStop(0, "#ffdcc60b");
    wash.addColorStop(0.24, "#ce77540e");
    wash.addColorStop(0.42, "#ffdec11a");
    wash.addColorStop(0.72, "#71473512");
    wash.addColorStop(1, "#e9af8611");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1470, 2048);
  }
  bitmap.close();
  return createImageBitmap(canvas);
}

const cupMaterial = (name) =>
  name === "Bikini top" || name === "Bikini strings";
export function removeGarment(name, fit) {
  if (fit.bare) return /^Bikini\b/.test(name);
  return (fit.removeTop || fit.braOpacity === 0) && cupMaterial(name);
}

// Use the studio lights on a plain diffuse surface. Keep the original
// rig, sculpted normals and UVs so edits and poses still move the detail.
export function applyMatte(hero, fit) {
  const { material } = hero.atlas;
  const matte =
    fit.matte &&
    new MeshLambertMaterial({
      name: "Skin",
      map: material.map,
      vertexColors: material.vertexColors,
    });
  const remove = [];
  hero.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (removeGarment(o.material.name, fit)) remove.push(o);
    if (fit.braOpacity < 1 && cupMaterial(o.material.name)) {
      Object.assign(o.material, {
        opacity: fit.braOpacity,
        transparent: true,
        depthWrite: false,
        needsUpdate: true,
      });
      o.castShadow = false;
    }
    if (!matte || o.material !== material) return;
    hero.atlas.chest = chestFrames(o.geometry.attributes);
    hero.atlas.nipples = bindNipples(o.geometry.attributes, hero.atlas.chest);
    o.material = matte;
  });
  for (const o of remove) {
    o.removeFromParent();
    o.geometry.dispose();
    o.material.dispose();
  }
  if (!matte) return;
  material.dispose();
  hero.atlas.material = matte;
}

export function exportMatte(json, fit) {
  const ids = new Map();
  json.materials = json.materials.filter((m, i) => {
    if (removeGarment(m.name, fit)) return false;
    ids.set(i, ids.size);
    if (fit.braOpacity < 1 && cupMaterial(m.name)) {
      m.alphaMode = "BLEND";
      const pbr = m.pbrMetallicRoughness;
      (pbr.baseColorFactor ??= [1, 1, 1, 1])[3] = fit.braOpacity;
    }
    if (fit.matte && m.name === "Skin") {
      delete m.normalTexture;
      delete m.occlusionTexture;
      const pbr = m.pbrMetallicRoughness;
      delete pbr.metallicRoughnessTexture;
      pbr.roughnessFactor = 1;
      pbr.metallicFactor = 0;
    }
    return true;
  });
  for (const mesh of json.meshes) {
    mesh.primitives = mesh.primitives.filter((p) => ids.has(p.material));
    for (const p of mesh.primitives) p.material = ids.get(p.material);
  }
}
