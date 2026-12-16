import {
  BufferAttribute,
  BufferGeometry,
  SkinnedMesh,
  MeshPhysicalMaterial,
  Vector3,
} from "three";

// Clip triangles at bind-space cuff planes. Both materials share the cut
// vertices and interpolated joint weights, even when the wrists rotate.
export function splitSuit(mesh, h, blendWeights) {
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
  const arms = bones.map((b) => /ForeArm|Hand/.test(b.name));
  const mask = new Float32Array(position.count);
  const v = new Vector3();
  for (const i of new Set(g.index.array)) {
    v.fromBufferAttribute(position, i);
    const { wrist, axis, ankle } = cuffs[Number(v.x < 0)];
    let arm = 0;
    for (let j = 0; j < 4; j++)
      if (arms[skinIndex.getComponent(i, j)])
        arm += skinWeight.getComponent(i, j);
    mask[i] =
      arm > 0.5
        ? v.sub(wrist).dot(axis) - 0.005 * h
        : Math.min(collar - v.y, v.y - ankle);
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
  m.color.set(item.color);
  m.roughness = 0.49 - 0.32 * item.shine;
  m.clearcoat = item.shine;
  m.clearcoatRoughness = 0.37 - 0.26 * item.shine;
}

export function dressSuit(hero, mesh, item, panels) {
  const g = mesh.geometry;
  const { skin, fabric } = panels;
  const cloth = new BufferGeometry();
  for (const name of [
    "position",
    "normal",
    "skinIndex",
    "skinWeight",
    "uv",
    "color",
  ]) {
    if (g.attributes[name]) cloth.setAttribute(name, g.attributes[name]);
  }
  cloth.setIndex(fabric);
  g.setIndex(skin);
  const material = new MeshPhysicalMaterial({
    name: "Liquid Gloss",
    metalness: 0.12,
    vertexColors: !!g.attributes.color,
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
  suit.bindMode = mesh.bindMode;
  suit.bind(mesh.skeleton, mesh.bindMatrix);
  suit.position.copy(mesh.position);
  suit.quaternion.copy(mesh.quaternion);
  suit.scale.copy(mesh.scale);
  suit.frustumCulled = false;
  suit.castShadow = suit.receiveShadow = true;
  mesh.parent.add(suit);
  hero.suit = suit;
  updateSuit(hero, item);
}

// Share the POSITION, NORMAL, joint, weight and morph accessors with the
// skin primitive in GLB too. Only the indices and material differ.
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
  json.meshes[0].primitives.push({ ...skin, indices, material });
}
