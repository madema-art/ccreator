import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { headMesh } from "./portrait.js";
import { completeLook, cosmetics } from "./surface.js";
import { heelStyle } from "./intimates.js";
import { plum } from "./sunday.js";
import { blendWeights } from "./contour.js";

const V = (...a) => new T.Vector3(...a);
const axis = (a, b) => b.clone().sub(a).normalize();
function pin(g, joint) {
  const n = g.attributes.position.count;
  const indices = new Uint16Array(n * 4),
    weights = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    indices[i * 4] = joint;
    weights[i * 4] = 1;
  }
  g.setAttribute("skinIndex", new T.BufferAttribute(indices, 4));
  g.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
  return g;
}
export function polish(hero, settings) {
  if (!hero.polish) return;
  const look = completeLook(settings.surface?.paint);
  hero.polish.color.set(
    look.Lipstick ? (look.LipstickColor ?? cosmetics.Lips.Lipstick) : "#edc0b7",
  );
}

// Work in the fitted bind pose. Keep rigid pieces on the same joints for
// both the real-time rig and GLB, including each individual fingertip.
export function finishingTouches(hero, settings) {
  const a = settings.adornments ?? {};
  const boot = settings.shoeStyle?.heels?.boot && heelStyle(settings);
  if (!a.manicure && !a.wedding && !a.purse && !boot) return;
  const skin = headMesh(hero),
    rig = skin.skeleton,
    H = hero.height;
  const joint = (name) => rig.bones.findIndex((b) => b.name === name);
  const point = (name) =>
    V().setFromMatrixPosition(rig.boneInverses[joint(name)].clone().invert());
  hero.extras = [];
  function add(g, name, color, roughness, metalness = 0) {
    const m = new T.MeshStandardMaterial({ name, color, roughness, metalness });
    const mesh = new T.SkinnedMesh(g, m);
    mesh.bind(rig, skin.bindMatrix);
    mesh.frustumCulled = false;
    skin.parent.add(mesh);
    hero.extras.push(mesh);
    return m;
  }
  if (a.manicure) {
    const nails = [];
    // The bind skeleton extends beyond some fingertips. Locate the nail bed on
    // each distal phalanx using only vertices actually weighted to that digit.
    const { position, normal, skinIndex, skinWeight } =
      skin.geometry.attributes;
    const pads = new Map();
    rig.bones.forEach((b, i) => {
      if (/Hand(Thumb|Index|Middle|Ring|Pinky)3$/.test(b.name)) pads.set(i, []);
    });
    for (const i of new Set(skin.geometry.index.array)) {
      for (let k = 0; k < 4; k++) {
        if (skinWeight.getComponent(i, k) > 0.24)
          pads.get(skinIndex.getComponent(i, k))?.push(i);
      }
    }
    for (const side of ["LeftHand", "RightHand"]) {
      const across = axis(point(side + "Pinky1"), point(side + "Index1"));
      for (const digit of ["Thumb", "Index", "Middle", "Ring", "Pinky"]) {
        const id = side + digit + "3",
          root = point(id),
          tip = point(side + digit + "4");
        const direction = axis(root, tip);
        const back = V().crossVectors(across, direction).normalize();
        if (side === "RightHand") back.negate();
        if (digit === "Thumb")
          back.applyAxisAngle(direction, side === "LeftHand" ? 1.1 : -1.1);
        const w =
          H *
          (digit === "Thumb" ? 0.0039 : digit === "Pinky" ? 0.0026 : 0.00315);
        const center = root.lerp(tip, 0.62).addScaledVector(back, w);
        let best = Infinity,
          hit;
        for (const i of pads.get(joint(id))) {
          const dist = V()
            .fromBufferAttribute(position, i)
            .distanceToSquared(center);
          const score =
            dist + w * w * (1 - V().fromBufferAttribute(normal, i).dot(back));
          if (score < best) {
            best = score;
            hit = i;
          }
        }
        if (hit == null) continue;
        back.fromBufferAttribute(normal, hit).normalize();
        center
          .fromBufferAttribute(position, hit)
          .addScaledVector(back, -0.16 * w);
        direction.projectOnPlane(back).normalize();
        const frame = new T.Matrix4().makeBasis(
          V().crossVectors(direction, back),
          direction,
          back,
        );
        const nail = new T.SphereGeometry(1, 16, 10)
          .scale(w, 1.53 * w, 0.39 * w)
          .applyMatrix4(frame.setPosition(center));
        nails.push(pin(nail, joint(id)));
      }
    }
    if (nails.length)
      hero.polish = add(
        mergeGeometries(nails),
        "Lipstick manicure",
        "#a31844",
        0.16,
      );
  }
  if (a.wedding) {
    const id = "LeftHandRing1",
      p = point(id),
      q = point("LeftHandRing2");
    const band = new T.TorusGeometry(0.0059 * H, 0.00123 * H, 12, 40);
    band.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(V(0, 0, 1), axis(p, q)),
    );
    band.translate(...p.lerp(q, 0.37).toArray());
    add(pin(band, joint(id)), "Wedding band", "#efb450", 0.19, 0.83);
  }
  if (a.purse) {
    const anchor = point("RightHandMiddle1").lerp(
      point("RightHandMiddle2"),
      0.44,
    );
    const hand = joint("RightHand");
    const attach = (parts, name, color, roughness, metalness) => {
      const g = mergeGeometries(
        parts.map((p) => (p.index ? p.toNonIndexed() : p)),
      );
      g.setIndex(
        Array.from({ length: g.attributes.position.count }, (_, i) => i),
      );
      g.scale(H, H, H).translate(...anchor.toArray());
      add(pin(g, hand), name, color, roughness, metalness);
    };
    const box = (w, h, d, r, x, y, z) =>
      new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z);
    const bag = box(0.132, 0.081, 0.044, 0.009, -0.024, -0.089, 0);
    const flap = box(0.133, 0.041, 0.013, 0.006, -0.024, -0.068, 0.02);
    const arch = new T.CatmullRomCurve3([
      V(-0.073, -0.05, 0),
      V(-0.064, -0.021, 0),
      V(-0.027, -0.001, 0),
      V(0.012, -0.003, 0),
      V(0.022, -0.05, 0),
    ]);
    const handle = new T.TubeGeometry(arch, 48, 0.0038, 10);
    attach([bag, flap, handle], "Top-handle purse", a.purseColor ?? plum, 0.32);
    const hardware = [
      box(0.021, 0.014, 0.006, 0.002, -0.024, -0.088, 0.027),
      box(0.125, 0.0013, 0.0014, 0.0006, -0.024, -0.086, 0.026),
    ];
    for (const x of [-0.073, 0.022])
      hardware.push(box(0.012, 0.009, 0.012, 0.002, x, -0.049, 0));
    attach(hardware, "Gold clasp", "#f5be6b", 0.2, 0.74);
  }
  if (boot) {
    const leather =
      boot.pattern === "patent" ? 0.19 : boot.pattern === "nappa" ? 0.38 : 0.49;
    const g = bootShaft(skin.geometry, H);
    add(g, "Thigh-high stiletto boots", boot.color, leather).side =
      T.DoubleSide;
  }
}

