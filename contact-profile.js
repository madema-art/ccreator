import { MathUtils, Vector3, Quaternion } from "three";

// All lengths here are in scene units. Fit once per built character, before
// playback. Use bind matrices, never the stance or an intermediate dance pose.
const profiles = new WeakMap();
export const poleFraction = 0.014;
const sides = ["Right", "Left"];
const chains = [
  ["UpLeg", "Leg", "Foot"],
  ["Arm", "ForeArm", "Hand"],
].flatMap((names) => sides.map((side) => names.map((n) => side + n)));

export function limbIndex(name) {
  return chains.findIndex(
    (chain, i) =>
      chain.some((n) => name.startsWith(n)) ||
      (i < 2 && name.startsWith(sides[i] + "Toe")),
  );
}
function quantile(values, fraction, fallback) {
  return values.length
    ? values.sort((a, b) => a - b)[Math.floor(fraction * (values.length - 1))]
    : fallback;
}

export function contactProfile(hero) {
  if (profiles.has(hero)) return profiles.get(hero);
  let skin;
  hero.scene.traverse((o) => {
    if (o.isSkinnedMesh && o.material.name === "Skin") skin = o;
  });
  if (!skin) return;
  const h = hero.height,
    { bones, boneInverses } = skin.skeleton;
  const bind = {},
    rig = {};
  bones.forEach((bone, i) => {
    bind[bone.name] = new Vector3().setFromMatrixPosition(
      boneInverses[i].clone().invert(),
    );
    rig[bone.name] = bone;
  });
  if (
    ![...chains.flat(), "Hips", "Spine", "Spine2", "Head"].every((n) => bind[n])
  )
    return;
  const segments = chains.flatMap(([a, b, c], i) =>
    [
      [a, b],
      [b, c],
    ].map(([from, to], j) => {
      const axis = bind[to].clone().sub(bind[from]);
      return {
        from,
        to,
        axis,
        owner: i,
        samples: [],
        fallback: h * [0.059, 0.038, 0.034, 0.025][(i < 2 ? 0 : 2) + j],
      };
    }),
  );
  const sections = [
    ["Hips", 0.492, 0.085],
    ["Spine", 0.58, 0.082],
    ["Spine2", 0.708, 0.082],
    ["Head", 0.918, 0.059],
  ].map(([name, y, r]) => ({ name, y: y * h, r: r * h, x: [], z: [] }));
  const groups = bones.map((b) => limbIndex(b.name));
  const v = new Vector3(),
    d = new Vector3();
  hero.scene.traverse((mesh) => {
    // Outfits can remove whole covered regions from the skin stream.
    if (
      !mesh.isSkinnedMesh ||
      mesh.skeleton !== skin.skeleton ||
      mesh === hero.salon
    )
      return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    if (!skinIndex || !skinWeight) return;
    for (let i = 0; i < position.count; i += 2) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
      let k = 0;
      for (let j = 1; j < 4; j++)
        if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, k))
          k = j;
      const owner = groups[skinIndex.getComponent(i, k)];
      if (owner >= 0) {
        if (mesh !== skin) continue;
        for (let j = owner * 2; j < owner * 2 + 2; j++) {
          const seg = segments[j];
          d.subVectors(v, bind[seg.from]);
          const t = d.dot(seg.axis) / seg.axis.lengthSq();
          if (t > 0.24 && t < 0.76)
            seg.samples.push(d.addScaledVector(seg.axis, -t).length());
        }
      } else {
        for (const sec of sections)
          if (Math.abs(v.y - sec.y) < 0.04 * h) {
            sec.x.push(Math.abs(v.x));
            sec.z.push(v.z);
          }
      }
    }
  });
  const radii = segments.map(({ samples, fallback }) =>
    MathUtils.clamp(
      quantile(samples, 0.68, fallback),
      0.55 * fallback,
      1.85 * fallback,
    ),
  );
  // Rounded horizontal cross sections anchored to the spine. A projected
  // abdomen shifts the centre forward independently of the rib cage.
  const core = sections.map(({ name, y, r, x, z }) => {
    const a = quantile(z, 0.04, bind[name].z - r),
      b = quantile(z, 0.96, bind[name].z + r);
    const width = MathUtils.clamp(quantile(x, 0.96, r), 0.6 * r, 2.7 * r);
    const radius =
      name === "Head"
        ? Math.max(r, (b - a) * 0.5)
        : MathUtils.clamp((b - a) / 2, 0.62 * r, Math.min(2.1 * r, width));
    const point = (dx) =>
      new Vector3(dx, y, (a + b) / 2).applyMatrix4(
        boneInverses[bones.indexOf(rig[name])],
      );
    const extent = Math.max(0, width - radius);
    return {
      bone: rig[name],
      radius,
      left: point(-extent),
      right: point(extent),
    };
  });
  const anterior = core.slice(1, 3).map(({ left, right, bone, radius }) => {
    const matrix = boneInverses[bones.indexOf(bone)].clone().invert();
    const p = left.clone().lerp(right, 0.5).applyMatrix4(matrix);
    p.z += radius;
    return p;
  });
  const profile = {
    rig,
    core,
    radii,
    frontDistance: anterior[0].distanceTo(anterior[1]),
    limbs: chains.map((chain) => chain.map((n) => rig[n])),
  };
  profiles.set(hero, profile);
  return profile;
}

