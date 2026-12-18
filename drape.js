import * as T from "three";
import { selection } from "./intimates.js";
import { lilac, plum } from "./sunday.js";
import { waist } from "./nightie.js";
import { dye, weave } from "./fabric.js";

// Watercolor sprigs get denser toward the double ribbon at the hem.
function sprigs(ctx, item) {
  ctx.scale(4, 2);
  ctx.fillStyle = item.color;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = item.trim;
  for (const [y, h] of [
    [0, 32],
    [477, 3],
    [486, 12],
    [508, 4],
  ])
    ctx.fillRect(0, y, 512, h);
  const ellipse = (x, y, w, h, a, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, a, 0, 2 * Math.PI);
    ctx.fill();
  };
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 16; j++) {
      ctx.save();
      ctx.translate(
        14 + j * 32 + 5 * Math.sin(i * 2 + j * 5),
        58 + i * 49 + 14 * Math.sin(j * 2 + i),
      );
      ctx.scale(0.28 + 0.029 * i, 0.53 + 0.068 * i);
      ctx.rotate(Math.sin(4 * j + i) * 0.75);
      for (let k = -1; k <= 1; k += 2)
        ellipse(k * 7, 8, 2.2, 6, -k * 0.85, "#647863");
      for (const [x, y, r, c] of [
        [5, -8, 3, item.trim],
        [-8, -3, 2.5, "#b74971"],
        [0, 1, 4, "#fff5ed"],
      ]) {
        for (let k = 0; k < 5; k++) {
          const a = 1.257 * k;
          ellipse(x + r * Math.cos(a), y + r * Math.sin(a), r, r * 0.65, a, c);
        }
        ellipse(x, y, r * 0.52, r * 0.52, 0, "#daa34c");
      }
      ctx.restore();
    }
}
function cloth(item, repeats, length) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d"),
    img = ctx.createImageData(512, 512);
  if (item.sunday) {
    canvas.width = 2048;
    canvas.height = 1024;
    sprigs(ctx, item);
  } else {
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const u = (repeats * x) / 512,
          v = (length * y) / 512;
        const edge =
          y > 506 ||
          (!item.nightie && (y < 14 || Math.abs(y - 475) < 2)) ||
          (item.split && (x < 3 || x > 508));
        const lace = !item.nightie && y > 475 && !edge;
        const color = edge ? item.edge : item.main;
        const a = edge ? 1 : weave(lace ? "Lace" : item.fabric, u, v);
        const pixel = (y * 512 + x) * 4;
        for (let c = 0; c < 3; c++) img.data[pixel + c] = color[c];
        let density = 1;
        if (item.nightie) {
          // A double layer sweeps across the hip and thins toward the hem.
          const bias = Math.sin((Math.PI * y) / 512) ** 2;
          const seam = Math.min(1, y / 64);
          density = edge ? 1 : (1 + 0.52 * bias) * seam;
        }
        img.data[pixel + 3] = 255 * a * density;
      }
    ctx.putImageData(img, 0, 0);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  return map;
}

