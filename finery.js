import { extensions, lashPigment } from "./lashes.js";
import { customIris, dyeIris, dyeBrow } from "./face-color.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { faceLandmarks, headMesh } from "./portrait.js";

const V = (...a) => new T.Vector3(...a),
  turn = Math.PI * 2;
const bead = (p, r, stretch = 1) =>
  new T.SphereGeometry(r, 12, 8).scale(1, stretch, 1).translate(...p.toArray());
const wire = (points, r, closed = false) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(points, closed),
    Math.max(20, points.length * 2),
    r,
    8,
    closed,
  );
const ring = (n, at) => Array.from({ length: n }, (_, i) => at((i * turn) / n));
const signedPow = (x, p) => Math.sign(x) * Math.abs(x) ** p;

// Drape the chain with oblique rays. Near the collarbones the rays come
// from above, at the sternum they approach from the front. Work against
// the actual skin in bind space, including asymmetric neck shapes.
export function necklacePath(g, eye, drop, radius) {
  const p = g.attributes.position,
    idx = g.index.array;
  const triangles = [];
  for (let i = 0; i < idx.length; i += 3) {
    const j = idx[i];
    if (
      Math.abs(p.getX(j)) > 0.205 ||
      p.getY(j) > eye[1] - 0.072 ||
      p.getY(j) < eye[1] - 0.34
    )
      continue;
    triangles.push(
      [0, 1, 2].map((k) => V().fromBufferAttribute(p, idx[i + k])),
    );
  }
  const center = V(0, eye[1] - 0.159, eye[2] - 0.09);
  const path = ring(88, (t) => {
    const f = Math.cos(t),
      a = Math.sin(t);
    const front = Math.max(0, f);
    const aim = V(
      a * (0.079 + 0.026 * drop),
      -0.015 - 0.081 * drop * front - 0.033 * front,
      f * (0.082 + 0.022 * drop),
    ).add(center);
    const outward = V(a * 0.62, 0.96 - 0.42 * front, f * 0.88).normalize();
    const ray = new T.Ray(
      aim.clone().addScaledVector(outward, 0.1),
      outward.clone().negate(),
    );
    const contact = V();
    let distance = 0.2;
    for (const [a, b, c] of triangles) {
      if (ray.intersectTriangle(a, b, c, false, contact))
        distance = Math.min(distance, contact.distanceTo(ray.origin));
    }
    return distance === 0.2 ? aim : ray.at(distance - radius, V());
  });
  for (let k = 0; k < 6; k++) {
    const prev = path.map((p) => p.clone());
    for (let i = 0; i < path.length; i++)
      path[i]
        .multiplyScalar(0.5)
        .addScaledVector(prev[(i + 87) % 88], 0.25)
        .addScaledVector(prev[(i + 1) % 88], 0.25);
  }
  return path;
}
export function finery(hero, d = {}) {
  const mesh = headMesh(hero);
  if (!mesh || !(d.frame || d.ear || d.chain)) return [];
  const marks = faceLandmarks(mesh);
  if (!marks) return [];
  const { eye, tip } = marks;
  const g = mesh.geometry,
    p = g.attributes.position,
    uv = g.attributes.uv;
  const groups = new Map();
  const add = (name, color, metalness, part, joint = "Head", opacity = 1) => {
    if (!groups.has(name))
      groups.set(name, { name, color, metalness, joint, opacity, parts: [] });
    groups.get(name).parts.push(part);
  };
  const metal = d.metal ?? "#dce2eb";
  const silver = (part, joint) => add("Silver links", metal, 0.55, part, joint);
  const crystal = (part) => add("Cut crystal", "#f7faff", 0.19, part);
  const ear = [];
  for (const sign of [-1, 1]) {
    let lobe,
      hinge,
      min = Infinity,
      high = Infinity;
    for (const i of new Set(g.index.array)) {
      const x = 1298 - 2048 * uv.getY(i) - 240 - 294 * sign,
        y = 2048 * uv.getX(i) - 1510;
      if (Math.abs(x) > 20) continue;
      const dl = x * x + (y - 264) ** 2,
        dh = x * x + (y - 203) ** 2;
      if (dl < min) {
        lobe = i;
        min = dl;
      }
      if (dh < high) {
        hinge = i;
        high = dh;
      }
    }
    if (lobe == null || hinge == null) continue;
    const at = V()
      .fromBufferAttribute(p, lobe)
      .add(V(sign * 0.001, 0.001, 0.002));
    ear.push(V().fromBufferAttribute(p, hinge));
    const size = 0.68 + 0.72 * (d.scale ?? 0.5);
    if (d.ear === "hoop") {
      silver(
        wire(
          ring(40, (t) =>
            at
              .clone()
              .add(
                V(
                  sign * 0.004 * Math.sin(t) * size,
                  0.009 * (Math.cos(t) - 1) * size,
                  0.008 * Math.sin(t) * size,
                ),
              ),
          ),
          0.00125 * size,
          true,
        ),
      );
    }
    if (d.ear === "crystal") {
      silver(bead(at, 0.0029 * size));
      const end = at
        .clone()
        .add(V(sign * 0.004, -(0.016 + 0.033 * (d.drop ?? 0.5)), 0.004));
      silver(wire([at, at.clone().lerp(end, 0.5), end], 0.00065 * size));
      for (let i = 0; i <= 4; i++)
        crystal(
          bead(
            at.clone().lerp(end, i / 4),
            (i === 4 ? 0.0037 : 0.0022) * size,
            i === 4 ? 1.65 : 1.12,
          ),
        );
    }
  }
  if (d.frame && ear.length === 2) {
    const dark = d.frame === "rectangle",
      r = dark ? 0.00195 : 0.00086,
      power = dark ? 0.51 : 1;
    const width = 0.024 + 0.012 * (d.size ?? 0.5),
      height = 0.01 + 0.009 * (d.height ?? 0.5);
    const z =
      Math.max(eye[2] + 0.019, tip[2] - 0.017) + 0.015 * (d.depth ?? 0.5);
    const y = eye[1] + 0.003 + 0.021 * ((d.level ?? 0.5) - 0.5),
      gap = 0.008;
    const frame = (part) =>
      add(
        "Optical frames",
        d.color ?? (dark ? "#271e21" : "#867165"),
        dark ? 0.08 : 0.45,
        part,
      );
    for (const sign of [-1, 1]) {
      const rim = ring(56, (t) => {
        const x = sign * (width + gap + width * signedPow(Math.cos(t), power));
        return V(
          x,
          y + height * signedPow(Math.sin(t), power),
          z - 0.009 * (x / 0.068) ** 2,
        );
      });
      frame(wire(rim, r, true));
      const lens = new T.BufferGeometry().setFromPoints(rim);
      lens.setIndex(
        Array.from({ length: 54 }, (_, i) => [0, i + 1, i + 2]).flat(),
      );
      lens.setAttribute(
        "uv",
        new T.Float32BufferAttribute(new Float32Array(112), 2),
      );
      lens.computeVertexNormals();
      add("Clear lenses", "#cbcfd9", 0, lens, "Head", 0.095);
      const end = ear[sign === 1 ? 1 : 0],
        arm = rim[2];
      const corner = V(
        sign * Math.max(Math.abs(end.x) + 0.003, Math.abs(arm.x) + 0.008),
        arm.y,
        arm.z - 0.016,
      );
      const line = new T.CatmullRomCurve3([
        arm,
        corner,
        V(corner.x, arm.y - 0.001, end.z + 0.03),
        end.clone().add(V(0.002 * sign, 0.007, 0)),
        end.clone().add(V(0.001 * sign, -0.007, -0.025)),
      ]);
      frame(new T.TubeGeometry(line, 38, r * 0.93, 8));
      if (d.decorated)
        for (let i = 0; i < 4; i++) {
          const pt = line.getPointAt(0.13 + i * 0.046);
          pt.x += r * sign;
          silver(bead(pt, 0.0017));
          crystal(bead(pt.add(V(sign * 0.00072, 0, 0.0006)), 0.00125));
        }
    }
    frame(
      wire(
        [
          V(-gap, y + 0.003, z),
          V(0, y + 0.006, z + 0.0015),
          V(gap, y + 0.003, z),
        ],
        r * 0.82,
      ),
    );
  }
  if (d.chain) {
    const pearls = d.chain === "pearl",
      r = (pearls ? 0.0044 : 0.00088) * (0.6 + 0.8 * (d.gauge ?? 0.5));
    const points = necklacePath(g, eye, d.length ?? 0.5, r + 0.004);
    if (points.length) {
      silver(wire(points, pearls ? 0.00065 : r, true), "Neck");
      const curve = new T.CatmullRomCurve3(points, true);
      const n = Math.floor(curve.getLength() / (pearls ? 2.03 * r : 0.014));
      for (let i = 0; i < n; i++) {
        const at = curve.getPointAt(i / n);
        if (pearls)
          add("Cultured pearls", "#fff1da", 0.13, bead(at, r), "Neck");
        else silver(bead(at, r * 1.68), "Neck");
      }
    }
  }
  return Array.from(
    groups.values(),
    ({ name, color, metalness, joint, opacity, parts }) => {
      const geometry = mergeGeometries(parts);
      const material = new T.MeshStandardMaterial({
        name,
        color,
        metalness,
        roughness: opacity < 1 ? 0.09 : 0.24,
        side: T.DoubleSide,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity === 1,
      });
      const piece = new T.Mesh(geometry, material);
      piece.name = name;
      piece.userData.joint = joint;
      return piece;
    },
  );
}
export function dressPortrait(hero, settings) {
  hero.finery = finery(hero, settings.adornments);
  for (const m of hero.finery) hero.scene.add(m);
  const custom = customIris(settings.eyes);
  const tint = settings.portrait?.browColor;
  const brows = tint || (settings.portrait?.browFullness ?? 0.5) !== 0.5;
  const lashes = Object.hasOwn(extensions, settings.eyelashes);
  if (!brows && !lashes && !custom && settings.eyes !== "gray_green") return;
  hero.scene.traverse((mesh) => {
    const brow = mesh.material?.name === "Eyebrows";
    const lash = mesh.material?.name === "Eyelashes";
    const iris = mesh.material?.name === "Eyes";
    if (!(
      (brow && brows) ||
      (lash && lashes) ||
      (iris && (custom || settings.eyes === "gray_green"))
    ))
      return;
    const original = mesh.material.map,
      image = original.image;
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height),
      a = pixels.data;
    if (lash) lashPigment(a, image.width, settings.eyelashes);
    else if (brow) {
      if (tint) dyeBrow(a, tint);
      const fullness = settings.portrait.browFullness ?? 0.5;
      for (let i = 3; i < a.length; i += 4)
        a[i] =
          255 *
          (a[i] / 255) ** (2 ** (2 - 4 * fullness)) *
          Math.min(1, 0.24 + 1.52 * fullness);
    } else if (custom) dyeIris(a, image.width, image.height, settings.eyes);
    else
      for (let i = 0; i < a.length; i += 4) {
        const mid = (a[i] + a[i + 1] + a[i + 2]) / 3;
        const iris =
          T.MathUtils.smoothstep(mid, 15, 70) *
          (1 - T.MathUtils.smoothstep(mid, 145, 220));
        a[i] *= 1 - 0.255 * iris;
        a[i + 1] *= 1 - 0.19 * iris;
        a[i + 2] *= 1 - 0.3 * iris;
      }
    ctx.putImageData(pixels, 0, 0);
    const tex = new T.CanvasTexture(canvas);
    tex.flipY = original.flipY;
    tex.colorSpace = original.colorSpace;
    mesh.material.map = tex;
    tex.wrapS = original.wrapS;
    tex.wrapT = original.wrapT;
    tex.anisotropy = original.anisotropy;
    if (brow) {
      hero.browMap = canvas;
      if (tint) mesh.material.color.set(0xffffff);
      hero.browTint = !!tint;
    } else if (lash) hero.lashMap = canvas;
    else hero.iris = canvas;
    original.dispose();
  });
}
