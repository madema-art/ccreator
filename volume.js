import { bustAnchor } from "./foundation.js";
import { BufferAttribute } from "three";
import { portraitField, toothShow } from "./portrait.js";
// Ara's mesh uses one shared, metre-scale position stream for body and garments.
// Apply the same smooth displacement to both and keep the original rig and UVs.
import { deformation, refitRig } from "./tissue.js";
import { openHem, clearSkirt, skirtNormals } from "./open-hem.js";
import { bindBottom, copyFittedGarment } from "./bikini.js";
import { armChestContact, thighFolds, torsoFolds } from "./folds.js";
import { selection, chestSupport, heelStyle, liquidSuit } from "./intimates.js";
import { gradePanel, garmentMaterial } from "./grading.js";
import { defaults } from "./shaping.js";
export function addVolume(hero, weight, settings = {}) {
  hero.compliance = 1 - (settings.tissue?.Firmness ?? 0.5);
  const lined = openHem(hero.params?.outfit);
  const tissue = deformation(settings.tissue);
  const cleft = settings.modifiers?.["chin/chin-cleft"] ?? 0;
  const heel = heelStyle(settings);
  const shape = { ...defaults, ...settings };
  const chestSize = settings.breastSize ?? 0.5;
  const support = (hero.chestSupport = chestSupport(settings, hero.params));
  const pushUp = selection(settings, "bra")?.id === "pushUp" ? support ** 2 : 0;
  const bustFit = !!liquidSuit(settings, hero.params) || support > 0;
  const fullness = Math.min(1, chestSize) + 0.35 * Math.max(0, chestSize - 1);
  const seatSize =
    ((settings.modifiers?.["buttocks/buttocks-volume"] ?? 0) + 1) / 2;
  const chestExtra = Math.max(0, chestSize - 1) / 2;
  const seatExtra = Math.max(0, seatSize - 1) / 2;
  const flatten = Math.max(0, 1 - seatSize * 4);
  const rolls = torsoFolds(shape, weight);
  const folds = thighFolds(shape, weight, seatSize);
  if (folds.apronFit) hero.apron = folds;
  if (
    !cleft &&
    !Object.keys(settings.portrait ?? {}).length &&
    shape.bellySize === 0.5 &&
    !bustFit &&
    !lined &&
    !heel &&
    !folds.active &&
    !rolls &&
    !tissue.active &&
    !chestExtra &&
    !seatExtra &&
    !flatten &&
    weight <= 0.68 &&
    ["projection", "lift", "seatWidth", "roundness"].every(
      (k) => shape[k] === 0.5,
    )
  )
    return;
  const intensity = Math.pow(Math.max(0, weight - 0.68) / 1.12, 1.12);
  const bytes = hero.glb;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const bin = 28 + view.getUint32(12, true);
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, bin - 8)),
  );
  const sculpt = portraitField(hero, settings.portrait, json, settings);
  const attrs = json.meshes[0].primitives[0].attributes;
  function stream(id) {
    const a = json.accessors[id],
      v = json.bufferViews[a.bufferView];
    if (
      a.componentType !== 5126 ||
      a.type !== "VEC3" ||
      (v.byteStride && v.byteStride !== 12)
    )
      throw Error("Unexpected character layout");
    return new Float32Array(
      bytes.buffer,
      bytes.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0),
      3 * a.count,
    );
  }
  const pos = stream(attrs.POSITION),
    norm = stream(attrs.NORMAL);
  const bounds = json.accessors[attrs.POSITION];
  const h = hero.height;
  const hipHeight =
    (json.nodes.find((n) => n.name === "Hips")?.translation?.[1] ?? h * 0.52) /
    h;
  function indices(part) {
    const accessor = json.accessors[part.indices];
    const buffer = json.bufferViews[accessor.bufferView];
    const ArrayType =
      accessor.componentType === 5125 ? Uint32Array : Uint16Array;
    return new ArrayType(
      bytes.buffer,
      bytes.byteOffset +
        bin +
        (buffer.byteOffset || 0) +
        (accessor.byteOffset || 0),
      accessor.count,
    );
  }
  // Use the same pre-deformation landmark as the concentric stitched panels.
  let apex;
  if (support && selection(settings, "bra")?.id === "cone") {
    const a = json.accessors[attrs.TEXCOORD_0],
      b = json.bufferViews[a.bufferView];
    const uv = new Float32Array(
      bytes.buffer,
      bytes.byteOffset + bin + (b.byteOffset || 0) + (a.byteOffset || 0),
      2 * a.count,
    );
    apex = bustAnchor(
      indices(
        json.meshes[0].primitives.find(
          (p) => json.materials[p.material].name === "Skin",
        ),
      ),
      pos,
      uv,
      h,
      hipHeight,
    );
  }
  // Keep the shoe and ankle fixed. Ease into knee flexion, counterbalance
  // at the pelvis and return the shoulders over the supporting foot.
  const posture =
    heel &&
    ((y) => {
      const level = y / h - hipHeight;
      const amount = (heel.height / 10) * h;
      const bell = (t) => Math.exp(-t * t);
      const u = Math.max(0, Math.min(1, (level + 0.385) / 0.12));
      const flex = u * u * (3 - 2 * u) * amount;
      return [
        -0.004 * flex,
        flex *
          (0.017 * bell((level + 0.226) / 0.091) -
            0.014 * bell((level - 0.012) / 0.098) +
            0.009 * bell((level - 0.185) / 0.103) +
            0.004),
      ];
    });
  const fitBottom = bindBottom(
    json,
    indices,
    pos,
    h,
    hipHeight,
    folds.apronFit,
  );
  // Work in fractions of standing height. Bias the lower abdomen forward
  // without multiplying its projection by the existing stomach depth.
  const bell = (x) => Math.exp(-x * x);
  const gate = (x) => 0.5 + 0.5 * Math.tanh(x);
  // Size is relative to the saved build. The small end can take out
  // existing depth without flattening the lumbar spine or the hip joint.
  const belly = (shape.bellySize - 0.5) * 2;
  const reach = intensity * (0.6 + 0.8 * shape.bellyDepth);
  // Ara packs all primitives into one position stream in GLB. Isolate
  // the eyeballs from lid shaping in both that stream and the live meshes.
  const eyeballs = new Set();
  if (settings.portrait?.lidRoll || settings.portrait?.lidShelf) {
    for (const p of json.meshes[0].primitives)
      if (json.materials[p.material]?.name === "Eyes")
        for (const i of indices(p)) eyeballs.add(i);
  }
  function offset(x, y, z, out, globe) {
    const u = x / h,
      t = y / h,
      v = z / h,
      side = Math.abs(u);
    const local = bell((side / 0.154) ** 2);
    const front = gate((v - 0.016) * 29);
    const waist = bell((t - 0.61) / 0.117);
    const hip = bell((t - 0.487) / 0.115);
    const lower = bell((t - 0.59) / 0.092);
    const apron = bell((t - 0.509) / 0.101);
    const pelvis = shape.pelvis * 2;
    const lateral = Math.tanh(u / 0.092) * 0.104;
    const rear = gate((-v - 0.012) * 42) * bell((side / 0.115) ** 4);
    const center = 0.511 + (shape.lift - 0.5) * 0.052;
    const seat = rear * bell((t - center) / (0.058 + shape.roundness * 0.04));
    const projection = (shape.projection - 0.5) * 0.058;
    const upper = rear * bell((t - 0.552) / 0.052);
    const base = rear * bell((t - 0.48) / 0.05);
    const glute =
      (shape.lift - 0.5) * 0.022 * (upper - base) +
      (shape.roundness - 0.5) * 0.021 * (base + upper - seat);
    const width =
      (0.66 * waist + 0.26 * hip + 0.12 * lower * pelvis) * intensity;
    const sag =
      front *
      local *
      intensity *
      (0.015 + 0.05 * shape.hang) *
      bell((t - 0.584) / 0.106);
    out[0] =
      x +
      h *
        (lateral * width * (0.17 + 0.83 * local) +
          seat * u * (shape.seatWidth - 0.5) * 0.49);
    out[1] = y - h * sag + h * seat * (shape.lift - 0.5) * 0.024;
    out[2] =
      z +
      h *
        (local *
          front *
          (reach * (0.052 * waist + 0.021 * lower) +
            intensity * pelvis * 0.023 * apron) -
          rear * intensity * (0.014 * hip + 0.008 * waist) -
          projection * seat -
          glute);
    // These additions extend the native morphs beyond their supported range.
    // Garments start with the same transform, then the bikini follows its skin anchors.
    const chest =
      chestExtra *
      gate((v - 0.018) * 48) *
      bell((t - 0.714) / 0.068) *
      bell((side / 0.091) ** 2) *
      (0.84 + 0.16 * bell((side - 0.05) / 0.032));
    const back =
      seatExtra *
      rear *
      bell((t - center) / 0.086) *
      (0.87 + 0.13 * bell((side - 0.047) / 0.038));
    out[2] += h * (0.145 * chest - 0.155 * back + 0.022 * flatten * seat);
    out[0] += x * (0.67 * chest + 0.68 * back);
    // Gather from the sides, keep the sternum fixed and lift from below.
    // Work in rest coordinates so skin, cup and cloth share the same field.
    if (bustFit && t > 0.595 && t < 0.835 && v > 0.01 && side < 0.13) {
      const footprint =
        Math.max(0, 1 - ((t - 0.715) / 0.12) ** 2) ** 2 *
        (1 - (side / 0.13) ** 4) ** 2 *
        (1 - Math.exp(-(((v - 0.01) / 0.043) ** 2)));
      if (apex) {
        const distance = Math.hypot(side - apex[0], t - hipHeight - apex[1]);
        const taper = Math.max(0, 1 - distance / 0.047);
        out[2] += h * 0.022 * taper * taper * Math.min(1, (v - 0.01) / 0.035);
      }
      const center = bell(side / (0.016 + 0.009 * (1 - support)));
      const gather = footprint * support * (0.13 + fullness * 0.87);
      // Lower-cup support moves the volume upward and inward. The
      // centre stays fixed and the upper pole receives a soft roll.
      const bolster =
        pushUp * footprint * (1 - center) * (0.34 + 0.66 * fullness);
      out[0] -= out[0] * (gather * (0.16 + 0.15 * center) + 0.1 * bolster);
      out[1] += h * bolster * (0.008 + 0.013 * bell((t - 0.69) / 0.058));
      out[2] +=
        h *
        bolster *
        (0.012 * bell((t - 0.744) / 0.045) - 0.005 * bell((t - 0.675) / 0.042));
      out[1] +=
        h * gather * (0.006 + 0.009 * bell((t - 0.681) / 0.048)) * (1 - center);
      out[2] +=
        h *
        footprint *
        fullness *
        (0.005 * support * (1 - center) -
          (0.003 + 0.004 * support + 0.008 * chestExtra) * center);
    }
    if (belly && t > 0.435 && t < 0.714 && v > 0 && side < 0.17) {
      const vertical = (t - 0.57) / (t < 0.57 ? 0.135 : 0.144);
      const pad =
        (1 - vertical ** 2) ** 2 *
        (1 - (side / 0.17) ** 4) ** 2 *
        (1 - Math.exp(-((v / 0.04) ** 2)));
      const depth =
        belly > 0
          ? 0.097 * (0.68 + 0.64 * shape.bellyDepth)
          : Math.min(0.094, Math.max(0, out[2] / h - 0.027) * 0.66);
      out[2] += h * belly * pad * depth;
      out[0] += x * 0.24 * belly * pad;
      out[1] -= h * 0.032 * belly * pad * shape.hang;
    }
    sculpt?.(x, y, z, out, globe);
    if (tissue.active) tissue.apply(u, t, v, h, out);
    out[1] += h * (chest * (t - 0.728) * 0.66 + back * (t - center) * 0.54);
    rolls?.(u, t, v, h, out);
    if (folds.active) folds.apply(side, t, v, hipHeight, h, out);
    if (posture) {
      const [dy, dz] = posture(y);
      out[1] += dy;
      out[2] += dz;
    }
  }
  const armContact = armChestContact(shape, weight, h, offset);
  const panels =
    intensity > 0
      ? json.meshes[0].primitives.filter((p) =>
          garmentMaterial(json.materials[p.material].name),
        )
      : [];
  const texCoords = json.accessors[attrs.TEXCOORD_0];
  const packedUV =
    panels.length && texCoords?.componentType === 5126
      ? new Float32Array(
          bytes.buffer,
          bytes.byteOffset +
            bin +
            (json.bufferViews[texCoords.bufferView].byteOffset || 0) +
            (texCoords.byteOffset || 0),
          texCoords.count * 2,
        )
      : null;
  // Keep the horizontal release offsets in bind space. The animation
  // pass can relax each side independently without rebuilding the rig.
  const recovery = (array) =>
    armContact &&
    new BufferAttribute(new Float32Array((array.length / 3) * 2), 2);
  const packedRecovery = recovery(pos);
  function warp(pos, norm, bounds, mesh, release) {
    const cloth =
      panels.length && (bounds || garmentMaterial(mesh.material.name));
    const rest = (cloth || (lined && bounds)) && pos.slice();
    const q = [],
      dx = [],
      dy = [],
      dz = [],
      eps = 0.0001;

    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2];
      const globe =
        eyeballs.size > 0 &&
        (bounds ? eyeballs.has(i / 3) : mesh.material.name === "Eyes");
      offset(x, y, z, q, globe);
      offset(x + eps, y, z, dx, globe);
      offset(x, y + eps, z, dy, globe);
      offset(x, y, z + eps, dz, globe);
      if (armContact) {
        const u = x / h,
          t = y / h,
          v = z / h,
          step = eps / h;
        const freeX = q[0],
          freeZ = q[2];
        armContact(u, t, v, q);
        armContact(u + step, t, v, dx);
        armContact(u, t + step, v, dy);
        armContact(u, t, v + step, dz);
        release.setXY(i / 3, freeX - q[0], freeZ - q[2]);
      }
      for (let j = 0; j < 3; j++) {
        pos[i + j] = q[j];
        dx[j] -= q[j];
        dy[j] -= q[j];
        dz[j] -= q[j];
      }
      // Inverse transpose of the local deformation gradient, up to normalization.
      const nx = norm[i],
        ny = norm[i + 1],
        nz = norm[i + 2];
      for (let j = 0; j < 3; j++) {
        const a = (j + 1) % 3,
          b = (j + 2) % 3;
        norm[i + j] =
          nx * (dy[a] * dz[b] - dy[b] * dz[a]) +
          ny * (dz[a] * dx[b] - dz[b] * dx[a]) +
          nz * (dx[a] * dy[b] - dx[b] * dy[a]);
      }
      const length = Math.hypot(norm[i], norm[i + 1], norm[i + 2]) || 1;
      for (let j = 0; j < 3; j++) norm[i + j] /= length;
    }
    if (cloth) {
      const done = new Uint8Array(pos.length / 3);
      if (bounds) {
        for (const panel of panels)
          gradePanel(indices(panel), rest, pos, packedUV, h, intensity, done);
      } else if (mesh.geometry.index) {
        const uv = mesh.geometry.attributes.uv;
        gradePanel(
          mesh.geometry.index.array,
          rest,
          pos,
          uv?.array,
          h,
          intensity,
          done,
        );
        if (uv) uv.needsUpdate = true;
      }
    }
    if (!bounds) return;
    fitBottom?.(pos, norm);
    if (lined) {
      const find = (name) =>
        json.meshes[0].primitives.find(
          (p) => json.materials[p.material].name === name,
        );
      const skin = find("Skin"),
        skirt = find("Outfit");
      if (skin && skirt) {
        const arms = json.skins[0].joints.map((id) =>
          /Hand|Arm|Shoulder/.test(json.nodes[id].name),
        );
        const a = json.accessors[attrs.JOINTS_0],
          buf = json.bufferViews[a.bufferView];
        const joints = new (
          a.componentType === 5121 ? Uint8Array : Uint16Array
        )(
          bytes.buffer,
          bytes.byteOffset + bin + (buf.byteOffset || 0) + (a.byteOffset || 0),
          a.count * 4,
        );
        clearSkirt(
          pos,
          rest,
          indices(skin),
          indices(skirt),
          h,
          hipHeight,
          (id) => arms[joints[id * 4]],
        );
        skirtNormals(pos, norm, indices(skirt), h, hipHeight);
      }
    }
    bounds.min = [Infinity, Infinity, Infinity];
    bounds.max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        bounds.min[j] = Math.min(bounds.min[j], pos[i + j]);
        bounds.max[j] = Math.max(bounds.max[j], pos[i + j]);
      }
    }
  }
  warp(pos, norm, bounds, null, packedRecovery);
  const show = toothShow(settings.portrait);
  // Match triangle corners across the packed GLB and the live primitive.
  // The jaw target identifies the lower row even when mouth height changes.
  if (show.upper || show.lower) {
    const part = json.meshes[0].primitives.find(
      (p) => json.materials[p.material]?.name === "Teeth",
    );
    if (part)
      hero.scene.traverse((o) => {
        if (o.material?.name !== "Teeth") return;
        const g = o.geometry,
          jaw = g.morphAttributes.position?.[o.morphTargetDictionary?.jawOpen];
        if (!jaw) return;
        const packed = indices(part),
          live = g.index.array;
        const visited = new Set();
        for (let j = 0; j < packed.length; j++) {
          const i = packed[j];
          if (visited.has(i)) continue;
          visited.add(i);
          pos[3 * i + 1] +=
            jaw.getY(live[j]) < -0.003 ? show.lower : show.upper;
        }
      });
  }
  const seen = new Map();
  hero.scene.traverse((o) => {
    if (!o.isMesh) return;
    const { position, normal } = o.geometry.attributes;
    if (seen.has(position)) {
      if (seen.get(position))
        o.geometry.setAttribute("armRecovery", seen.get(position));
      return;
    }
    let release = position.array.length === pos.length ? packedRecovery : null;
    if (position.array.buffer !== pos.buffer) {
      if (position.array.length === pos.length) {
        position.array.set(pos);
        normal.array.set(norm);
        if (packedUV && o.geometry.attributes.uv)
          o.geometry.attributes.uv.array.set(packedUV);
      } else if (
        !(fitBottom || lined) ||
        !copyFittedGarment(o, json, indices, pos, norm)
      ) {
        release = recovery(position.array);
        warp(position.array, normal.array, null, o, release);
        if (o.material?.name === "Teeth" && (show.upper || show.lower)) {
          const jaw =
            o.geometry.morphAttributes.position?.[
              o.morphTargetDictionary?.jawOpen
            ];
          if (jaw)
            for (const i of new Set(o.geometry.index.array))
              position.array[3 * i + 1] +=
                jaw.getY(i) < -0.003 ? show.lower : show.upper;
        }
      }
    }
    seen.set(position, release);
    if (release) o.geometry.setAttribute("armRecovery", release);
    position.needsUpdate = normal.needsUpdate = true;
    o.geometry.computeBoundingSphere();
    o.frustumCulled = false;
  });
  if (tissue.rigged || posture) refitRig(hero, json, bin, tissue, posture);
  const encoded = new TextEncoder().encode(JSON.stringify(json));
  const nextBin = 28 + Math.ceil(encoded.length / 4) * 4;
  const result = new Uint8Array(nextBin + bytes.length - bin);
  result.set(bytes.subarray(0, 20));
  result.fill(32, 20, nextBin - 8);
  result.set(encoded, 20);
  result.set(bytes.subarray(bin - 8), nextBin - 8);
  const header = new DataView(result.buffer);
  header.setUint32(8, result.length, true);
  header.setUint32(12, nextBin - 28, true);
  hero.glb = result;
}