// Enclose each horizontal slice with a convex support polygon. Ease the
// envelope outward toward the hem so the fabric clears both thighs.
export function drape(hero, settings) {
  const sunday =
    settings.layers?.dress === "sunday" &&
    hero.params.top === "peplum_top" &&
    (settings.layers.solo
      ? settings.layers.solo === "dress"
      : !settings.layers.hidedress);
  const style = settings.layers?.styles?.sunday;
  const item = dye(
    sunday
      ? {
          sunday: true,
          name: "Easter Sunday skirt",
          color: style?.color ?? lilac,
          trim: style?.trim ?? plum,
          opacity: 1,
          hem: 0.218,
          folds: 16,
          flare: 0.101,
        }
      : selection(settings, "slip"),
  );
  if (
    !item ||
    item.opacity === 0 ||
    (!sunday && hero.params.top !== "bikini_top") ||
    hero.params.bottom !== "bikini_bottom"
  )
    return;
  const H = hero.height,
    rows = 40,
    cols = 128,
    turn = 2 * Math.PI;
  const bytes = hero.glb,
    start =
      28 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, start - 8)),
  );
  const hip = json.nodes.find((n) => n.name === "Hips").translation[1] / H;
  const top = hip + (sunday ? 0.136 : item.nightie ? waist : 0.157),
    base = hip - 0.52 + item.hem;
  const normals = Array.from({ length: 36 }, (_, i) => [
    Math.sin((turn * i) / 36),
    Math.cos((turn * i) / 36),
  ]);
  const support = Array.from({ length: rows + 1 }, () =>
    new Float32Array(normals.length).fill(0.042),
  );
  const arms = json.skins[0].joints.map((i) =>
    /Arm|Hand|Shoulder/.test(json.nodes[i].name),
  );
  hero.scene.traverse((obj) => {
    if (
      !obj.isMesh ||
      (!(sunday && obj.material.name === "Peplum top") &&
        !/^(Skin|Bikini bottom|Bikini waist ties|Bikini top)$/.test(
          obj.material.name,
        ))
    )
      return;
    const { position, skinIndex, skinWeight } = obj.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) / H;
      if (y < base - 0.018 || y > top + 0.012) continue;
      if (skinIndex) {
        let arm = 0;
        for (let j = 0; j < 4; j++)
          if (arms[skinIndex.getComponent(i, j)])
            arm += skinWeight.getComponent(i, j);
        if (arm > 0.26) continue;
      }
      const x = position.getX(i) / H,
        z = position.getZ(i) / H;
      if (Math.abs(x) > 0.226) continue;
      const row = Math.min(
        rows,
        Math.max(0, Math.round(((top - y) / (top - base)) * rows)),
      );
      const slice = support[row];
      for (let j = 0; j < normals.length; j++) {
        const [nx, nz] = normals[j];
        slice[j] = Math.max(slice[j], nx * x + nz * z);
      }
    }
  });
  for (let j = 0; j < normals.length; j++) {
    for (let i = rows - 1; i >= 0; i--)
      support[i][j] = Math.max(
        support[i][j],
        support[i + 1][j] - (sunday ? 0.013 : 0.006),
      );
    for (let i = 1; i <= rows; i++)
      support[i][j] = Math.max(support[i][j], support[i - 1][j] - 0.0014);
  }
  if (sunday) {
    // Soften the peplum-to-skirt transition. The allowance below absorbs
    // the small difference at convex peaks without flattening out the folds.
    for (let pass = 0; pass < 4; pass++) {
      const previous = support.map((row) => row.slice());
      for (let i = 1; i < rows; i++)
        for (let j = 0; j < normals.length; j++)
          support[i][j] =
            (previous[i - 1][j] + 2 * previous[i][j] + previous[i + 1][j]) / 4;
    }
  }
  const pos = [],
    uv = [],
    triangles = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    for (let col = 0; col <= cols; col++) {
      const u = col / cols,
        angle = u * turn + (1 - 2 * u) * (item.split ? 0.045 + 0.7 * v * v : 0);
      const x = Math.sin(angle),
        z = Math.cos(angle);
      let r = Infinity;
      for (let j = 0; j < normals.length; j++) {
        const dot = x * normals[j][0] + z * normals[j][1];
        if (dot > 0.1) r = Math.min(r, support[row][j] / dot);
      }
      const wave = Math.cos((item.folds ?? 18) * angle + 0.55 * v);
      const pleat = item.nightie
        ? 0.004 * Math.cos(32 * angle - 0.6 * v) * v * v
        : 0;
      r +=
        (item.nightie ? 0.002 : 0.005) +
        v * (item.flare ?? (item.id === "night" ? 0.019 : 0.048)) +
        0.008 * wave * v +
        pleat;
      pos.push(
        H * x * r,
        H *
          (top -
            (top - base) * v +
            (item.scallop ? 0.013 : 0.003) * wave * v * v),
        H * z * r,
      );
      uv.push(u, v);
      const i = row * (cols + 1) + col;
      if (row && col)
        triangles.push(i - cols - 2, i - 1, i, i - cols - 2, i, i - cols - 1);
    }
  }
  // Measure arc length along each cross section. Equal angular spacing
  // would magnify a motif across the front of a deep or asymmetric body.
  for (let row = 0; row <= rows; row++) {
    const first = row * (cols + 1);
    let arc = 0;
    for (let j = 1; j <= cols; j++) {
      const k = (first + j) * 3;
      arc += Math.hypot(pos[k] - pos[k - 3], pos[k + 2] - pos[k - 1]);
      uv[2 * (first + j)] = arc;
    }
    for (let j = 1; j <= cols; j++) uv[2 * (first + j)] /= arc;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  // Fan the hem around the posed thighs. Only the viewer applies this
  // target, keeping exported positions in the neutral bind pose.
  const wide = geo.attributes.position.clone();
  for (let i = 0; i < wide.count; i++) {
    const belowHip = Math.max(0, hip * H - wide.getY(i));
    const x = wide.getX(i);
    wide.setX(i, x + 0.47 * belowHip * Math.tanh(x / (0.079 * H)));
  }
  geo.morphAttributes.position = [wide];
  if (item.nightie || sunday) {
    // Let the free hem travel forward and rise at the sides with the knees.
    // The waist stays anchored and the stance target remains independent.
    const squat = geo.attributes.position.clone();
    squat.name = "lap";
    const ease = T.MathUtils.lerp(
      0.078,
      0.038,
      T.MathUtils.smoothstep(settings.weight ?? 0.5, 0.6, 1.6),
    );
    for (let i = 0; i < squat.count; i++) {
      const x = squat.getX(i),
        y = squat.getY(i),
        z = squat.getZ(i);
      const fall = T.MathUtils.clamp((top - y / H) / (top - base), 0, 1);
      const angle = Math.atan2(x, z);
      const side = Math.sin(angle);
      const front = Math.cos(angle);
      const overThigh =
        T.MathUtils.smoothstep(Math.abs(side), 0.12, 0.68) *
        T.MathUtils.smoothstep(front, -0.36, 0.46);
      const shift = H * fall * T.MathUtils.smoothstep(front, -0.65, 0.12);
      squat.setXYZ(
        i,
        x + ease * shift * side,
        y + (0.042 + 0.206 * overThigh + 0.07 * side ** 2) * shift,
        z + (0.021 + 0.036 * front) * shift,
      );
    }
    geo.morphAttributes.position.push(squat);
  }
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  let perimeter = 0;
  for (let i = 1; i <= cols; i++) {
    const k = 3 * (Math.floor(rows * 0.65) * (cols + 1) + i);
    perimeter += Math.hypot(pos[k] - pos[k - 3], pos[k + 2] - pos[k - 1]);
  }
  const material = new T.MeshStandardMaterial({
    name: item.name,
    map: cloth(item, Math.round(perimeter / 0.064), ((top - base) * H) / 0.064),
    transparent: !sunday,
    opacity: item.opacity,
    side: T.DoubleSide,
    roughness: item.fabric === "Satin" ? 0.29 : 0.74,
    depthWrite: sunday,
  });
  const mesh = (hero.drape = new T.Mesh(geo, material));
  hero.scene.add(mesh);
}

