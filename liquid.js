import { ConvexHull } from "three/addons/math/ConvexHull.js";
import {
  BufferAttribute,
  CanvasTexture,
  SRGBColorSpace,
  BufferGeometry,
  SkinnedMesh,
  MeshPhysicalMaterial,
  Vector3,
  MathUtils,
} from "three";

// The paired bust landmarks sit at ±113, 619 in the 2048 skin atlas.
// Cut around the landmarks, so the neckline follows changes in lift,
// spacing and projection without relying on a fixed height above the floor.
export function plungeEdge(u, v, fallback) {
  const x = Math.abs(u * 2048 - 779.33),
    y = v * 2048;
  const blend =
    (1 - MathUtils.smoothstep(x, 150, 257)) *
    MathUtils.smoothstep(y, 380, 470) *
    (1 - MathUtils.smoothstep(y, 790, 890));
  const hem =
    578 +
    123 * (1 - MathUtils.smoothstep(x, 0, 99)) +
    30 * (1 - MathUtils.smoothstep(x, 0, 38)) +
    16 * MathUtils.smoothstep(x, 122, 198);
  return MathUtils.lerp(fallback, (y - hem) * 0.0005, blend);
}

// Clip triangles at bind-space cuff planes. Both materials share the cut
// vertices and interpolated joint weights, even when the wrists rotate.
export function splitSuit(
  mesh,
  h,
  blendWeights,
  cut = "long sleeves",
  feet = "footed",
) {
  const g = mesh.geometry,
    { skinIndex, skinWeight, position } = g.attributes;
  const bones = mesh.skeleton.bones;
  const joint = (name) =>
    mesh.worldToLocal(
      bones.find((b) => b.name === name).getWorldPosition(new Vector3()),
    );
  const collar = joint("Neck").y + 0.009 * h;
  const cuffs = ["Left", "Right"].map((side) => {
    const wrist = joint(side + "Hand"),
      axis = joint(side + "ForeArm")
        .sub(wrist)
        .normalize();
    return { wrist, axis, ankle: joint(side + "Foot").y + 0.007 * h };
  });
  const strapless = cut !== "long sleeves";
  const arms = bones.map((b) =>
    (strapless ? /Arm|Hand/ : /ForeArm|Hand/).test(b.name),
  );
  const mask = new Float32Array(position.count);
  const v = new Vector3();
  for (const i of new Set(g.index.array)) {
    v.fromBufferAttribute(position, i);
    const { wrist, axis, ankle } = cuffs[Number(v.x < 0)];
    let arm = 0;
    for (let j = 0; j < 4; j++)
      if (arms[skinIndex.getComponent(i, j)])
        arm += skinWeight.getComponent(i, j);
    // A shallow sweetheart curve follows the chest and dips under the arms.
    // Weight the arm exclusion continuously so the edge meets the underarm.
    const x = Math.abs(v.x) / h;
    const front = MathUtils.smoothstep(v.z / h, 0.0, 0.09);
    const scallop = Math.exp(-(((x - 0.059) / 0.048) ** 2));
    const edge = collar + h * (-0.126 + front * (0.015 + 0.022 * scallop));
    const uv = g.attributes.uv;
    const upper =
      cut === "plunge" && uv
        ? h * plungeEdge(uv.getX(i), uv.getY(i), (collar - v.y) / h - 0.139)
        : edge - v.y;
    const lower = feet === "ankle" ? v.y - ankle : Infinity;
    mask[i] = strapless
      ? Math.min(upper, lower, (0.34 - arm) * 0.09 * h)
      : arm > 0.5
        ? v.sub(wrist).dot(axis) - 0.005 * h
        : Math.min(collar - v.y, lower);
  }
  // Smooth the cutting field across the irregularly spaced torso grid.
  // This rounds the binding without moving any underlying skin vertices.
  if (cut === "plunge") {
    const sum = new Float32Array(mask.length),
      count = new Uint16Array(mask.length);
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = idx[i + j];
        if (Math.abs(mask[a]) > 0.025 * h) continue;
        sum[a] += mask[idx[i + ((j + 1) % 3)]] + mask[idx[i + ((j + 2) % 3)]];
        count[a] += 2;
      }
    }
    for (let i = 0; i < mask.length; i++)
      if (count[i]) mask[i] = MathUtils.lerp(mask[i], sum[i] / count[i], 0.44);
  }
  const skin = [],
    fabric = [],
    cuts = [],
    edge = new Map();
  function seam(a, b) {
    const key = Math.min(a, b) * position.count + Math.max(a, b);
    if (!edge.has(key)) {
      edge.set(key, position.count + cuts.length);
      cuts.push([a, b, mask[a] / (mask[a] - mask[b])]);
    }
    return edge.get(key);
  }
  for (let i = 0; i < g.index.count; i += 3) {
    const a = g.index.getX(i),
      b = g.index.getX(i + 1),
      c = g.index.getX(i + 2);
    const inside =
      Number(mask[a] > 0) + Number(mask[b] > 0) + Number(mask[c] > 0);
    if (inside === 0) skin.push(a, b, c);
    else if (inside === 3) fabric.push(a, b, c);
    else {
      const one = inside === 1 ? fabric : skin,
        two = one === fabric ? skin : fabric;
      const [x, y, z] =
        mask[a] > 0 === (inside === 1)
          ? [a, b, c]
          : mask[b] > 0 === (inside === 1)
            ? [b, c, a]
            : [c, a, b];
      const p = seam(x, y),
        q = seam(x, z);
      one.push(x, p, q);
      two.push(p, y, z, p, z, q);
    }
  }
  function extend(attr) {
    const array = new attr.array.constructor(
      (position.count + cuts.length) * attr.itemSize,
    );
    array.set(attr.array);
    const dst = new BufferAttribute(array, attr.itemSize, attr.normalized);
    dst.name = attr.name;
    cuts.forEach(([a, b, t], k) => {
      for (let j = 0; j < attr.itemSize; j++)
        dst.setComponent(
          position.count + k,
          j,
          (1 - t) * attr.getComponent(a, j) + t * attr.getComponent(b, j),
        );
    });
    return dst;
  }
  for (const [key, attr] of Object.entries(g.attributes))
    g.setAttribute(key, extend(attr));
  for (const [key, list] of Object.entries(g.morphAttributes))
    g.morphAttributes[key] = list.map(extend);
  cuts.forEach(([a, b, t], k) => {
    const influences = (i) =>
      [0, 1, 2, 3].map((j) => [
        skinIndex.getComponent(i, j),
        skinWeight.getComponent(i, j),
      ]);
    const top = blendWeights(influences(a), influences(b), t);
    for (let j = 0; j < 4; j++) {
      g.attributes.skinIndex.setComponent(
        position.count + k,
        j,
        top[j]?.[0] ?? 0,
      );
      g.attributes.skinWeight.setComponent(
        position.count + k,
        j,
        top[j]?.[1] ?? 0,
      );
    }
  });
  return { skin, fabric };
}

