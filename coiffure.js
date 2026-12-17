import { isLayered } from "./pixie-cuts.js";
import { cutGuides, hasFringe, addBangs } from "./cut.js";
import { editMeshHair, editFacialHair } from "./mesh-hair.js";
import { fibers, strandMesh } from "./hair-fibers.js";
import * as T from "three";
import { feathered } from "./feathered.js";
import { pixie } from "./pixie.js";
import { salon, classicFive } from "./salon.js";
const { sin, cos, PI } = Math,
  turn = PI * 2;
const V = (...args) => new T.Vector3(...args);

// Sample the skull above the ears. The body's bounding box also includes
// shoes, the jaw, and sometimes a character's raised accessories.
export function scalp(scene) {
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

// Classic cuts have pigment baked into their diffuse texture. A pale
// multiplier alone cannot take dark strands to gray. Lighten the source
// once on a fresh character, keeping strand contrast and alpha intact.
function silverCut(hero, strength) {
  hero.scene.traverse(({ material }) => {
    if (material?.name !== "Hair" || !material.map?.image || hero.grayCut)
      return;
    const src = material.map.image;
    const tile = document.createElement("canvas");
    tile.width = src.width;
    tile.height = src.height;
    const ctx = tile.getContext("2d");
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, tile.width, tile.height),
      p = img.data;
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const luma = 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2];
      const silver = 85 + 0.65 * luma;
      for (let j = i; j < i + 3; j++) p[j] += strength * (silver - p[j]);
    }
    ctx.putImageData(img, 0, 0);
    const map = new T.CanvasTexture(tile);
    map.flipY = material.map.flipY;
    map.colorSpace = material.map.colorSpace;
    map.wrapS = material.map.wrapS;
    map.wrapT = material.map.wrapT;
    map.anisotropy = material.map.anisotropy;
    material.map.dispose();
    material.map = map;
    hero.grayCut = tile;
  });
}
export function coiffure(hero, data) {
  const styled = Object.hasOwn(salon, data.hair);
  const head = scalp(hero.scene);
  if (!head) return;
  if (!hero.styleKey) editFacialHair(hero, data);
  const style = data.hair === classicFive ? "Pixie" : data.hair.slice(5);
  const { length = 0.5, volume = 0.5, spikes = 0.5 } = data.hairDesign ?? {};
  const lift = 0.04 + 0.24 * volume,
    reach = 0.64 + 0.72 * length;
  const d = data.hairDesign ?? {};
  const enabled = (d.bangs ?? Number(hasFringe(data.hair))) >= 0.5;
  if (isLayered(data.hair)) {
    hero.salon = feathered(head, data, enabled);
    hero.salon.name = salon[data.hair];
    hero.scene.add(hero.salon);
    return;
  }
  if (!styled) {
    if (data.aging > 0.5) silverCut(hero, 2 * data.aging - 1);
    editMeshHair(hero, head, data);
    if (!enabled || hasFringe(data.hair) || data.hair === "none") return;
  }
  const { lock: emit, finish } = strandMesh(head, d);
  const { body: lock, fringe } = cutGuides(emit, d, enabled);
  if (styled) {
    let seed = 191;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    // A close, interleaved underlayer follows the natural temple and nape.
    const short = ["Crop", "Roll", "Quiff"].includes(style);
    const gathered = [
      "Knot",
      "Pony",
      "Puffs",
      "Braid",
      "Chignon",
      "Tails",
      "Plait",
      "Puff",
    ].includes(style);
    const coiled = ["Cloud", "Puffs", "Puff", "Coils"].includes(style);
    for (let i = 0; i < 72; i++) {
      const a = (i * turn) / 72,
        front = Math.max(0, cos(a)),
        back = Math.max(0, -cos(a));
      const edge =
        1.61 -
        0.65 * front +
        0.62 * back +
        0.05 * sin(5 * a) +
        0.055 * sin(37 * a);
      const guide = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8,
          theta = edge * t;
        const phi = a + 0.36 * (1 - t);
        const inward = (style === "Braid" ? 1.084 : 1.055) - 0.121 * t ** 11;
        guide.push(
          V(
            inward * sin(phi) * sin(theta),
            inward * cos(theta),
            inward * cos(phi) * sin(theta),
          ),
        );
      }
      lock(guide, 0.09, 14, 6, 0.1);
    }
    if (style === "Pixie" || style === "Spike")
      pixie({ lock, fringe, rand, lift, reach, spikes }, style === "Spike");
    else if (!short && !gathered && !coiled) {
      const bob = style === "Bob",
        curly = ["Spiral", "Ringlets"].includes(style),
        waves = ["Waves", "Shag", "Ripple", "Mermaid"].includes(style);
      const shag = style === "Shag",
        crimp = style === "Crimp",
        mermaid = style === "Mermaid";
      const fall =
        {
          Bob: 1.19,
          Lob: 1.86,
          Long: 3.2,
          Spiral: 2.28,
          Waves: 2.78,
          Curtain: 1.87,
          Shag: 2.46,
          Ripple: 1.24,
          Ringlets: 1.58,
          Mermaid: 3.5,
          Crimp: 2.95,
        }[style] * reach;
      for (const s of [-1, 1])
        for (let j = 0; j < 38; j++) {
          const u = j / 37,
            angle = 0.92 + u * 2.27;
          const x = s * sin(angle),
            z = cos(angle);
          const height = 1 + lift * 0.7 + rand() * 0.052,
            deep =
              fall *
              (shag
                ? 0.24 + 0.54 * u + 0.34 * rand()
                : 0.78 + 0.23 * u + 0.13 * rand());
          const sweep =
            style === "Ripple"
              ? 0.32
              : style === "Waves" || style === "Long"
                ? -0.31
                : 0;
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
            const bend = crimp
              ? t * turn * 9 + u * 1.6
              : mermaid
                ? t * turn * 2.8 + u * 2 + phase * 0.1
                : curly
                  ? phase + t * turn * 4
                  : t * 8.4 + u * 6 + phase * 0.18;
            const wave =
              amp *
              (crimp
                ? 0.068
                : mermaid
                  ? 0.175
                  : curly
                    ? 0.137
                    : waves
                      ? 0.13
                      : 0.039);
            const flare =
              1.08 +
              lift +
              0.18 * t -
              (bob ? 0.28 * t * t : 0) +
              (shag ? 0.23 * t * t : 0);
            guide.push(
              V(
                x * flare + s * wave * sin(bend),
                -deep * t,
                z * flare +
                  wave * cos(bend) +
                  t * t * (z > 0.12 ? 0.47 : -0.38),
              ),
            );
          }
          lock(
            guide,
            curly ? 0.092 : 0.119,
            crimp ? 66 : curly || mermaid ? 50 : 32,
          );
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
      if (style === "Curtain" || shag || style === "Ringlets") {
        for (const side of [-1, 1])
          for (let j = 0; j < 16; j++) {
            const t = j / 15;
            const drop = (shag ? 0.17 : 0.35) + t * (shag ? 0.7 : 1.06) * reach;
            const path = [
              V(0, 0.91, 0.23),
              V(side * 0.26, 1 + lift, 0.61),
              V(side * (0.33 + 0.34 * t), 0.75, 0.93 - 0.24 * t),
            ];
            for (let k = 1; k <= 14; k++) {
              const a = k / 14,
                curl = style === "Ringlets" ? a * 0.12 : 0;
              path.push(
                V(
                  side *
                    (0.33 +
                      0.34 * t +
                      a * (0.62 * t + 0.28) +
                      curl * sin(a * 15)),
                  0.75 - a * (0.55 + drop),
                  0.93 -
                    0.24 * t +
                    0.18 * sin(a * PI) -
                    0.37 * t * a +
                    curl * cos(a * 15),
                ),
              );
            }
            fringe(path, 0.078, 26);
          }
      }
      if (bob)
        for (let i = 0; i < 22; i++) {
          const x = (i / 21 - 0.5) * 1.59;
          fringe(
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
        const y =
          0.1 +
          0.37 * Math.max(0, z) -
          0.64 * Math.max(0, -z) +
          0.045 * sin(17 * a);
        const side = x < 0 ? -1 : 1;
        let end = V(0, 0.83, -0.72);
        if (style === "Chignon") end = V(0, -0.46, -0.96);
        if (style === "Tails") end = V(side * 0.89, 0.53, -0.55);
        if (style === "Plait") end = V(0, 0.2, -1.02);
        if (style === "Puff") end = V(0, 1, -0.22);
        if (style === "Knot") end = V(0, 1, -0.32);
        if (style === "Puffs") end = V(side * 0.79, 0.86, -0.41);
        if (style === "Braid") end = V(side * 0.86, -0.31, -0.56);
        const root = V(x, y, z).normalize().multiplyScalar(0.88);
        const path = [
          root,
          V(x, y + 0.16 + 0.072 * cos(11 * a), z)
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
          const path =
            style === "Quiff"
              ? [
                  V(x * 0.71, 0.49, 0.66),
                  V(x * 0.75, 0.82, 0.84 - 0.3 * x * x),
                  V(
                    x * 0.8 - 0.14,
                    1.23 + lift - 0.31 * x * x,
                    0.83 - 0.28 * x * x,
                  ),
                  V(x * 0.66 - 0.4, 1.31 + lift - 0.26 * x * x, 0.35),
                  V(
                    x * 0.55 - 0.6,
                    1 + lift + rand() * 0.16,
                    0.14 - 0.68 * reach * rand(),
                  ),
                ]
              : roll
                ? [
                    V(x * 0.75, 0.48, 0.66),
                    V(x * 0.77, 0.82 - 0.18 * x * x, 0.89 - 0.27 * x * x),
                    V(
                      x * 0.71 + 0.14,
                      1.11 + lift * reach - 0.21 * x * x,
                      0.49,
                    ),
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
          (style === "Crop" ? fringe : lock)(path, 0.126, 22);
        }
      if (style === "Chignon") {
        for (let j = 0; j < 32; j++) {
          const a = (turn * j) / 32,
            path = [];
          for (let k = 0; k <= 24; k++) {
            const t = k / 24,
              angle = turn * t + 0.47 * a,
              r = (0.34 + 0.1 * cos(a + turn * t)) * reach;
            path.push(
              V(
                r * 1.25 * cos(angle),
                -0.46 + r * sin(angle),
                -1.05 - lift - 0.18 * sin(a + turn * t),
              ),
            );
          }
          lock(path, 0.117, 32);
        }
      }
      if (style === "Tails") {
        for (const s of [-1, 1])
          for (let i = 0; i < 22; i++) {
            const a = (turn * i) / 22;
            lock(
              [
                V(s * 0.9, 0.55, -0.55),
                V(s * 1.27, 0.8 + lift + 0.19 * cos(a), -0.64 + 0.12 * sin(a)),
                V(s * (1.48 + 0.22 * cos(a)), 0.16, -0.51 + 0.27 * sin(a)),
                V(
                  s * (1.37 + 0.24 * cos(a)),
                  -0.91 * reach,
                  -0.38 + 0.27 * sin(a),
                ),
                V(
                  s * (1.29 + 0.24 * cos(a)),
                  -(1.91 + 0.33 * rand()) * reach,
                  0.47 + 0.27 * sin(a),
                ),
              ],
              0.105,
              28,
            );
          }
      }
      if (style === "Plait") {
        for (let j = 0; j < 3; j++) {
          const path = [];
          for (let k = 0; k <= 75; k++) {
            const t = k / 75,
              a = t * turn * 5 + (turn * j) / 3;
            path.push(
              V(
                (0.2 - 0.08 * t) * sin(a) + 0.42 * t * t,
                0.17 - t * reach * 3.57,
                -1.06 - 0.25 * sin(t * PI) + 0.14 * cos(2 * a) - 0.41 * t,
              ),
            );
          }
          lock(path, 0.158, 85, 10, 0.28);
        }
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
    if (coiled) {
      const twin = style === "Puffs",
        single = style === "Puff",
        close = style === "Coils";
      for (let j = 0; j < (twin ? 160 : 210); j++) {
        const a = turn * j * 0.618,
          b = Math.acos(1 - 2 * rand());
        const normal = V(sin(b) * cos(a), cos(b), sin(b) * sin(a));
        if (
          !twin &&
          !single &&
          normal.y <
            0.52 * Math.max(0, normal.z) - 0.49 * Math.max(0, -normal.z)
        )
          continue;
        const r = close
          ? 1.06 + lift * 0.54 + 0.08 * rand()
          : (single ? 0.53 : twin ? 0.39 : 1.02) + lift + 0.12 * rand();
        const center = single
          ? V(0, 1.21, -0.28)
          : twin
            ? V(j % 2 ? 1 : -1, 0.95, -0.32)
            : V(0, 0.09, 0);
        const path = [];
        for (let i = 0; i <= 18; i++) {
          const t = i / 18;
          path.push(
            center
              .clone()
              .addScaledVector(normal, r * (0.39 + 0.64 * t))
              .add(
                V(
                  0.09 * sin(t * 17 + a),
                  0.1 * cos(t * 17 + a),
                  0.09 * sin(t * 14),
                ).multiplyScalar(close ? 0.53 : 1),
              ),
          );
        }
        lock(path, (close ? 0.123 : 0.16) * (0.72 + 0.28 * reach), 24, 6);
      }
    }
  }
  if (enabled && (!styled || !hasFringe(data.hair))) addBangs(fringe, volume);
  const geo = finish();
  const color =
    data.hairTint && data.hairTint !== "#ffffff" ? data.hairTint : "#9a6038";
  const material = new T.MeshStandardMaterial({
    name: "Hair",
    color: new T.Color(color).offsetHSL(0, -0.1, 0),
    vertexColors: true,
    map: fibers(),
    roughness: 0.62,
    alphaTest: 0.38,
    side: T.FrontSide,
  });
  hero.salon = new T.Mesh(geo, material);
  hero.salon.name = salon[data.hair] ?? "Bangs";
  hero.scene.add(hero.salon);
}
