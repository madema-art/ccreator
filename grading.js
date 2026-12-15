// Only the repeating fabrics from the procedural wardrobe can be tiled.
// Keep decals, identity textures, skin, shoes and jewellery at their authored UVs.
export const garmentMaterial = (name) =>
  /\b(tee|jeans|shorts|shirt|blouse|skirt|jacket|trousers|top|pants|gown|dress|coat|overcoat|vest|tunic|scrubs?|singlet|suit|techwear|uniform|straps)\b/i.test(
    name,
  ) && !/bikini/i.test(name);

// Measure horizontal and vertical growth independently. Use one scale per
// panel, so adjacent triangles stay connected across changes of curvature.
export function gradePanel(index, rest, points, uv, h, strength, done) {
  const horizontal = [0, 0],
    vertical = [0, 0];
  for (const id of index) {
    if (done[id]) continue;
    done[id] = 1;
    const k = id * 3,
      x = rest[k] / h,
      t = rest[k + 1] / h,
      z = rest[k + 2] / h;
    const ease =
      h *
      strength *
      0.006 *
      Math.exp(-(((t - 0.57) / 0.128) ** 2) - (x / 0.16) ** 6);
    points[k] += ease * Math.tanh(x / 0.058);
    points[k + 2] += ease * Math.tanh(z / 0.039);
  }
  if (!uv) return;
  for (let i = 0; i < index.length; i++) {
    const a = index[i] * 3,
      b = index[i % 3 === 2 ? i - 2 : i + 1] * 3;
    for (let j = 0; j < 2; j++) {
      const p = j ? points : rest;
      horizontal[j] += Math.hypot(p[a] - p[b], p[a + 2] - p[b + 2]);
      vertical[j] += Math.abs(p[a + 1] - p[b + 1]);
    }
  }
  const scale = ([before, after]) =>
    before ? Math.min(1.75, Math.max(1, after / before)) : 1;
  const u = scale(horizontal),
    v = scale(vertical);
  for (const id of index) {
    if (done[id] === 2) continue;
    done[id] = 2;
    uv[2 * id] *= u;
    uv[2 * id + 1] *= v;
  }
}
