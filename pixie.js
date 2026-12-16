import { Vector3 } from "three";
const V = (...a) => new Vector3(...a);
const { sin, cos, PI } = Math;

// Side part above the left temple. Guide the long side over the crown,
// then break it into shorter, swept ends at the ear and nape.
export function pixie(
  { lock, fringe = lock, rand, lift, reach, spikes },
  spiky,
) {
  for (const side of [1, -1]) {
    for (let i = 0; i < 34; i++) {
      const u = (i + rand() * 0.35) / 34;
      const a = 0.89 + u * 2.25;
      const x = side * sin(a),
        z = cos(a);
      const cut = 0.19 - 0.59 * Math.max(0, -z) + 0.08 * rand();
      const n = V(x, cut, z).normalize();
      const path = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const p = n.clone();
        p.y += 0.68 * (1 - t) - 0.22 * t;
        p.z += 0.41 * (1 - t) - 0.21 * t;
        p.x += side * (0.21 - 0.3 * t);
        path.push(
          p
            .normalize()
            .multiplyScalar(0.91 + 0.16 * sin(t * PI * 0.89) + 0.04 * t),
        );
      }
      lock(path, 0.078 + rand() * 0.023, 15, 6);
    }
    for (let i = 0; i < 40; i++) {
      const u = i / 39;
      const part = 0.76 - 1.59 * u;
      const root = V(-0.36, Math.sqrt(1 - part ** 2 - 0.36 ** 2), part);
      const a = 0.9 + u * 2.35;
      const x = side * sin(a),
        z = cos(a);
      const height = 1.04 + lift * (side > 0 ? 0.77 : 0.36) + rand() * 0.035;
      const drop =
        0.035 - 0.54 * Math.max(0, -z) + 0.15 * rand() - 0.19 * (reach - 1);
      const end = V(x, drop, z - 0.44).normalize();
      const path = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const q = root.clone().lerp(end, t);
        q.y += sin(PI * t) * (side === 1 ? 0.4 : 0.16);
        q.z += sin(PI * t) * (0.37 - 0.22 * u);
        q.normalize();
        const out = 0.96 + 0.115 * Math.min(1, t * 5) + 0.04 * sin(PI * t);
        q.x *= out;
        q.y *= height;
        q.z *= out;
        path.push(q);
      }
      const flick = spiky ? 0.015 + rand() * 0.12 : 0.01 + rand() * 0.045;
      path.push(
        end
          .clone()
          .multiplyScalar(1.04 + flick * (1 - u))
          .add(V(0, -0.12 * reach, -0.13 * reach * (1 - u))),
      );
      lock(path, 0.084 + rand() * 0.038, 23, 8);
    }
  }
  // Separate, asymmetric fringe. A few longer pieces frame the temple.
  for (let i = 0; i < 23; i++) {
    const t = i / 22,
      side = t < 0.16 ? -1 : 1;
    const x = side > 0 ? 0.37 + 0.65 * t : -0.68 - 0.12 * rand();
    const endY = 0.27 - 0.34 * reach + 0.22 * rand() - 0.115 * cos(11 * t);
    const h = lift * 0.65 + (spiky ? 0.16 : 0);
    fringe(
      [
        V(-0.39, 0.72, 0.46 - 0.4 * t),
        V(-0.34, 0.9 + h - 0.16 * (1 - t), 0.72 - 0.23 * t),
        V(0.06 * side - 0.23 * (1 - t), 0.86 + h, 0.88 - 0.34 * t),
        V(x * 0.61, 0.71 + h * 0.5, 0.98 - 0.29 * t),
        V(x * 0.9, 0.43 + 0.04 * rand(), 1.04 - 0.39 * t),
        V(x + 0.13 * (1 - t), endY, 1.1 - 0.58 * t),
      ],
      0.055 + rand() * 0.044,
      21,
    );
  }
  // Fine strands cross the part and soften the transition to the fringe.
  for (let i = 0; i < 19; i++) {
    const u = i / 18;
    fringe(
      [
        V(-0.43, 0.67, 0.46),
        V(-0.27, 0.77 + lift * 0.5, 0.77),
        V(0.18, 0.66 + 0.24 * u, 0.94 - 0.15 * u),
        V(0.64 + 0.21 * u, 0.39 + 0.35 * u, 0.86 - 0.26 * u),
        V(0.88 + 0.21 * u, 0.04 + 0.4 * u, 0.61 - 0.58 * u),
      ],
      0.012 + 0.028 * rand(),
      19,
      5,
    );
  }
  if (!spiky) return;
  // The tips progressively fan out and back from the front of the part.
  for (let i = 0; i < 66; i++) {
    const x = 1.29 * (rand() - 0.5),
      z = 0.54 - 1.25 * ((i + rand()) / 66);
    const n = V(x, 0.9 - 0.55 * (x * x + z * z), z).normalize();
    const fan = V(
      0.38 + 0.64 * x + 0.34 * (rand() - 0.5),
      0.24 + 0.61 * rand() + spikes * 0.34,
      -0.8 + z * 0.36 + 0.16 * rand(),
    ).normalize();
    const len =
      (0.19 + 0.35 * rand()) *
      (0.96 - 0.36 * Math.abs(x)) *
      reach *
      (0.48 + 1.04 * spikes);
    const p = n.clone().multiplyScalar(1.015 + lift * 0.57);
    lock(
      [
        n
          .clone()
          .multiplyScalar(0.88)
          .add(V(-0.16, 0, 0.13)),
        p.clone().add(V(-0.075, 0.01, 0.1)),
        p
          .clone()
          .addScaledVector(fan, len * 0.48)
          .add(V(0, 0.056, 0)),
        p
          .clone()
          .addScaledVector(fan, len)
          .add(V(0.03, 0.015, -0.055)),
      ],
      0.052 + rand() * 0.063,
      16,
      7,
    );
  }
}
