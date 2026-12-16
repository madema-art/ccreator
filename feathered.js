import * as T from "three";
import { cutGuides, pixiePalette } from "./cut.js";

const { sin, cos, PI } = Math;
const V = (...coords) => new T.Vector3(...coords);
const smooth = T.MathUtils.smoothstep;
function randomSequence(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Three densities on one sheet. A lock breaks into separate hairs before
// it ends. Keep the same pattern when the user moves a slider.
let atlas;
function featherMap() {
  if (!atlas) {
    atlas = document.createElement("canvas");
    atlas.width = 768;
    atlas.height = 512;
    const ctx = atlas.getContext("2d");
    const rand = randomSequence(451);
    ctx.lineCap = "round";
    for (const [tile, count] of [320, 92, 29].entries()) {
      const left = 256 * tile;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, 0, 256, 512);
      ctx.clip();
      for (let j = 0; j < count; j++) {
        const x = left + 128 + (rand() + rand() - 1) * 112;
        const end = 512 * (0.67 + 0.33 * rand() ** 0.45);
        const drift = (rand() - 0.5) * 39;
        const tone = Math.round(166 + 89 * rand());
        ctx.strokeStyle = "rgb(" + tone + "," + tone + "," + tone + ")";
        ctx.lineWidth = (tile === 0 ? 4 : 2.3) + rand() * 2.7;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(
          x + rand() * 28 - 14,
          end * 0.35,
          x + drift * 0.42,
          end * 0.72,
          x + drift,
          end,
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const map = new T.CanvasTexture(atlas);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Build elliptical strips with a slight camber. Their width axis turns
// with the curvature of the head, including over the part and behind ears.
export function featherGeometry(head, design = {}, tint, bangs = true) {
  const { base, root, highlight } = pixiePalette(tint, design);
  const {
    volume = 0.5,
    length = 0.5,
    roots = 0.5,
    highlights = 0.5,
    texture = 0.5,
    density = 0.5,
    feathering = 0.5,
    spikes = 0.5,
  } = design;
  const xyz = [],
    uv = [],
    rgb = [],
    indices = [],
    normals = [];
  const rand = randomSequence(728);
  const pigment = randomSequence(310);
  const gray = new T.Color(design.grayColor ?? "#aaa49c"),
    silver = new T.Color(design.silverColor ?? "#f5f2ed");
  const seeds = randomSequence(789);
  let noise;
  function ribbon(guide, radius, tile, tone, glint) {
    const steps = 20;
    const path = new T.CatmullRomCurve3(guide).getPoints(steps);
    const phase = noise() * PI * 2,
      twist = (noise() - 0.5) * 1.7;
    const tangent = V(),
      axis = V(),
      perp = V(),
      normal = V(),
      q = V();
    const shade = base.clone();
    const color = base
      .clone()
      .lerp(highlight, Math.min(1, glint * highlights * 2.17));
    // Use a separate random stream so changing pigment never moves a lock.
    if (pigment() < (design.gray ?? 0)) color.copy(gray);
    if (pigment() < (design.silver ?? 0)) color.copy(silver);
    for (let i = 0; i <= steps; i++) {
      const p = path[i],
        t = i / steps;
      tangent
        .subVectors(path[Math.min(i + 1, steps)], path[Math.max(i - 1, 0)])
        .normalize();
      perp.set(p.x, p.y - 0.12, p.z).normalize();
      axis.crossVectors(perp, tangent);
      if (axis.lengthSq() < 0.0001) axis.set(1, 0, 0);
      axis
        .normalize()
        .applyAxisAngle(
          tangent,
          twist * (0.2 + t * 0.55) + 0.13 * sin(5 * t + phase),
        );
      const w =
        radius * (0.12 + 0.88 * smooth(t, 0, 0.19)) * (1 - 0.95 * t ** 2);
      shade
        .copy(root)
        .lerp(color, smooth(t, 0, 0.24 + 0.62 * roots))
        .multiplyScalar(tone * (0.94 + 0.12 * sin(8 * t + phase)));
      for (let k = -1; k <= 1; k++) {
        q.copy(p)
          .addScaledVector(axis, w * k)
          .addScaledVector(perp, -0.15 * w * k * k);
        xyz.push(
          head.x + q.x * head.w,
          head.top + (q.y - 1) * head.h,
          head.z + q.z * head.d,
        );
        normal
          .copy(perp)
          .addScaledVector(axis, k * 0.31)
          .normalize();
        normals.push(normal.x, normal.y, normal.z);
        rgb.push(shade.r, shade.g, shade.b);
        uv.push((tile + 0.5 + k * 0.48) / 3, t);
        const n = xyz.length / 3 - 1;
        if (i && k > -1) indices.push(n - 4, n - 1, n, n - 4, n, n - 3);
      }
    }
  }
  function group(path, width, under = false, light = 0) {
    noise = randomSequence(Math.floor(seeds() * 4294967296));
    const tone = under
      ? 0.38 + noise() * 0.36
      : 0.57 + noise() * 0.64 + light * 0.36;
    const accent = Math.max(light, noise() ** 4);
    const scale = 0.77 + 0.46 * density;
    ribbon(path, width * scale, under ? 0 : 1, tone, accent);
    if (under) return;
    // A handful of independent, finer outer strands give each layer a
    // broken silhouette. Offset the tips more than the attached roots.
    for (let j = 0; j < 4; j++) {
      const dx = noise() - 0.5,
        dy = noise() - 0.5,
        dz = noise() - 0.5;
      const fly = j === 3;
      const spread = width * (fly ? 0.94 + texture * 2.3 : 1.08);
      const wave = noise() * PI * 2;
      const points = path.map((p, i) => {
        const t = i / (path.length - 1);
        const s = spread * (0.15 + 0.85 * t);
        return p
          .clone()
          .multiplyScalar(1 + (0.01 + texture * 0.023) * sin(PI * t))
          .add(V(dx, 0.28 * sin(6 * t + wave) + dy, dz).multiplyScalar(s));
      });
      if (j < 1 + Math.round(density * 2) || fly)
        ribbon(
          points,
          width * scale * (fly ? 0.105 : 0.53),
          fly ? 2 : 1,
          tone + 0.12,
          Math.max(light, noise() ** 3),
        );
    }
  }
  const { body, fringe } = cutGuides(group, design, bangs);
  const reach = length - 0.5;
  // Close undercoat around the occiput. Stop above the ear rim.
  for (let j = 0; j < 104; j++) {
    const a = (2 * PI * j) / 104;
    const edge = 1.58 - 0.6 * Math.max(0, cos(a)) + 0.94 * Math.max(0, -cos(a));
    const line = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12,
        b = edge * t,
        phi = a + 0.13 * (1 - t);
      const r = 1.083 - 0.12 * t ** 7;
      line.push(V(r * sin(b) * sin(phi), r * cos(b), r * sin(b) * cos(phi)));
    }
    body(line, 0.145, true);
  }
  // Fan out from a short, off-centre part. The fuller side crosses the
  // top before turning back, with a progressively shorter fall at the ear.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 55; j++) {
      const u = (j + rand()) / 55;
      const z = 0.71 - 1.46 * u;
      const x = 0.32 - 0.62 * u + 0.17 * (rand() - 0.5);
      const start = V(x, Math.sqrt(1 - x * x - z * z), z);
      const a = 0.73 + 2.23 * u + 0.22 * rand();
      const end = V(
        sign * sin(a),
        0.17 - 0.73 * Math.max(0, -cos(a)) - 0.23 * rand() - 0.29 * reach,
        cos(a) - 0.13,
      ).normalize();
      const lift = 0.105 + 0.19 * volume + rand() * 0.075;
      const curl = rand() * 6;
      const path = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12,
          f = sin(t * PI);
        const p = start.clone().lerp(end, t);
        p.z +=
          f * (0.23 - 0.29 * u + 0.08 * sin(8 * t + curl)) -
          feathering * 0.48 * t ** 4;
        p.y += f * (0.195 + 0.11 * sin(5 * u) + 0.08 * sin(10 * t + curl));
        p.normalize();
        const r = 0.986 + 0.095 * smooth(t, 0, 0.18) + 0.09 * volume * f;
        p.x *= r + 0.029 * sin(8 * t + curl) + feathering * 0.12 * t ** 6;
        p.z *= r;
        p.y *= 1 + lift * f;
        p.y += spikes * 0.14 * f * (0.55 + sin(curl + 7 * t));
        path.push(p);
      }
      body(path, 0.091 + rand() * 0.049);
    }
    // Feathered side layers above the ears, swept outward at the ends.
    for (let j = 0; j < 32; j++) {
      const u = j / 31,
        phase = rand() * 6;
      const y = 0.85 - 0.54 * u + 0.12 * rand();
      const span = 0.98 + 0.89 * rand(),
        rise = 0.2 * rand() + 0.16 * feathering;
      const path = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10,
          phi = 0.81 + span * t;
        const h =
          y -
          (0.55 - 0.16 * u + 0.23 * reach) * t +
          rise * t ** 4 +
          0.048 * sin(7 * t + phase);
        const r =
          (0.962 +
            0.187 * sin(2.4 * t) +
            0.08 * volume +
            0.03 * sin(10 * t + phase) +
            0.12 * feathering * t ** 4) *
          Math.sqrt(1 - 0.81 * h * h);
        path.push(V(sign * sin(phi) * r, h, cos(phi) * r));
      }
      body(path, 0.077 + 0.038 * rand(), false, 0.27 + rand() * 0.54);
    }
    // Broken, fine points in front of the ears.
    for (let j = 0; j < 10; j++) {
      const u = j / 10;
      body(
        [
          V(sign * 0.65, 0.63, 0.41),
          V(sign * 0.87, 0.43, 0.53),
          V(sign * 0.96, 0.22, 0.46),
          V(sign * 1.005, 0.055, 0.38),
          V(sign * 0.99, -0.22 + 0.18 * u - 0.21 * reach, 0.31 + 0.15 * u),
        ],
        0.05 + 0.029 * rand(),
        false,
        0.62,
      );
    }
    // Taper the nape into the centre below overlapping diagonal layers.
    for (let j = 0; j < 32; j++) {
      const u = (j + rand()) / 32;
      const a = 1.96 + 1.2 * u;
      const drop = 0.36 + 0.42 * sin(u * 1.87) + 0.13 * rand() + 0.39 * reach;
      const path = [];
      for (let k = 0; k <= 9; k++) {
        const t = k / 9,
          phi = a + 0.5 * (t - 1) + 0.12 * sin(8 * t + u * 18);
        const y = 0.44 - (0.44 + drop) * t;
        const radius =
          1.016 +
          0.12 * sin(PI * t) -
          0.28 * t ** 4 +
          0.046 * sin(8 * t + u * 35);
        path.push(V(sign * sin(phi) * radius, y, cos(phi) * radius));
      }
      body(path, 0.086 + 0.029 * rand());
    }
  }
  // Thin, kicked-out layers from the temples connect fringe and sides.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 24; j++) {
      const u = j / 24,
        phase = rand() * PI * 2;
      const path = [];
      const arc = 0.88 + 1.04 * rand();
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const y =
          0.96 -
          0.39 * u -
          (0.52 + 0.13 * u + 0.26 * reach) * t +
          0.081 * sin(t * 8 + phase) +
          0.18 * feathering * t ** 6;
        const phi = 0.39 + 0.38 * (1 - u) + arc * t;
        const r =
          Math.sqrt(Math.max(0.01, 1.44 - y * y)) *
          (0.78 +
            0.22 * smooth(t, 0, 0.34) +
            0.032 * sin(8 * t + phase) +
            0.09 * feathering * t ** 4);
        path.push(V(sign * sin(phi) * r, y, cos(phi) * r));
      }
      body(path, 0.047 + rand() * 0.028, false, 0.57 + 0.36 * rand());
    }
  }
  // Overlapping shorter turns at the crown break up the long part.
  for (let j = 0; j < 35; j++) {
    const z = 0.51 - 0.99 * rand(),
      side = j % 3 === 0 ? 1 : -1;
    const x = z * 0.53 + side * 0.14 + 0.18 * (rand() - 0.5);
    const height =
      1.04 + 0.12 * volume + spikes * (0.04 + 0.2 * rand()) - 0.13 * z * z;
    const shift = 0.32 + 0.39 * rand();
    body(
      [
        V(x, 0.79, z),
        V(x + 0.05 * side, height - 0.09, z - 0.08),
        V(x + 0.26 * side, height, z - 0.21),
        V(x + shift * 0.8 * side, height - 0.12, z - 0.25),
        V(x + shift * side, height - 0.36 + 0.15 * rand(), z - 0.31),
      ],
      0.042 + 0.038 * rand(),
    );
  }
  // Sparse fringe, with an irregular edge above the brows.
  for (let j = 0; j < 19; j++) {
    const u = (2 * j) / 18 - 1,
      x = 0.74 * u + 0.063 * (rand() - 0.5);
    const h =
      0.125 - 0.16 * u * u + 0.17 * rand() + 0.045 * cos(u * 10) - 0.22 * reach;
    fringe(
      [
        V(0.19 + 0.22 * x, 0.75, 0.44),
        V(0.16 + 0.48 * x, 0.93 + 0.11 * volume, 0.64 - 0.06 * u * u),
        V(0.09 + 0.76 * x, 0.78, 0.91 - 0.2 * u * u),
        V(0.95 * x, 0.54, 1.018 - 0.29 * u * u),
        V(x - 0.039 + 0.044 * sin(14 * u), 0.36, 1.043 - 0.31 * u * u),
        V(x + 0.071 * sin(27 * u) - 0.043, h, 1.015 - 0.31 * u * u),
      ],
      0.029 + 0.025 * rand(),
      false,
      0.72 + 0.28 * rand(),
    );
  }
  const g = new T.BufferGeometry();
  for (const [k, arr, n] of [
    ["position", xyz, 3],
    ["normal", normals, 3],
    ["uv", uv, 2],
    ["color", rgb, 3],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(arr, n));
  g.setIndex(indices);
  return g;
}

export function feathered(head, data, bangs) {
  const geometry = featherGeometry(head, data.hairDesign, data.hairTint, bangs);
  const material = new T.MeshStandardMaterial({
    name: "Hair",
    map: featherMap(),
    vertexColors: true,
    alphaTest: 0.28,
    alphaToCoverage: true,
    roughness: 0.67,
    side: T.DoubleSide,
  });
  return new T.Mesh(geometry, material);
}