// Keep the source skin influences for clothing. Hair and loose skirts
// each use a single joint in the neutral pose.
export async function exportAccessory(mesh, json, append, joint) {
  const { geometry: g, material: m } = mesh;
  let index;
  if (m.map) {
    const image = await new Promise((resolve) => m.map.image.toBlob(resolve));
    const view = append(new Uint8Array(await image.arrayBuffer()));
    const source =
      json.images.push({ bufferView: view, mimeType: "image/png" }) - 1;
    // glTF defaults to REPEAT, while the cup border and other cropped
    // patterns use edge clamping. Match each axis of the preview material.
    const wrap = (mode) =>
      mode === T.RepeatWrapping
        ? 10497
        : mode === T.MirroredRepeatWrapping
          ? 33648
          : 33071;
    const sampler =
      (json.samplers ??= []).push({
        wrapS: wrap(m.map.wrapS),
        wrapT: wrap(m.map.wrapT),
      }) - 1;
    index = json.textures.push({ source, sampler }) - 1;
  }
  const material =
    json.materials.push({
      name: m.name,
      doubleSided: m.side === T.DoubleSide,
      alphaMode: m.transparent ? "BLEND" : m.alphaTest ? "MASK" : "OPAQUE",
      ...(m.alphaTest && !m.transparent ? { alphaCutoff: m.alphaTest } : {}),
      pbrMetallicRoughness: {
        ...(index != null ? { baseColorTexture: { index } } : {}),
        baseColorFactor: [...m.color.toArray(), m.opacity],
        metallicFactor: m.metalness,
        roughnessFactor: m.roughness,
      },
    }) - 1;
  json.meshes[0].primitives.push({
    material,
    ...exportGeometry(g, json, append, joint),
  });
}

export function exportGeometry(g, json, append, joint) {
  const add = (array, type, width, componentType = 5126, extra = {}) =>
    json.accessors.push({
      bufferView: append(
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength),
      ),
      type,
      componentType,
      count: array.length / width,
      ...extra,
    }) - 1;
  const { normal, uv, skinIndex, skinWeight } = g.attributes;
  const position = g.attributes.restPosition ?? g.attributes.position;
  let joints = skinIndex?.array,
    weights = skinWeight?.array;
  if (joint) {
    const bone = json.skins[0].joints.findIndex(
      (id) => json.nodes[id].name === joint,
    );
    if (bone < 0) throw Error("Missing joint " + joint);
    joints = new Uint16Array(4 * position.count);
    weights = new Float32Array(4 * position.count);
    for (let i = 0; i < position.count; i++) {
      joints[i * 4] = bone;
      weights[i * 4] = 1;
    }
  }
  const bounds = new T.Box3().setFromBufferAttribute(position);
  const attributes = {
    POSITION: add(position.array, "VEC3", 3, 5126, {
      min: bounds.min.toArray(),
      max: bounds.max.toArray(),
    }),
    NORMAL: add((g.attributes.restNormal ?? normal).array, "VEC3", 3),
    TEXCOORD_0: add(uv.array, "VEC2", 2),
    JOINTS_0: add(joints, "VEC4", 4, 5123),
    WEIGHTS_0: add(weights, "VEC4", 4),
  };
  if (g.attributes.color)
    attributes.COLOR_0 = add(
      (g.attributes.restColor ?? g.attributes.color).array,
      "VEC3",
      3,
    );
  return {
    attributes,
    indices: add(
      g.index.array,
      "SCALAR",
      1,
      g.index.array instanceof Uint32Array ? 5125 : 5123,
    ),
  };
}
