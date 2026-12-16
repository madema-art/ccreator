import { BufferGeometry, BufferAttribute } from "three";
// Complete outfits use a separate vertex deletion mask from layered clothes.
export function openHem(id) {
  return (
    id === "female_elegantsuit01" ||
    id === "toigo_female_suit" ||
    /dress|skirt|tunic|kimono/.test(id)
  );
}

// Measure the support of the covered body in horizontal sections. Cloth
// can hang past a fold but shouldn't tuck back into the space below it.
export function clearSkirt(pos, rest, skin, skirt, h, hip, isArm) {
  const top = hip + 0.13;
  const directions = Array.from({ length: 40 }, (_, i) => [
    Math.sin((i * Math.PI) / 20),
    Math.cos((i * Math.PI) / 20),
  ]);
  const rows = Array.from(
    { length: 90 },
    () => new Float32Array(directions.length),
  );
  const row = (y) =>
    Math.max(0, Math.min(rows.length - 1, Math.floor((top - y) * 120)));
  for (const id of new Set(skin)) {
    const k = id * 3,
      y = pos[k + 1] / h;
    if (y > top || y < 0.06 || isArm(id)) continue;
    const x = pos[k] / h,
      z = pos[k + 2] / h;
    const slice = rows[row(y)];
    for (let j = 0; j < directions.length; j++) {
      const [u, v] = directions[j];
      slice[j] = Math.max(slice[j], u * x + v * z);
    }
  }
  for (let i = 1; i < rows.length; i++)
    for (let j = 0; j < directions.length; j++)
      rows[i][j] = Math.max(rows[i][j], rows[i - 1][j] - 0.001);
  for (let i = rows.length - 2; i >= 0; i--)
    for (let j = 0; j < directions.length; j++)
      rows[i][j] = Math.max(rows[i][j], rows[i + 1][j] - 0.004);
  for (const id of new Set(skirt)) {
    const k = id * 3;
    if (rest[k + 1] / h > top || isArm(id)) continue;
    // Do not transfer the deep folds of the body to a hanging skirt.
    const hang = Math.min(1, (top - rest[k + 1] / h) / 0.145);
    pos[k + 1] +=
      (rest[k + 1] - pos[k + 1]) * 0.55 * hang * hang * (3 - 2 * hang);
    const y = pos[k + 1] / h;
    const x = pos[k] / h,
      z = pos[k + 2] / h,
      slice = rows[row(y)];
    // Spread extra depth across the front to limit sideways stretching
    // of the print at the point of greatest projection.
    const depth = slice[z > 0 ? 0 : 20];
    const width = Math.max(0.06, slice[10], slice[30]);
    const aim =
      z * (1 + hang * Math.max(0, depth / Math.max(width, Math.abs(z)) - 1));
    let scale = Infinity;
    for (let j = 0; j < directions.length; j++) {
      const [u, v] = directions[j],
        dot = u * x + v * aim;
      if (dot > 0.001) scale = Math.min(scale, (slice[j] + 0.009) / dot);
    }
    const t = Math.max(0, Math.min(1, (top - y) / 0.057));
    const expand =
      1 + Math.max(0, Math.min(3, scale) - 1) * t * t * (3 - 2 * t);
    pos[k] *= expand;
    pos[k + 2] = aim * h * expand;
  }
}

// Compute the new shading in the shared stream without overwriting
// normals for the skin or other primitives.
export function skirtNormals(pos, norm, indices, h, hip) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(indices, 1));
  g.computeVertexNormals();
  const next = g.attributes.normal;
  for (const id of new Set(indices)) {
    const i = id * 3;
    if (
      pos[i + 1] > (hip + 0.13) * h ||
      (!next.getX(id) && !next.getY(id) && !next.getZ(id))
    )
      continue;
    norm.set(next.array.subarray(i, i + 3), i);
  }
}

// In preview the skirt rotates with the pelvis and spreads as a single
// garment. The neutral GLB and its original animation weights stay intact.
export function fanSkirt(hero) {
  if (!openHem(hero.params?.outfit)) return;
  const h = hero.height;
  hero.scene.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || mesh.material.name !== "Outfit") return;
    const bones = mesh.skeleton.bones;
    const hip = bones.findIndex((b) => b.name === "Hips");
    if (hip < 0) return;
    const waist = bones[hip].position.y;
    const geo = mesh.geometry;
    const [pos, joints, weights] = ["position", "skinIndex", "skinWeight"].map(
      (key) => {
        const attr = geo.attributes[key].clone();
        geo.setAttribute(key, attr);
        return attr;
      },
    );
    const rest = pos.array.slice(),
      hem = [];
    for (const i of new Set(geo.index.array)) {
      const drop = waist - pos.getY(i);
      if (drop <= 0) continue;
      joints.setXYZW(i, hip, 0, 0, 0);
      weights.setXYZW(i, 1, 0, 0, 0);
      hem.push([i, 0.68 * drop * Math.tanh(pos.getX(i) / (0.142 * h))]);
    }
    hero.poseSkirt = (amount) => {
      for (const [i, dx] of hem) pos.setX(i, rest[i * 3] + amount * dx);
      pos.needsUpdate = true;
    };
  });
}