// Fit the patent upper directly to the ankle, calf and thigh. Clip the top
// edge between samples so a level cuff survives a coarse input mesh.
function bootShaft(source, H) {
  const { position: p, normal, skinIndex, skinWeight } = source.attributes;
  const height = 0.382 * H;
  const pos = [],
    norm = [],
    uv = [],
    joints = [],
    weights = [],
    indices = [];
  const seen = new Map();
  function vertex(i) {
    if (!seen.has(i)) {
      const n = V().fromBufferAttribute(normal, i).normalize();
      const v = V().fromBufferAttribute(p, i);
      const w = [];
      for (let j = 0; j < 4; j++) {
        const f = skinWeight.getComponent(i, j);
        if (f) w.push([skinIndex.getComponent(i, j), f]);
      }
      seen.set(i, { v, n, w });
    }
    return seen.get(i);
  }
  function write({ v, n, w }) {
    const level = v.y / H;
    const cuff = T.MathUtils.smoothstep(level, 0.363, 0.371);
    const allowance =
      (0.0019 + 0.0022 * cuff) * T.MathUtils.smoothstep(level, 0.014, 0.085);
    pos.push(
      ...v
        .clone()
        .addScaledVector(n, H * allowance)
        .toArray(),
    );
    norm.push(...n.toArray());
    uv.push(v.x / H, level);
    for (let j = 0; j < 4; j++) {
      joints.push(w[j]?.[0] ?? 0);
      weights.push(w[j]?.[1] ?? 0);
    }
    return pos.length / 3 - 1;
  }
  const index = source.index.array;
  for (let i = 0; i < index.length; i += 3) {
    if (
      p.getY(index[i]) > height &&
      p.getY(index[i + 1]) > height &&
      p.getY(index[i + 2]) > height
    )
      continue;
    const poly = [];
    for (let j = 0; j < 3; j++) {
      const a = vertex(index[i + j]),
        b = vertex(index[i + ((j + 1) % 3)]);
      if (a.v.y <= height) poly.push((a.id ??= write(a)));
      if ((a.v.y - height) * (b.v.y - height) < 0) {
        const t = (height - a.v.y) / (b.v.y - a.v.y);
        poly.push(
          write({
            v: a.v.clone().lerp(b.v, t),
            n: a.n.clone().lerp(b.n, t).normalize(),
            w: blendWeights(a.w, b.w, t),
          }),
        );
      }
    }
    for (let j = 2; j < poly.length; j++)
      indices.push(poly[0], poly[j - 1], poly[j]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  g.setIndex(indices);
  return g;
}
