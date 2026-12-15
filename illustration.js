import * as T from "three";

// Flatten the body to a single pigment. The face occupies its own region of
// Ara's 2048² UV layout, also used by the makeup brushes in surface.js.
export async function illustratedAtlas(bitmap) {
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
  bitmap.close();
  return createImageBitmap(canvas);
}

const garment = (name) => /^Bikini\b/.test(name);

// Bake a small palette of light and shadow bands in model space. This keeps
// the same skinned mesh, normals, morphs and proportions in the editor and GLB.
function celColors(normals) {
  const colors = new Uint8Array((4 * normals.length) / 3).fill(255);
  const palette = [
    [85, 65, 83],
    [124, 99, 114],
    [164, 145, 155],
    [200, 180, 182],
    [229, 215, 209],
    [255, 250, 241],
  ];
  for (let i = 0, j = 0; i < normals.length; i += 3, j += 4) {
    const light =
      -0.39 * normals[i] + 0.74 * normals[i + 1] + 0.55 * normals[i + 2];
    const step =
      light < -0.66
        ? 0
        : light < -0.32
          ? 1
          : light < -0.04
            ? 2
            : light < 0.28
              ? 3
              : light < 0.62
                ? 4
                : 5;
    colors.set(palette[step], j);
  }
  return colors;
}

export function illustrate(hero) {
  const { material } = hero.atlas;
  const ink = new T.MeshBasicMaterial({
    name: "Skin",
    map: material.map,
    vertexColors: true,
  });
  const remove = [];
  hero.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (garment(o.material.name)) remove.push(o);
    if (o.material !== material) return;
    const colors = celColors(o.geometry.attributes.normal.array);
    hero.atlas.illustrated = true;
    o.geometry.setAttribute("color", new T.BufferAttribute(colors, 4, true));
    o.material = ink;
  });
  for (const o of remove) {
    o.removeFromParent();
    o.geometry.dispose();
    o.material.dispose();
  }
  material.dispose();
  hero.atlas.material = ink;
}

export function exportIllustration(json, binary, append) {
  const ids = new Map();
  json.materials = json.materials.filter((m, i) => {
    if (garment(m.name)) return false;
    ids.set(i, ids.size);
    return true;
  });
  const extension = "KHR_materials_unlit";
  json.extensionsUsed = [
    ...new Set([...(json.extensionsUsed || []), extension]),
  ];
  for (const mesh of json.meshes) {
    mesh.primitives = mesh.primitives.filter((p) => ids.has(p.material));
    for (const p of mesh.primitives) {
      p.material = ids.get(p.material);
      const m = json.materials[p.material];
      if (m.name !== "Skin") continue;
      m.extensions = { ...m.extensions, [extension]: {} };
      delete m.pbrMetallicRoughness.metallicRoughnessTexture;
      // The editor compacts each mesh. The GLB uses one shared stream, so
      // shade its own normals rather than copying preview vertex indices.
      const accessor = json.accessors[p.attributes.NORMAL];
      const view = json.bufferViews[accessor.bufferView];
      const normals = new Float32Array(
        binary.buffer,
        binary.byteOffset + (view.byteOffset || 0) + (accessor.byteOffset || 0),
        accessor.count * 3,
      );
      const bufferView = append(celColors(normals));
      json.bufferViews[bufferView].target = 34962;
      p.attributes.COLOR_0 =
        json.accessors.push({
          bufferView,
          type: "VEC4",
          componentType: 5121,
          normalized: true,
          count: accessor.count,
        }) - 1;
    }
  }
}