export function updateSuit(hero, item) {
  if (!hero.suit || !item) return;
  const m = hero.suit.material;
  const opacity = item.opacity ?? 1;
  if (m.transparent !== opacity < 1) {
    m.transparent = opacity < 1;
    m.depthWrite = !m.transparent;
    m.needsUpdate = true;
  }
  // Keep the same lining in the viewer and in GLB. The skin underneath
  // stays complete even at the sheer end of the slider.
  const colors = hero.suit.geometry.attributes.color;
  if (hero.suitOpacity !== opacity) {
    const lining = hero.suitLining;
    for (let i = 0; i < colors.count; i++)
      colors.setW(i, opacity + (1 - opacity) * lining[i]);
    colors.needsUpdate = true;
    hero.suitOpacity = opacity;
  }
  m.color.set(item.color);
  m.roughness = 0.49 - 0.32 * item.shine;
  m.clearcoat = item.shine;
  m.clearcoatRoughness = 0.37 - 0.26 * item.shine;
}

// Locate each toe cap on the pitched foot itself. Shoe height changes
// the forefoot position before binding, so ankle height is not a reliable guide.
function bindFeet(geometry, h, lining) {
  const { position: p } = geometry.attributes;
  const tips = [-Infinity, -Infinity];

  for (const i of geometry.index.array) {
    if (p.getY(i) > 0.065 * h) continue;
    const side = Number(p.getX(i) < 0);
    tips[side] = Math.max(tips[side], p.getZ(i));
  }
  geometry.setAttribute("uv", toeUV(geometry, h, tips));
  // Bridge the gaps between toes with a taut cap. Its outer surface
  // uses the existing rig vertices, so it bends with the foot. Keep
  // the original underlay intact and leave closed shoes alone.
  const caps = [[], []];
  for (const i of new Set(geometry.index.array)) {
    const side = Number(p.getX(i) < 0);
    if (
      p.getY(i) > 0.055 * h ||
      tips[side] < 0.09 * h ||
      p.getZ(i) < tips[side] - 0.042 * h
    )
      continue;
    const point = new Vector3().fromBufferAttribute(p, i);
    point.index = i;
    caps[side].push(point);
    if (lining) lining[i] = 1;
  }
  const original = geometry.index.array;
  const faceId = (a, b, c) => [a, b, c].sort((i, j) => i - j).join("/");
  const faces = new Set();
  for (let i = 0; i < original.length; i += 3) {
    const a = original[i];
    if (p.getY(a) < 0.055 * h)
      faces.add(faceId(a, original[i + 1], original[i + 2]));
  }
  const bridges = [];
  for (const points of caps) {
    if (points.length < 4) continue;
    const hull = new ConvexHull().setFromPoints(points);
    for (const { edge, normal } of hull.faces) {
      if (normal.z < -0.35) continue;
      const a = edge.tail().point.index,
        b = edge.head().point.index,
        c = edge.next.head().point.index;
      if (!faces.has(faceId(a, b, c))) bridges.push(a, b, c);
    }
  }
  if (bridges.length) geometry.setIndex([...geometry.index.array, ...bridges]);
}
export function toeUV(geometry, h, tips) {
  const p = geometry.attributes.position;
  const tex = new BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.09 * h) continue;
    const side = Number(p.getX(i) < 0);
    if (!Number.isFinite(tips[side])) continue;
    const x = Math.abs(p.getX(i)) / h;
    const d = (p.getZ(i) - tips[side]) / h + 0.029 + 0.14 * (x - 0.1);
    tex.setXY(
      i,
      MathUtils.clamp(0.5 + d / 0.04, 0, 1),
      MathUtils.clamp(x / 0.2, 0, 1),
    );
  }
  return tex;
}

