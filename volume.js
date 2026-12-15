// Ara's mesh uses one shared, metre-scale position stream for body and garments.
// Apply the same smooth displacement to both and keep the original rig and UVs.
export function addVolume(hero, weight) {
  if (weight <= 0.68) return;
  const intensity = Math.pow((weight - 0.68) / 1.12, 1.12);
  const bytes = hero.glb;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const bin = 28 + view.getUint32(12, true);
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, bin - 8)),
  );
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
  const bell = (x) => Math.exp(-x * x);
  function offset(x, y, z, out) {
    const level = y / h,
      side = Math.abs(x) / h;
    const belly = bell((level - 0.616) / 0.104),
      hip = bell((level - 0.485) / 0.116);
    const width = (0.87 * belly + 0.22 * hip) * intensity;
    // Saturate lateral displacement beyond the torso to avoid folding the arms.
    const lateral = Math.tanh(x / (h * 0.092)) * h * 0.104;
    const local = bell((side / 0.16) ** 2);
    const front = 1 + Math.tanh((z / h + 0.007) * 16) * 0.47;
    out[0] = x + lateral * width * (0.22 + 0.78 * local);
    out[1] = y - 0.019 * h * intensity * belly * local * front;
    out[2] =
      z +
      intensity *
        local *
        ((z + 0.013 * h) * (0.81 * belly + 0.31 * hip) * front +
          0.014 * h * belly);
  }
  function warp(pos, norm, bounds) {
    const q = [],
      dx = [],
      dy = [],
      dz = [],
      eps = 0.0001;
    bounds.min = [Infinity, Infinity, Infinity];
    bounds.max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2];
      offset(x, y, z, q);
      offset(x + eps, y, z, dx);
      offset(x, y + eps, z, dy);
      offset(x, y, z + eps, dz);
      for (let j = 0; j < 3; j++) {
        pos[i + j] = q[j];
        bounds.min[j] = Math.min(bounds.min[j], pos[i + j]);
        bounds.max[j] = Math.max(bounds.max[j], pos[i + j]);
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
  }
  warp(pos, norm, bounds);
  const seen = new Set();
  hero.scene.traverse((o) => {
    if (!o.isMesh) return;
    const { position, normal } = o.geometry.attributes;
    if (seen.has(position)) return;
    seen.add(position);
    if (position.array.buffer !== pos.buffer)
      warp(position.array, normal.array, {});
    position.needsUpdate = normal.needsUpdate = true;
    o.geometry.computeBoundingSphere();
    o.frustumCulled = false;
  });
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
