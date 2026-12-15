import * as T from "three";
import { salon } from "./salon.js";
const { sin, cos, PI } = Math,
  turn = PI * 2;
const V = (...args) => new T.Vector3(...args);

// Sample the skull above the ears. The body's bounding box also includes
// shoes, the jaw, and sometimes a character's raised accessories.
function scalp(scene) {
  let skin;
  scene.traverse((o) => {
    if (o.material?.name === "Skin") skin = o.geometry;
  });
  if (!skin) return;
  const p = skin.attributes.position,
    idx = skin.index;
  const each = (fn) => {
    for (let j = 0; j < (idx || p).count; j++) fn(idx ? idx.getX(j) : j);
  };
  let top = -Infinity;
  each((i) => (top = Math.max(top, p.getY(i))));
  const box = new T.Box3();
  each((i) => {
    const d = top - p.getY(i);
    if (d > 0.046 && d < 0.094)
      box.expandByPoint(V().fromBufferAttribute(p, i));
  });
  if (box.isEmpty()) return;
  const size = box.getSize(V()),
    center = box.getCenter(V());
  return {
    top,
    z: center.z,
    x: center.x,
    w: size.x * 0.5,
    h: size.z * 0.529,
    d: size.z * 0.5,
  };
}

function fibers() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d"),
    img = ctx.createImageData(256, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 256; x++) {
      const a = (turn * x) / 256 + 0.016 * sin(y / 20 + x * 0.08);
      const v =
        205 +
        21 * sin(11 * a) +
        15 * sin(27 * a) +
        23 * sin(51 * a) +
        17 * sin(87 * a) +
        8 * sin(4 * a + y * 0.06);
      const i = 4 * (y * 256 + x);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Every lock is a tapered sweep. Transport its frame along the curve so
// highlights and fine strands follow the curl without twisting at bends.
export function coiffure(hero, data) {
  if (!Object.hasOwn(salon, data.hair)) return;
  const head = scalp(hero.scene);
  if (!head) return;
  const style = data.hair.slice(5);
  const {
    length = 0.5,
    volume = 0.5,
    highlights = 0.5,
  } = data.hairDesign ?? {};
  const lift = 0.04 + 0.24 * volume,
    reach = 0.64 + 0.72 * length;
  const xyz = [],
    uv = [],
    rgb = [],
    tri = [];
  let seed = 191;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function lock(points, radius, steps = 22, sides = 8, tip = 0.025) {
    const path = new T.CatmullRomCurve3(points).getPoints(steps);
    const shade = 0.69 + rand() * 0.28,
      light = rand() > 0.77 ? highlights * 0.85 : 0;
    const phase = rand() * turn;
    let n = V(0, 0, 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const tangent = path[Math.min(steps, i + 1)]
        .clone()
        .sub(path[Math.max(0, i - 1)])
        .normalize();
      n.addScaledVector(tangent, -tangent.dot(n));
      if (n.lengthSq() < 0.001) n = V(1, 0, 0).cross(tangent);
      n.normalize();
      const b = V().crossVectors(tangent, n);
      const r =
        radius * (0.47 + 0.53 * Math.min(1, t * 6)) * (1 - (1 - tip) * t ** 4);
      const tone = (0.57 + 0.43 * Math.min(1, t * 3)) * shade + light * t;
      for (let j = 0; j <= sides; j++) {
        const a = (turn * j) / sides + phase;
        const q = path[i]
          .clone()
          .addScaledVector(n, r * cos(a))
          .addScaledVector(b, r * sin(a));
        const k = xyz.length / 3;
        xyz.push(
          head.x + q.x * head.w,
          head.top + (q.y - 1) * head.h,
          head.z + q.z * head.d,
        );
        uv.push(j / sides, t);
        const v = Math.min(1, tone * (0.94 + 0.06 * cos(3 * a)));
        rgb.push(v, v, v);
        if (i && j)
          tri.push(k - sides - 2, k - sides - 1, k, k - sides - 2, k, k - 1);
      }
    }
  }
  // A close, interleaved underlayer follows the natural temple and nape.
  const short = ["Crop", "Roll"].includes(style);
  const gathered = ["Knot", "Pony", "Puffs", "Braid"].includes(style);
  for (let i = 0; i < 72; i++) {
    const a = (i * turn) / 72,
      front = Math.max(0, cos(a)),
      back = Math.max(0, -cos(a));
    const edge = 1.6 - 0.66 * front + 0.59 * back + 0.07 * sin(5 * a);
    const guide = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8,
        theta = edge * t;
      const phi = a + 0.36 * (1 - t);
      const inward = 1.018 - 0.142 * t ** 11;
      guide.push(
        V(
          inward * sin(phi) * sin(theta),
          inward * cos(theta),
          inward * cos(phi) * sin(theta),
        ),
      );
    }
    lock(guide, 0.084, 14, 6, 0.22);
  }
  if (!short && !gathered && style !== "Cloud") {
    const bob = style === "Bob",
      curly = style === "Spiral",
      waves = style === "Waves";
    const fall =
      { Bob: 1.19, Lob: 1.86, Long: 3.2, Spiral: 2.28, Waves: 2.78 }[style] *
      reach;
    for (const s of [-1, 1])
      for (let j = 0; j < 38; j++) {
        const u = j / 37,
          angle = 0.92 + u * 2.27;
        const x = s * sin(angle),
          z = cos(angle);
        const height = 1 + lift * 0.7 + rand() * 0.052,
          deep = fall * (0.78 + 0.23 * u + 0.13 * rand());
        const sweep = waves || style === "Long" ? -0.31 : 0;
        const guide = [];
        const part = 0.81 - u * 1.65;
        const start = V(
          sweep,
          Math.sqrt(1 - part * part - sweep * sweep),
          part,
        );
        const end = V(x, 0, z);
        for (let k = 0; k <= 7; k++) {
          const t = k / 7,
            curve = Math.sin((t * PI) / 2);
          const q = start
            .clone()
            .multiplyScalar(cos((t * PI) / 2))
            .addScaledVector(end, curve)
            .normalize();
          q.y *= height;
          q.x *= 1.05 + lift;
          q.z *= 1.105;
          q.multiplyScalar(0.895 + 0.105 * Math.min(1, t * 4));
          guide.push(q);
        }
        const phase = rand() * turn;
        for (let i = 1; i <= 28; i++) {
          const t = i / 28,
            amp = Math.min(1, t * 6);
          const bend = curly
            ? phase + t * turn * 4
            : t * 8.4 + u * 6 + phase * 0.18;
          const wave = amp * (curly ? 0.137 : waves ? 0.13 : 0.039);
          const flare = 1.08 + lift + 0.18 * t - (bob ? 0.28 * t * t : 0);
          guide.push(
            V(
              x * flare + s * wave * sin(bend),
              -deep * t,
              z * flare + wave * cos(bend) + t * t * (z > 0.12 ? 0.47 : -0.38),
            ),
          );
        }
        lock(guide, curly ? 0.092 : 0.119, curly ? 50 : 32);
        if (j % 2 === 0)
          lock(
            guide.map((p, i) =>
              p.clone().add(V(s * 0.102, 0.062, 0.028 * sin(i * 0.55))),
            ),
            0.019,
            34,
            5,
          );
      }
    if (bob)
      for (let i = 0; i < 22; i++) {
        const x = (i / 21 - 0.5) * 1.59;
        lock(
          [
            V(0, 1, 0),
            V(x * 0.65, 1.02 - 0.13 * x * x, 0.38),
            V(x, 0.71 - 0.14 * x * x, 0.89 - 0.33 * x * x),
            V(x + 0.055, 0.23 + rand() * 0.08, 1.086 - 0.41 * x * x),
          ],
          0.109,
          16,
        );
      }
  }
  if (short || gathered) {
    for (let j = 0; j < 48; j++) {
      const a = (j * turn) / 48,
        x = sin(a),
        z = cos(a);
      const y = 0.1 + 0.37 * Math.max(0, z) - 0.64 * Math.max(0, -z);
      const side = x < 0 ? -1 : 1;
      let end = V(0, 0.83, -0.72);
      if (style === "Knot") end = V(0, 1, -0.32);
      if (style === "Puffs") end = V(side * 0.79, 0.86, -0.41);
      if (style === "Braid") end = V(side * 0.86, -0.31, -0.56);
      const root = V(x, y, z).normalize().multiplyScalar(0.88);
      const path = [
        root,
        V(x, y + 0.16, z)
          .normalize()
          .multiplyScalar(1.028 + rand() * 0.018),
      ];
      if (short) {
        const front = Math.max(0, z);
        path.push(
          V(x * 0.94, 0.66 + lift * front, z * 0.9),
          V(x * 0.66 + 0.32 * front, 1.02 + lift * front, z * 0.53),
          V(x * 0.51 + 0.61 * front, 0.73 + lift, z * 0.06 - 0.34),
        );
        if (style === "Crop")
          path.splice(
            2,
            3,
            V(x, 0.63, z * 0.83),
            V(x * 0.5 - 0.28, 1.1, z * 0.42),
            V(-0.48 + x * 0.39, 0.84, z * 0.51),
          );
      } else {
        const p = path[1];
        for (let i = 1; i < 6; i++) {
          const q = p.clone().lerp(end, i / 6);
          q.y += sin((i * PI) / 6) * 0.34;
          q.normalize().multiplyScalar(1.05 + lift * 0.3);
          path.push(q);
        }
        path.push(end);
      }
      lock(path, 0.108, 19, 8, 0.24);
    }
    if (short)
      for (let i = 0; i < 26; i++) {
        const x = i / 13 - 1;
        const roll = style === "Roll";
        const path = roll
          ? [
              V(x * 0.75, 0.48, 0.66),
              V(x * 0.77, 0.82 - 0.18 * x * x, 0.89 - 0.27 * x * x),
              V(x * 0.71 + 0.14, 1.11 + lift * reach - 0.21 * x * x, 0.49),
              V(x * 0.65 + 0.26, 1.02 - 0.19 * x * x, -0.35),
              V(x * 0.56 + 0.33, 0.47, -0.77),
            ]
          : [
              V(x * 0.61, 1, -0.4),
              V(x * 0.73, 1.02 + lift - 0.19 * x * x, 0.28),
              V(x * 0.67 - 0.23, 0.71, 0.8 - 0.18 * x * x),
              V(
                x * 0.61 - 0.44,
                0.37 + rand() * 0.15 - 0.15 * reach,
                0.91 + 0.19 * x - 0.22 * x * x,
              ),
            ];
        lock(path, 0.126, 22);
      }
    if (style === "Pony")
      for (let i = 0; i < 32; i++) {
        const a = (i * turn) / 32;
        lock(
          [
            V(0, 0.82, -0.62),
            V(0.22 * sin(a), 1.18 + lift, -1.19),
            V(0.38 * sin(a), 0.71, -1.6 + 0.23 * cos(a)),
            V(0.37 * sin(a), -0.4, -1.49 + 0.22 * cos(a)),
            V(
              0.29 * sin(a) + 0.37,
              -(1.86 + rand() * 0.59) * reach,
              -1.72 + 0.28 * cos(a),
            ),
          ],
          0.115,
          28,
        );
      }
    if (style === "Knot")
      for (let i = 0; i < 21; i++) {
        const path = [];
        for (let j = 0; j <= 22; j++) {
          const a = (turn * j) / 22,
            phi = (i * turn) / 21 + a * 0.47;
          const r = (0.32 + 0.15 * sin(a)) * reach;
          path.push(
            V(r * cos(phi), 1.12 + 0.29 * cos(a) + lift, r * sin(phi) - 0.35),
          );
        }
        lock(path, 0.119, 26);
      }
    if (style === "Braid")
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const path = [];
          for (let i = 0; i <= 65; i++) {
            const t = i / 65,
              a = (j * turn) / 3 + turn * 4 * t;
            path.push(
              V(
                s * (0.86 + 0.42 * sin(PI * t) + 0.15 * sin(a)),
                -0.22 - 2.54 * t * reach,
                -0.56 + 1.71 * Math.sin(1.64 * t) + 0.106 * sin(2 * a),
              ),
            );
          }
          lock(path, 0.154, 72, 10);
        }
  }
  if (style === "Cloud" || style === "Puffs") {
    const twin = style === "Puffs";
    for (let j = 0; j < (twin ? 160 : 210); j++) {
      const a = turn * j * 0.618,
        b = Math.acos(1 - 2 * rand());
      const normal = V(sin(b) * cos(a), cos(b), sin(b) * sin(a));
      if (!twin && normal.y < -0.04 && normal.z > -0.3) continue;
      const r = (twin ? 0.39 : 1.02) + lift + 0.12 * rand();
      const center = twin ? V(j % 2 ? 1 : -1, 0.95, -0.32) : V(0, 0.09, 0);
      const path = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        path.push(
          center
            .clone()
            .addScaledVector(normal, r * (0.39 + 0.64 * t))
            .add(V(0.09 * sin(t * 17), 0.1 * cos(t * 17), 0.09 * sin(t * 14))),
        );
      }
      lock(path, 0.16 * reach, 24, 6);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, values, n] of [
    ["position", xyz, 3],
    ["color", rgb, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(values, n));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  const color =
    data.hairTint && data.hairTint !== "#ffffff" ? data.hairTint : "#9a6038";
  const material = new T.MeshStandardMaterial({
    name: "Hair",
    color,
    vertexColors: true,
    map: fibers(),
    roughness: 0.59,
    side: T.DoubleSide,
  });
  hero.salon = new T.Mesh(geo, material);
  hero.salon.name = salon[data.hair];
  hero.scene.add(hero.salon);
}
