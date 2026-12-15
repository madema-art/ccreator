// The overhang can touch the thigh well below the anatomical crease.
// Find opposing patches on the current pose in a small grid, so moving
// the leg away also moves it out of contact shadow.
export function shadeContact(points, radius, strength) {
  const cells = new Map();
  const cell = ({ x, y, z }) =>
    Math.floor(x / radius) +
    128 * Math.floor(y / radius) +
    16384 * Math.floor(z / radius);
  for (const q of points) {
    q.shade = 0;
    if (q.patch <= 0) continue;
    const key = cell(q.p);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(q);
  }
  const scale = 1 / (radius * radius);
  for (const q of points) {
    if (q.patch >= 0) continue;
    const key = cell(q.p);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const candidates = cells.get(key + i + 128 * j + 16384 * k);
          if (!candidates) continue;
          for (const v of candidates) {
            const near = 1 - v.p.distanceToSquared(q.p) * scale;
            if (near <= 0) continue;
            const darkness = near * near * (-q.patch * v.patch) * strength;
            q.shade = Math.max(q.shade, darkness);
            v.shade = Math.max(v.shade, darkness * 0.62);
          }
        }
  }
}
