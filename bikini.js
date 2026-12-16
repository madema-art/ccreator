// Bind the front panel and its waist ties to the continuous skin before it folds.
// Following triangles through the deformation avoids snapping to the lip of
// the apron, which would be the first hit on the finished silhouette.
export function bindBottom(json, indices, pos, h, hip, strength) {
  if (!strength) return;
  const parts = json.meshes[0].primitives;
  const name = (p) => json.materials[p.material].name;
  const skin = parts.find((p) => name(p) === "Skin");
  const bottom = parts.find((p) => name(p) === "Bikini bottom");
  if (!skin || !bottom) return;
  const faces = indices(skin);
  const triangles = [];
  for (let k = 0; k < faces.length; k += 3) {
    const a = 3 * faces[k],
      b = 3 * faces[k + 1],
      c = 3 * faces[k + 2];
    if (
      pos[a + 2] < 0.01 * h ||
      Math.abs(pos[a + 1] / h - hip) > 0.11 ||
      Math.abs(pos[a] / h) > 0.15
    )
      continue;
    const dx = pos[b] - pos[a],
      dy = pos[b + 1] - pos[a + 1],
      ex = pos[c] - pos[a],
      ey = pos[c + 1] - pos[a + 1],
      det = dx * ey - dy * ex;
    if (det > 0) triangles.push({ a, b, c, dx, dy, ex, ey, det });
  }
  // Barycentric coordinates on the frontmost skin triangle in the rest pose.
  function sample(x, y) {
    let hit,
      depth = 0;
    for (const { a, b, c, dx, dy, ex, ey, det } of triangles) {
      const u = x - pos[a],
        v = y - pos[a + 1];
      const s = (u * ey - v * ex) / det;
      if (s < 0 || s > 1) continue;
      const t = (v * dx - u * dy) / det;
      if (t < 0 || s + t > 1) continue;
      const r = 1 - s - t;
      const z = r * pos[a + 2] + s * pos[b + 2] + t * pos[c + 2];
      if (z > depth) {
        depth = z;
        hit = { a, b, c, r, s, t, z };
      }
    }
    return hit;
  }
  const bindings = [];
  for (const p of parts) {
    if (p !== bottom && name(p) !== "Bikini waist ties") continue;
    for (const index of new Set(indices(p))) {
      const i = index * 3,
        x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2],
        level = y / h - hip;
      if (level <= -0.042 || level > 0.09 || z < 0.03 * h) continue;
      // Retain the original crotch seam, bows and back. Lower the band
      // progressively between the side ties as the overhang develops.
      const s = Math.min(1, Math.max(0, (0.116 - Math.abs(x / h)) / 0.087));
      const blend = strength * s * s * (3 - 2 * s);
      if (!blend) continue;
      const newY = y - h * blend * 0.57 * Math.max(0, level + 0.034);
      const from = sample(x, y),
        to = sample(x, newY);
      if (!from || !to) continue;
      // Carry the fabric clearance along the final surface normal.
      const gap = Math.min(0.004 * h, Math.max(0.0016 * h, z - from.z));
      bindings.push({
        i,
        ...to,
        gap,
        blend: Math.min(1, blend * 6, (level + 0.042) / 0.008),
        panel: p === bottom,
      });
    }
  }
  return (positions, normals) => {
    for (const { i, a, b, c, r, s, t, gap, blend, panel } of bindings) {
      const interpolate = (buffer, k) =>
        r * buffer[a + k] + s * buffer[b + k] + t * buffer[c + k];
      for (let k = 0; k < 3; k++) {
        const n = interpolate(normals, k);
        positions[i + k] +=
          blend * (interpolate(positions, k) + n * gap - positions[i + k]);
        if (panel) normals[i + k] += blend * (n - normals[i + k]);
      }
      if (panel) {
        const length =
          Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
        for (let k = 0; k < 3; k++) normals[i + k] /= length;
      }
    }
  };
}

// Ara splits the packed GLB into material-local vertex buffers for the
// editor. The triangle order is shared, even when the vertex IDs differ.
export function copyFittedGarment(mesh, json, indices, pos, norm) {
  const name = mesh.material?.name;
  if (
    name !== "Bikini bottom" &&
    name !== "Bikini waist ties" &&
    name !== "Outfit"
  )
    return false;
  const {
    index,
    attributes: { position, normal },
  } = mesh.geometry;
  if (!index) return false;
  const part = json.meshes[0].primitives.find(
    (p) =>
      json.materials[p.material].name === name &&
      json.accessors[p.indices].count === index.count,
  );
  if (!part) return false;
  const packed = indices(part);
  for (let i = 0; i < packed.length; i++) {
    const src = 3 * packed[i],
      dst = 3 * index.array[i];
    for (let k = 0; k < 3; k++) {
      position.array[dst + k] = pos[src + k];
      normal.array[dst + k] = norm[src + k];
    }
  }
  return true;
}