// Keep the trunk on its authored side even if a fold would otherwise cross
// the axis. Solve before foot and hand IK, so planted targets stay fixed.
export function poleClearance(core, translation, hip, h) {
  const out = new Vector3(hip.x, 0, hip.z).normalize();
  let required = 0;
  for (const { bone, radius, left, right } of core) {
    bone.updateWorldMatrix(true, false);
    const a = left.clone().applyMatrix4(bone.matrixWorld).add(translation);
    const b = right.clone().applyMatrix4(bone.matrixWorld).add(translation);
    const r = radius * 0.94 + h * poleFraction;
    for (const p of [a, b, a.clone().lerp(b, 0.5)]) {
      const across = Math.abs(p.x * out.z - p.z * out.x);
      // Smooth the tangent boundary instead of snapping to a new branch.
      const move =
        (Math.sqrt(Math.max(0, r * r - across * across)) - p.dot(out)) *
        (1 - MathUtils.smoothstep(across, 0.86 * r, r));
      required = Math.max(required, move);
    }
  }
  return out.multiplyScalar(required);
}

// Two short projection passes remove deep intersections before the surface
// response. A planted limb can swivel about the line through its endpoints,
// leaving the hand/sole transform intact. A free limb can swing at the socket.
// Always start from the authored pose so seeking/looping needs no history.
export function clearLimbs(fit, h, pose) {
  if (!fit) return;
  const { limbs, radii, core } = fit;
  const bodies = core.map(({ bone, left, right, radius }) => {
    bone.updateWorldMatrix(true, false);
    return [
      left.clone().applyMatrix4(bone.matrixWorld),
      right.clone().applyMatrix4(bone.matrixWorld),
      radius,
    ];
  });
  const points = limbs.map((chain) => chain.map(() => new Vector3()));
  const p = new Vector3(),
    axis = new Vector3(),
    delta = new Vector3(),
    force = new Vector3(),
    torque = new Vector3(),
    lever = new Vector3();
  function repel(a, b, r) {
    axis.subVectors(b, a);
    delta.subVectors(p, a);
    const t = MathUtils.clamp(
      delta.dot(axis) / Math.max(1e-8, axis.lengthSq()),
      0,
      1,
    );
    delta.addScaledVector(axis, -t);
    const d = delta.length();
    if (d < r) force.addScaledVector(delta, (r - d) / Math.max(d, 0.022 * h));
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 4; i++)
      limbs[i].forEach((bone, j) => bone.getWorldPosition(points[i][j]));
    for (let i = 0; i < 4; i++) {
      if (i < 2 && pose?.legs[i].hook) continue;
      const pinned =
        i < 2
          ? !pose || !pose.legs[i].thigh
          : typeof pose?.arms[i - 2] === "number";
      const [start, , end] = points[i];
      torque.setScalar(0);
      for (let j = 0; j < 2; j++) {
        const r = radii[i * 2 + j];
        for (const t of [0.5, 1]) {
          if (pinned && j === 1 && t === 1) continue;
          p.lerpVectors(points[i][j], points[i][j + 1], t);
          force.setScalar(0);
          if (pose) {
            delta.set(p.x, 0, p.z);
            const d = delta.length(),
              clearance = h * poleFraction + 0.84 * r;
            if (d < clearance)
              force.addScaledVector(
                delta,
                (clearance - d) / Math.max(d, 0.019 * h),
              );
          }
          for (let k = 0; k < 4; k++) {
            if (k === i) continue;
            for (let n = 0; n < 2; n++)
              repel(
                points[k][n],
                points[k][n + 1],
                0.77 * (r + radii[k * 2 + n]),
              );
          }
          for (let k = 0; k < 4; k++) {
            if ((i < 2 && k === 0) || (i >= 2 && k === 2 && !j && t < 1))
              continue;
            const [a, b, radius] = bodies[k];
            repel(a, b, 0.84 * (radius + r));
          }
          lever.subVectors(p, start);
          torque.addScaledVector(
            delta.crossVectors(lever, force),
            0.42 / Math.max(0.008 * h * h, lever.lengthSq()),
          );
        }
      }
      if (pinned) {
        axis.subVectors(end, start).normalize();
        torque.copy(axis.multiplyScalar(torque.dot(axis)));
      }
      const angle = torque.length();
      if (angle < 1e-7) continue;
      const [socket, , distal] = limbs[i];
      const orientation = distal.getWorldQuaternion(new Quaternion());
      const world = socket.parent.getWorldQuaternion(new Quaternion());
      torque.normalize().applyQuaternion(world.invert());
      socket.quaternion.premultiply(
        new Quaternion().setFromAxisAngle(
          torque,
          0.18 * Math.tanh(angle / 0.18),
        ),
      );
      if (pinned)
        distal.quaternion.copy(
          distal.parent
            .getWorldQuaternion(world)
            .invert()
            .multiply(orientation),
        );
    }
  }
}