function toeBinding() {
  const tile = document.createElement("canvas");
  tile.width = 256;
  tile.height = 1024;
  const ctx = tile.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 1024);
  ctx.fillStyle = "#9e9e9e";
  ctx.fillRect(120, 0, 16, 1024);
  ctx.fillStyle = "#555555";
  ctx.fillRect(125, 0, 4, 1024);
  ctx.fillStyle = "#ededed";
  for (let y = 0; y < 1024; y += 16) ctx.fillRect(130, y, 4, 10);
  const texture = new CanvasTexture(tile);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 8;
  return texture;
}

export function dressSuit(hero, mesh, item, panels) {
  const g = mesh.geometry;
  const { skin, fabric } = panels;
  const cloth = new BufferGeometry();
  for (const name of ["position", "normal", "skinIndex", "skinWeight", "uv"]) {
    if (g.attributes[name]) cloth.setAttribute(name, g.attributes[name]);
  }
  cloth.setIndex(fabric);
  const footed = item.feet !== "ankle";

  // Use the same cut topology in both passes. The skin depth occludes
  // hidden fabric on the far side, even during strong bends.
  g.setIndex(skin.concat(fabric));
  const { position, color } = g.attributes;
  const rgba = new BufferAttribute(new Float32Array(position.count * 4), 4);
  const lining = (hero.suitLining = new Float32Array(position.count));
  const smooth = MathUtils.smoothstep;
  const h = hero.height;
  const arm = mesh.skeleton.bones.map((b) => /Arm|Hand/.test(b.name));
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)) / h,
      y = position.getY(i) / h,
      z = position.getZ(i) / h;
    const bust =
      smooth(y, 0.55, 0.602) *
      (1 - smooth(y, 0.731, 0.77)) *
      smooth(z, -0.02, 0.038);
    const brief =
      smooth(y, 0.345, 0.39) *
      (1 - smooth(y, 0.478, 0.521)) *
      (1 - smooth(x, 0.055 + 0.97 * (y - 0.38), 0.102 + 0.97 * (y - 0.38)));
    const uv = g.attributes.uv;
    const cup =
      uv &&
      Math.abs(uv.getX(i) * 2048 - 779.33) < 187 &&
      Math.abs(uv.getY(i) * 2048 - 619) < 72;
    lining[i] = arm[g.attributes.skinIndex.getX(i)]
      ? 0
      : cup
        ? 1
        : Math.max(brief, bust);
    rgba.setXYZW(
      i,
      color?.getX(i) ?? 1,
      color?.getY(i) ?? 1,
      color?.getZ(i) ?? 1,
      1,
    );
  }
  if (footed) bindFeet(cloth, hero.height, lining);
  cloth.setAttribute("color", rgba);
  const material = new MeshPhysicalMaterial({
    name: "Liquid Gloss",
    map: footed ? toeBinding() : null,
    metalness: 0.12,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  // Broad vertical softboxes reflected in the lacquer under studio lighting.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 #ifdef USE_CLEARCOAT
 vec3 reflected=reflect(-normalize(vViewPosition),normal);
 vec3 r=inverseTransformDirection(reflected,viewMatrix);
 float panel=pow(max(0.,dot(normalize(vec3(.68,.24,.69)),r)),12.)+
    pow(max(0.,dot(normalize(vec3(-.72,.13,.68)),r)),26.);
 float strip=exp(-90.*pow(abs(r.x+.46),2.))*smoothstep(.45,.85,r.z);
 outgoingLight+=material.clearcoat*(.15*panel+.21*strip)*vec3(.93,.96,1.);
 #endif
 #include <opaque_fragment>`,
    );
  };
  const suit = new SkinnedMesh(cloth, material);
  suit.name = "Liquid Gloss bodysuit";
  suit.renderOrder = 1;
  suit.bindMode = mesh.bindMode;
  suit.bind(mesh.skeleton, mesh.bindMatrix);
  suit.position.copy(mesh.position);
  suit.quaternion.copy(mesh.quaternion);
  suit.scale.copy(mesh.scale);
  suit.frustumCulled = false;
  suit.castShadow = suit.receiveShadow = true;
  mesh.parent.add(suit);
  suit.userData.skinCount = skin.length;
  hero.suit = suit;
  updateSuit(hero, item);
}

