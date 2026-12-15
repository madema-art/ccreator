import { Quaternion, Vector3 } from "three";
import { defaults } from "./areola.js";

// Fit a local plane to the bust in UV space, ignoring the dense raised tip.
// Sampling the plane at the old and new coordinates lets the tip travel along
// a curved chest, preserving its relief and turning its normal with the skin.
function surfaceAt(samples, u, v) {
  const point = new Vector3(),
    du = new Vector3(),
    dv = new Vector3();
  let total = 0,
    x = 0,
    y = 0,
    xx = 0,
    yy = 0,
    xy = 0;
  for (const s of samples) {
    const a = s.u - u,
      b = s.v - v,
      r2 = a * a + b * b;
    if (r2 > 48 * 48) continue;
    const w = Math.exp(-r2 / 360);
    total += w;
    x += w * a;
    y += w * b;
    xx += w * a * a;
    yy += w * b * b;
    xy += w * a * b;
    point.addScaledVector(s.position, w);
    du.addScaledVector(s.position, w * a);
    dv.addScaledVector(s.position, w * b);
  }
  if (!total) return;
  point.divideScalar(total);
  du.addScaledVector(point, -x);
  dv.addScaledVector(point, -y);
  xx -= (x * x) / total;
  xy -= (x * y) / total;
  yy -= (y * y) / total;
  const det = xx * yy - xy * xy;
  if (det < 1e-8) return;
  const normal = new Vector3().crossVectors(dv, du).normalize();
  point.addScaledVector(du, (y * xy - x * yy) / (total * det));
  point.addScaledVector(dv, (x * xy - y * xx) / (total * det));
  return { point, normal };
}

export function bindNipples({ position, normal, uv, restNormal }, frames) {
  const patches = frames.map((frame) => {
    const { x, y } = frame;
    const vertices = [];
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i) * 2048 - x,
        v = uv.getY(i) * 2048 - y;
      const r = Math.hypot(u, v);
      if (r > 106) continue;
      vertices.push({
        i,
        originalU: uv.getX(i),
        originalV: uv.getY(i),
        u,
        v,
        r,
        position: new Vector3().fromBufferAttribute(position, i),
        normal: new Vector3().fromBufferAttribute(normal, i),
      });
    }
    const samples = vertices.filter((p) => p.r >= 10);
    const moving = vertices.filter((p) => p.r < 78);
    return { frame, x, y, samples, moving };
  });
  let lastX = 0.5,
    lastY = 0.5;
  const turn = new Quaternion(),
    out = new Vector3();
  function update({
    horizontal = defaults.horizontal,
    vertical = defaults.vertical,
  } = {}) {
    if (lastX === horizontal && lastY === vertical) return;
    lastX = horizontal;
    lastY = vertical;
    for (const { frame, x, y, samples, moving } of patches) {
      const { side, scaleX, scaleY } = frame;
      // The lower crease and outer edge leave less room for travel.
      // Round the corners of the range and compensate for stretched skin.
      const across = horizontal * 2 - 1,
        up = vertical * 2 - 1;
      const dx =
        side *
        across *
        (across > 0 ? 21 : 26) *
        Math.sqrt(1 - 0.4 * up * up) *
        Math.min(1, scaleX);
      const dy =
        -up *
          (up > 0 ? 23 : 14) *
          Math.sqrt(1 - 0.4 * across * across) *
          Math.min(1, scaleY) -
        0.16 * Math.max(0, dx * side);
      // Move the texture center with the tip, then distribute the UVs
      // with the same falloff as the mesh to avoid stretching the pigment.
      frame.x = x + dx;
      frame.y = y + dy;
      for (const p of moving) {
        const { i, u, v } = p;
        // Start every drag from immutable positions so centering is exact.
        position.setXYZ(i, p.position.x, p.position.y, p.position.z);
        normal.setXYZ(i, p.normal.x, p.normal.y, p.normal.z);
        uv.setXY(i, p.originalU, p.originalV);
        if (!dx && !dy) continue;
        const t = Math.min(
          1,
          Math.max(0, (Math.hypot(u, v > 0 ? v * 1.5 : v) - 9) / 69),
        );
        if (t === 1) continue;
        const from = (p.from ??= surfaceAt(samples, u, v));
        if (!from) continue;
        const weight = 1 - t * t * (3 - 2 * t);
        const to = surfaceAt(samples, u + weight * dx, v + weight * dy);
        if (!to) continue;
        uv.setXY(
          i,
          p.originalU + (weight * dx) / 2048,
          p.originalV + (weight * dy) / 2048,
        );
        turn.setFromUnitVectors(from.normal, to.normal);
        out
          .copy(p.position)
          .sub(from.point)
          .applyQuaternion(turn)
          .add(to.point);
        position.setXYZ(i, out.x, out.y, out.z);
        out.copy(p.normal).applyQuaternion(turn);
        normal.setXYZ(i, out.x, out.y, out.z);
      }
    }
    // A fitted lower layer stores neutral normals for pose resets and export.
    // Update only the edited chest, leaving any posed leg normals out.
    if (restNormal)
      for (const { moving } of patches)
        for (const { i } of moving) restNormal.copyAt(i, normal, i);
    position.needsUpdate = normal.needsUpdate = uv.needsUpdate = true;
  }

  // Ara compacts each preview primitive while the GLB shares a vertex stream.
  // Match only skin vertices at the original, unique UVs of the two patches.
  function write(json, binary) {
    if (lastX === 0.5 && lastY === 0.5) return;
    const byUV = new Map();
    for (const { moving } of patches)
      for (const { i, originalU, originalV } of moving)
        byUV.set(originalU + "," + originalV, i);
    function stream(id, width) {
      const a = json.accessors[id],
        view = json.bufferViews[a.bufferView];
      const Type =
        a.componentType === 5126
          ? Float32Array
          : a.componentType === 5125
            ? Uint32Array
            : Uint16Array;
      return new Type(
        binary.buffer,
        binary.byteOffset + (view.byteOffset || 0) + (a.byteOffset || 0),
        a.count * width,
      );
    }
    for (const mesh of json.meshes)
      for (const part of mesh.primitives) {
        if (json.materials[part.material].name !== "Skin") continue;
        const a = part.attributes,
          coords = stream(a.TEXCOORD_0, 2),
          pos = stream(a.POSITION, 3),
          norms = stream(a.NORMAL, 3);
        const bounds = json.accessors[a.POSITION];
        for (const id of new Set(stream(part.indices, 1))) {
          const x = coords[id * 2],
            y = coords[id * 2 + 1];
          if (y < 0.26 || y > 0.35 || x < 0.28 || x > 0.48) continue;
          const i = byUV.get(x + "," + y);
          if (i === undefined) continue;
          coords[id * 2] = uv.getX(i);
          coords[id * 2 + 1] = uv.getY(i);
          for (let k = 0; k < 3; k++) {
            const v = (pos[id * 3 + k] = position.getComponent(i, k));
            norms[id * 3 + k] = normal.getComponent(i, k);
            bounds.min[k] = Math.min(bounds.min[k], v);
            bounds.max[k] = Math.max(bounds.max[k], v);
          }
        }
      }
  }
  return { update, write };
}
