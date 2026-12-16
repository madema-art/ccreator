import * as T from "three";

const { sin, cos, PI } = Math;
const V = () => new T.Vector3();

// One atlas, two weaves. The dense half covers the core of a lock. The
// open half splits into fine tapered filaments at its edges and ends.
let atlas;
export function fibers() {
  if (!atlas) {
    atlas = document.createElement("canvas");
    atlas.width = 1024;
    atlas.height = 512;
    const ctx = atlas.getContext("2d");
    const image = ctx.createImageData(1024, 512);
    let seed = 3541;
    const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
    const noise = Float32Array.from({ length: 512 }, () => random());
    for (let y = 0; y < 512; y++) {
      const t = y / 511;
      for (let x = 0; x < 1024; x++) {
        const u = (x % 512) / 512,
          fringe = x >= 512;
        const coord =
          (fringe ? u * 16 : x * 0.24) +
          sin(u * 15 + t * 4) * 1.8 +
          sin(u * 37 - t * 2) * 0.73 +
          sin(u * 87 + t * 3) * 0.26;
        const i = Math.floor(coord),
          f = coord - i;
        const grain = noise[i & 511] * (1 - f) + noise[(i + 1) & 511] * f;
        const clump = noise[(i >> 3) & 511];
        const value = 160 + grain * 56 + clump * 18 + 12 * sin(t * 12 + u * 22);
        const k = (y * 1024 + x) * 4;
        image.data[k] = value;
        image.data[k + 1] = value * 0.932;
        image.data[k + 2] = value * 0.878;
        const edge = Math.min(1, Math.min(u, 1 - u) * 5);
        const cutoff = 0.04 + 0.68 * (1 - edge) + 0.56 * t ** 4 + 0.1 * clump;
        image.data[k + 3] = fringe
          ? 255 * Math.min(1, Math.max(0, (grain - cutoff) * 4 + 0.45)) * edge
          : 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const map = new T.CanvasTexture(atlas);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 1;
  return map;
}

// Transport a local frame along each guide curve. The feathered strips
// follow that same frame, with independent offsets, lengths and curl.
export function strandMesh(head, design = {}) {
  const { highlights = 0.5, texture = 0.5, roots = 0.5 } = design;
  const xyz = [],
    uv = [],
    rgb = [],
    tri = [],
    normals = [];
  let seed = 7684;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function vertex(p, n, u, v, shade) {
    xyz.push(
      head.x + p.x * head.w,
      head.top + (p.y - 1) * head.h,
      head.z + p.z * head.d,
    );
    // Smooth the light response across neighbouring locks at the scalp.
    const weight = Math.max(0, Math.min(1, (p.y + 0.7) * 2.5)) * 1.55;
    const nx = n.x + weight * p.x,
      ny = n.y + weight * p.y,
      nz = n.z + weight * p.z;
    const size = Math.hypot(nx, ny, nz) || 1;
    normals.push(nx / size, ny / size, nz / size);
    uv.push(u, v);
    rgb.push(shade, shade, shade);
  }
  function quad(width) {
    const k = xyz.length / 3 - 1;
    tri.push(k - width - 1, k - width, k, k - width - 1, k, k - 1);
  }
  function lock(points, radius, steps = 22, sides = 8, tip = 0.025) {
    const path = new T.CatmullRomCurve3(points).getPoints(steps);
    const phase = rand() * 2 * PI;
    const tone = 0.7 + rand() * 0.26;
    const accent = rand() > 0.74 ? highlights * 0.77 : 0;
    const under = sides === 6 && steps === 14;
    const frames = [];
    let normal = new T.Vector3(0, 0, 1);
    const dir = V(),
      q = V();
    const twist = (rand() - 0.5) * 1.65;
    for (let i = 0; i <= steps; i++) {
      const tangent = path[Math.min(i + 1, steps)]
        .clone()
        .sub(path[Math.max(0, i - 1)])
        .normalize();
      normal = normal.clone().addScaledVector(tangent, -tangent.dot(normal));
      if (normal.lengthSq() < 0.001) normal.set(1, 0, 0).cross(tangent);
      normal.normalize();
      const b = V().crossVectors(tangent, normal);
      const t = i / steps;
      const r =
        radius *
        (0.42 + 0.58 * Math.min(1, t * 5)) *
        (1 - (1 - tip) * t ** 3.2);
      const shade =
        (1 - (0.26 + 0.69 * roots) * (1 - t) ** 3) *
        (tone + accent * t) *
        (under ? 0.7 : 1);
      frames.push({ normal, b, r, shade });
      for (let j = 0; j <= sides; j++) {
        const a = phase + twist * t + (2 * PI * j) / sides;
        dir.copy(normal).multiplyScalar(cos(a)).addScaledVector(b, sin(a));
        q.copy(path[i]).addScaledVector(dir, r * (0.78 + 0.04 * cos(3 * a)));
        vertex(q, dir, 0.005 + (0.49 * j) / sides, t, shade * 0.94);
        if (i && j) quad(sides + 1);
      }
    }
    const count = under ? 2 : radius < 0.04 ? 2 : 5;
    for (let j = 0; j < count; j++) {
      const angle = phase + (2 * PI * (j + rand() * 0.35)) / count;
      const stray = j === 0;
      const width = (stray ? 0.115 : 0.59) * (0.8 + rand() * 0.55);
      const light = 0.89 + rand() * 0.17 + highlights * (rand() - 0.37) * 0.52;
      const curl = rand() * 5,
        drift = (rand() - 0.5) * texture * 1.3;
      const split = texture * (stray ? 0.85 : 0.25) * (0.55 + rand());
      const offset = 0.81 + rand() * 0.17;
      const limit = Math.ceil(steps * (0.84 + rand() * 0.16));
      for (let i = 0; i <= limit; i++) {
        const t = i / limit;
        const { normal, b, r, shade } = frames[i];
        const a = angle + twist * t + drift * t * t + 0.11 * sin(t * 5 + curl);
        const spread =
          r * offset + radius * split * (0.17 * sin(PI * t) + t ** 3);
        const w =
          radius *
          width *
          (0.67 + 0.33 * Math.min(1, 6 * t)) *
          (1 - 0.94 * t ** 3);
        for (let k = -1; k <= 1; k++) {
          const x = cos(a) * (spread - 0.15 * w * k * k) - sin(a) * k * w;
          const y = sin(a) * (spread - 0.15 * w * k * k) + cos(a) * k * w;
          q.copy(path[i]).addScaledVector(normal, x).addScaledVector(b, y);
          dir
            .copy(normal)
            .multiplyScalar(cos(a + k * 0.36))
            .addScaledVector(b, sin(a + k * 0.36));
          vertex(q, dir, 0.75 + k * 0.244, t, Math.min(1.6, shade * light));
          if (i && k > -1) quad(3);
        }
      }
    }
  }
  function finish() {
    const geometry = new T.BufferGeometry();
    for (const [key, values, n] of [
      ["position", xyz, 3],
      ["normal", normals, 3],
      ["uv", uv, 2],
      ["color", rgb, 3],
    ])
      geometry.setAttribute(key, new T.Float32BufferAttribute(values, n));
    geometry.setIndex(tri);
    return geometry;
  }
  return { lock, finish };
}