// Reuse the skin primitive’s joint, weight and morph accessors in GLB.
export function exportSuit(suit, skin, json, append) {
  const m = suit.material,
    idx = suit.geometry.index.array;
  const indices =
    json.accessors.push({
      bufferView: append(
        new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength),
      ),
      componentType: idx.BYTES_PER_ELEMENT === 4 ? 5125 : 5123,
      count: idx.length,
      type: "SCALAR",
    }) - 1;
  const ext = "KHR_materials_clearcoat";
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), ext])];
  const material =
    json.materials.push({
      name: m.name,
      alphaMode: m.transparent ? "BLEND" : "OPAQUE",
      pbrMetallicRoughness: {
        baseColorFactor: [...m.color.toArray(), 1],
        roughnessFactor: m.roughness,
        metallicFactor: m.metalness,
      },
      extensions: {
        [ext]: {
          clearcoatFactor: m.clearcoat,
          clearcoatRoughnessFactor: m.clearcoatRoughness,
        },
      },
    }) - 1;
  // Skin indices are ordered uncovered first. Drop the underlay on opaque
  // export. Translucent exports need the lining alpha and a sub-mm offset
  // because GLB has no polygon offset material setting.
  const attributes = { ...skin.attributes };
  if (m.map) {
    const uv = suit.geometry.attributes.uv;
    attributes.TEXCOORD_0 =
      json.accessors.push({
        bufferView: append(new Uint8Array(uv.array.buffer)),
        componentType: 5126,
        count: uv.count,
        type: "VEC2",
      }) - 1;
    const png = atob(m.map.image.toDataURL("image/png").split(",")[1]);
    const source =
      json.images.push({
        name: "Toe binding",
        mimeType: "image/png",
        bufferView: append(Uint8Array.from(png, (c) => c.charCodeAt(0))),
      }) - 1;
    const sampler =
      (json.samplers ??= []).push({ wrapS: 33071, wrapT: 33071 }) - 1;
    json.materials[material].pbrMetallicRoughness.baseColorTexture = {
      index: json.textures.push({ source, sampler }) - 1,
    };
  }
  if (!m.transparent)
    json.accessors[skin.indices].count = suit.userData.skinCount;
  else {
    const { position, normal, color } = suit.geometry.attributes;
    const points = position.clone(),
      p = new Vector3(),
      n = new Vector3();
    const min = new Vector3(Infinity, Infinity, Infinity),
      max = min.clone().negate();
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(position, i).addScaledVector(
        n.fromBufferAttribute(normal, i),
        0.00035,
      );
      points.setXYZ(i, p.x, p.y, p.z);
      min.min(p);
      max.max(p);
    }
    const add = (attr, type, extra = {}) =>
      json.accessors.push({
        bufferView: append(new Uint8Array(attr.array.buffer)),
        componentType: 5126,
        count: attr.count,
        type,
        ...extra,
      }) - 1;
    attributes.POSITION = add(points, "VEC3", {
      min: min.toArray(),
      max: max.toArray(),
    });
    attributes.COLOR_0 = add(color, "VEC4");
  }
  json.meshes[0].primitives.push({ ...skin, attributes, indices, material });
}
