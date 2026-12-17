import {
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  Group,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  MathUtils,
} from "three";
import {
  contactProfile,
  poleClearance,
  poleFraction,
  clearLimbs,
} from "./contact-profile.js";
const V = (...a) => new Vector3(...a),
  Q = () => new Quaternion();
const pos = (b) => b.getWorldPosition(V()),
  rot = (b) => b.getWorldQuaternion(Q());
const unit = (a) => V(...a).normalize();
const world = (bone, q) =>
  bone.quaternion.copy(rot(bone.parent).invert().multiply(q));
const swing = (a, b) =>
  Q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());

// Solve in the plane selected by hint. Clamp to the limb's physical reach.
// At extension retain a slight bend so the elbow cannot fold inside out.
export function joint(start, end, hint, a, b) {
  const d = end.clone().sub(start);
  const length = MathUtils.clamp(
    d.length(),
    Math.abs(a - b) + 1e-6,
    a + b - 1e-6,
  );
  if (d.lengthSq() < 1e-12) d.set(0, -1, 0);
  d.normalize();
  const axis = hint.clone().addScaledVector(d, -hint.dot(d));
  if (axis.lengthSq() < 1e-9)
    axis.crossVectors(d, Math.abs(d.y) < 0.85 ? V(0, 1, 0) : V(1, 0, 0));
  const along = (length * length + a * a - b * b) / (2 * length);
  const bend = Math.sqrt(Math.max(0, a * a - along * along));
  return [
    d.clone().multiplyScalar(along).addScaledVector(axis.normalize(), bend),
    d.multiplyScalar(length - along).addScaledVector(axis.normalize(), -bend),
  ];
}

// Orient the knuckles tangent to the cylinder. The wrist is solved with
// the actual hand length, then the fingers curl around the far side.
function gripFrame(hand, sign, h, thickness) {
  const find = (name) => hand.getObjectByName(hand.name + name);
  const middle = find("Middle1"),
    index = find("Index1"),
    pinky = find("Pinky1");
  if (!middle || !index || !pinky) return;
  const forward = pos(middle).sub(pos(hand));
  const length = forward.length();
  function frame(x, y) {
    const z = V().crossVectors(x, y).normalize();
    return Q().setFromRotationMatrix(
      new Matrix4().makeBasis(x, V().crossVectors(z, x), z),
    );
  }
  const inverse = frame(forward.normalize(), pos(index).sub(pos(pinky)))
    .invert()
    .multiply(rot(hand));
  const fingers = ["Index", "Middle", "Ring", "Pinky", "Thumb"].flatMap(
    (name) =>
      [1, 2, 3]
        .map((j) => find(name + j))
        .filter(Boolean)
        .map((b, i) => ({
          b,
          q: b.quaternion.clone(),
          thumb: name === "Thumb",
        })),
  );
  const up = V(0, 1, 0);
  const pad = MathUtils.clamp(0.4 * thickness, 0.00885 * h, 0.0168 * h);
  const radius = h * poleFraction + pad;
  return {
    reset() {
      for (const { b, q } of fingers) b.quaternion.copy(q);
    },
    point(forward, across) {
      world(hand, frame(forward.normalize(), across).multiply(inverse));
    },
    target(start, height) {
      const axis = V(start.x, 0, start.z).normalize();
      const pitch = 0.66 * Math.tanh((height - start.y) / (0.16 * h));
      const radial = axis
        .clone()
        .applyAxisAngle(
          up,
          sign * Math.atan2(length * Math.cos(pitch), radius),
        );
      const tangent = V(radial.z, 0, -radial.x)
        .multiplyScalar(sign * Math.cos(pitch))
        .addScaledVector(up, Math.sin(pitch));
      return {
        wrist: radial
          .multiplyScalar(radius + 0.0015 * h)
          .addScaledVector(tangent, -length),
        rotation: frame(tangent, up).multiply(inverse),
      };
    },
    close(rotation) {
      world(hand, rotation);
      // A chord between consecutive knuckles stays outside the pole.
      for (const { b, thumb } of fingers) {
        if (!b.children[0]) continue;
        const at = pos(b),
          delta = pos(b.children[0]).sub(at);
        const length = delta.length();
        const r = Math.max(1e-6, Math.hypot(at.x, at.z));
        const inward = MathUtils.clamp(
          (r * r + length * length - radius * radius) / (2 * r * length),
          -0.85,
          0.97,
        );
        const dir = V(-at.x, 0, -at.z)
          .normalize()
          .applyAxisAngle(up, (thumb ? sign : -sign) * Math.acos(inward));
        world(b, swing(delta, dir).multiply(rot(b)));
      }
    },
  };
}

function limb(scene, side, arm, h, fit) {
  const bones = (
    arm ? ["Arm", "ForeArm", "Hand"] : ["UpLeg", "Leg", "Foot"]
  ).map((id) => scene.getObjectByName(side + id));
  const [a, b, c] = bones;
  const origin = pos(a),
    middle = pos(b),
    end = pos(c);
  const upper = middle.clone().sub(origin),
    lower = end.clone().sub(middle);
  const sign = side === "Left" ? 1 : -1;
  const grip = arm && fit && gripFrame(c, sign, h, fit.radii[sign < 0 ? 5 : 7]);
  const palm = arm && !grip ? 0.045 * h : 0;
  const l = upper.length(),
    r = lower.length() + palm;
  const base = bones.map(rot);
  function direct(first, second, body, foot) {
    // Carry the bind-frame twist through the two segments. This keeps a bent
    // elbow or knee on the same side when the whole body rotates upside down.
    const q = swing(upper.clone().applyQuaternion(body), first).multiply(body);
    const next = swing(lower.clone().applyQuaternion(q), second).multiply(q);
    world(a, q.clone().multiply(base[0]));
    world(b, next.clone().multiply(base[1]));
    if (arm) world(c, next.multiply(base[2]));
    else
      world(
        c,
        (
          foot ?? next.multiply(Q().setFromAxisAngle(V(1, 0, 0), 0.57))
        ).multiply(base[2]),
      );
  }
  function solve(goal, hint, body, foot) {
    const [first, second] = joint(pos(a), goal, hint, l, r);
    direct(first, second, body, foot);
  }
  return {
    a,
    b,
    c,
    l,
    r,
    sole: end.y,
    sign,
    grip,
    direct,
    solve,
    leg(desc, body, yaw) {
      const forward = V(sign * 0.28, 0, 1).applyAxisAngle(V(0, 1, 0), yaw);
      if (desc.floor) {
        const point = V(...desc.floor).multiplyScalar(h);
        point.y += end.y;
        solve(
          point,
          forward,
          body,
          Q().setFromAxisAngle(V(0, 1, 0), yaw + sign * 0.13),
        );
      } else if (desc.ankle) {
        const ankle = V(...desc.ankle).multiplyScalar(h);
        if (fit) {
          const clearance =
            h * poleFraction +
            Math.max(0.036 * h, 0.85 * fit.radii[sign < 0 ? 1 : 3]);
          const r = Math.hypot(ankle.x, ankle.z);
          const scale = Math.max(1, clearance / Math.max(r, 1e-6));
          ankle.x *= scale;
          ankle.z *= scale;
        }
        solve(ankle, unit(desc.knee), body);
        // Ankle-only targeting can still send the toes through the pole.
        // Preserve the foot pitch and take the inward component out of the
        // longest toe ray while keeping the ankle fixed.
        const toes = fit?.rig[side + "Toe_End"];
        if (toes) {
          const actual = pos(c),
            ray = pos(toes).sub(actual);
          const radial = V(actual.x, 0, actual.z);
          const dist = radial.length();
          radial.normalize();
          const inward = ray.dot(radial);
          const adjust = Math.max(0, 0.045 * h - dist - inward);
          if (adjust > 0) {
            const target = ray.clone().addScaledVector(radial, adjust);
            target.y -= 0.4 * adjust;
            world(c, swing(ray, target).multiply(rot(c)));
          }
        }
      } else if (desc.hook) {
        const start = pos(a),
          goal = V(0.024 * h * desc.side, start.y, -0.032 * h);
        if (fit)
          goal.z = -Math.max(
            0.032 * h,
            0.78 * fit.radii[sign < 0 ? 1 : 3] + 0.008 * h,
          );
        goal.y +=
          desc.hook *
          Math.sqrt(Math.max(0, l * l - goal.distanceToSquared(start)));
        direct(goal.sub(start), unit(desc.foot), body);
      } else direct(unit(desc.thigh), unit(desc.shin), body);
    },
    arm(goal, body, elbow) {
      grip?.reset();
      if (Array.isArray(goal)) {
        const aim = unit(goal);
        direct(aim, aim.clone().add(V(0, -0.15, 0.17)), body);
        return;
      }
      const start = pos(a);
      const hold = grip?.target(start, goal * h);
      const target = hold?.wrist ?? V();
      const dy = Math.sqrt(
        Math.max(
          0,
          (l + r - 0.001) ** 2 -
            (start.x - target.x) ** 2 -
            (start.z - target.z) ** 2,
        ),
      );
      target.y =
        start.y + MathUtils.clamp(goal * h + target.y - start.y, -dy, dy);
      const hint = elbow
        ? unit(elbow)
        : V(sign * 0.96, -0.33, -0.42).applyQuaternion(body);
      solve(target, hint, body);
      if (hold) grip.close(hold.rotation);
    },
    tip() {
      const hand = pos(c);
      return hand.clone().addScaledVector(hand.sub(pos(b)).normalize(), palm);
    },
  };
}

export function poleRig(hero) {
  const scene = hero.scene,
    h = hero.height,
    origin = scene.position.clone(),
    initial = scene.quaternion.clone();
  const bones = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"].map(
    (name) => scene.getObjectByName(name),
  );
  const hips = bones[0],
    center = pos(hips);
  const fit = contactProfile(hero);
  const legs = ["Right", "Left"].map((side) =>
    limb(scene, side, false, h, fit),
  );
  const arms = ["Right", "Left"].map((side) => limb(scene, side, true, h, fit));
  const base = bones.map(rot);
  const rest = new Map();
  for (const bone of [
    ...bones,
    ...[...arms, ...legs].flatMap((k) => [k.a, k.b, k.c]),
  ])
    rest.set(bone, bone.quaternion.clone());
  // A projecting abdomen can move the hips beyond arm's reach. Flex the
  // upper spine toward the grip without shortening either arm or pulling
  // the pelvis back through the pole. Solve again after each bounded turn.
  function leanToGrip(p, hip, chest) {
    const pivot = bones[2];
    for (let pass = 0; pass < 3; pass++) {
      const axis = V();
      for (let i = 0; i < 2; i++) {
        const arm = arms[i];
        if (!arm.grip || typeof p.arms[i] !== "number") continue;
        const shoulder = pos(arm.a);
        const lever = shoulder.clone().sub(pos(pivot));
        shoulder.add(hip).sub(center);
        const wrist = arm.grip.target(shoulder, p.arms[i] * h).wrist;
        const toward = wrist.sub(shoulder).setY(0);
        const excess = toward.length() - arm.l - arm.r + 0.003 * h;
        if (excess <= 0) continue;
        const gradient = lever.cross(toward.normalize());
        axis.addScaledVector(
          gradient,
          excess / Math.max(0.013 * h * h, gradient.lengthSq()),
        );
      }
      const angle = axis.length();
      if (angle < 1e-6) break;
      const turn = Q().setFromAxisAngle(
        axis.normalize(),
        Math.min(0.17, angle),
      );
      world(pivot, turn.clone().multiply(rot(pivot)));
      chest.premultiply(turn);
      hip.add(poleClearance(fit, hip.clone().sub(center), hip, h));
    }
  }
  function apply(p, spin = true) {
    scene.position.copy(origin);
    scene.quaternion.copy(initial);
    const body = Q().setFromEuler(new Euler(0, p.yaw, p.roll, "ZYX"));
    let chest;
    bones.forEach((bone, i) => {
      const flex = [0, 0.28, 0.62, 1, 0.73, 0.51][i];
      const q = body
        .clone()
        .multiply(
          Q().setFromEuler(
            new Euler(p.arc * flex, 0, i >= 4 ? -0.105 * Math.sin(p.roll) : 0),
          ),
        );
      if (i === 3) chest = q.clone();
      world(bone, q.multiply(base[i]));
    });
    const hip = V(...p.hip).multiplyScalar(h);
    if (fit) hip.add(poleClearance(fit, hip.clone().sub(center), hip, h));
    if (fit) leanToGrip(p, hip, chest);
    if (p.ground) {
      // Preserve each dancer's inseam and the shoe soles' rest height.
      hip.y = center.y + (p.hip[1] - 0.51) * h;
      for (const [i, k] of legs.entries()) {
        if (!p.legs[i].floor) continue;
        const foot = V(...p.legs[i].floor).multiplyScalar(h);
        const delta = pos(k.a).sub(center);
        const reach =
          (k.l + k.r - 0.001) ** 2 -
          (hip.x + delta.x - foot.x) ** 2 -
          (hip.z + delta.z - foot.z) ** 2;
        hip.y = Math.min(
          hip.y,
          k.sole + foot.y - delta.y + Math.sqrt(Math.max(0, reach)),
        );
      }
    }
    scene.position.add(hip.sub(center));
    for (let i = 0; i < 2; i++) {
      legs[i].leg(p.legs[i], body, p.yaw);
      arms[i].arm(p.arms[i], chest, p.elbows?.[i]);
    }
    clearLimbs(fit, h, p);
    if (spin) {
      const turn = Q().setFromAxisAngle(V(0, 1, 0), p.turn);
      fit?.normal.applyQuaternion(turn);
      scene.position.applyQuaternion(turn);
      scene.quaternion.premultiply(turn);
    }
  }
  // Disco blends bone rotations, but linear interpolation of root offsets
  // cuts through the pole, particularly on the way into inverted moves.
  // Interpolate the actual hip orbit and re-solve any continuing grips.
  function anchorBlend(from, to, oldPose, newPose, t) {
    if (!fit || !oldPose || !newPose) return;
    const mix = (a, b) => a + (b - a) * t;
    const orbit = from.clone().setY(0);
    const dest = to.clone().setY(0);
    const angle = Math.atan2(
      orbit.z * dest.x - orbit.x * dest.z,
      orbit.dot(dest),
    );
    orbit
      .setLength(mix(orbit.length(), dest.length()))
      .applyAxisAngle(V(0, 1, 0), angle * t);
    orbit.y = mix(from.y, to.y);
    const correction = orbit.clone().sub(pos(hips));
    const fade = Math.sin(Math.PI * t);
    correction.add(poleClearance(fit, correction, orbit, h));
    scene.position.add(correction);
    for (let i = 0; i < 2; i++) {
      const a = oldPose.arms[i],
        b = newPose.arms[i];
      if (typeof a !== "number" || typeof b !== "number") continue;
      const arm = arms[i];
      const chain = [arm.a, arm.b, arm.c];
      arm.c.traverse((child) => {
        if (child !== arm.c && child.isBone) chain.push(child);
      });
      const prior = chain.map((b) => b.quaternion.clone());
      const chest = rot(bones[3]).multiply(base[3].clone().invert());
      const hint = pos(arm.b).sub(pos(arm.a)).normalize();
      arm.arm(mix(a, b), chest, hint.toArray());
      const blend = MathUtils.smoothstep(fade, 0, 0.36);
      chain.forEach((b, j) => b.quaternion.slerp(prior[j], 1 - blend));
    }
  }
  return {
    anchorBlend,
    apply,
    arms,
    legs,
    bones,
    reset() {
      for (const arm of arms) arm.grip?.reset();
      for (const [bone, q] of rest) bone.quaternion.copy(q);
      scene.position.copy(origin);
      scene.quaternion.copy(initial);
    },
  };
}

export function poleStage(hero) {
  const group = new Group(),
    h = hero.height;
  group.name = "Dance pole";
  for (const [radius, height, y, color, roughness] of [
    [poleFraction, 1.86, 0.93, 0xc6d2dc, 0.28],
    [0.099, 0.008, 0.004, 0x485761, 0.42],
    [0.082, 0.003, 0.009, 0xd4b579, 0.29],
    [0.028, 0.025, 0.022, 0x677b84, 0.27],
  ]) {
    const m = new Mesh(
      new CylinderGeometry(radius * h, radius * h, height * h, 48),
      new MeshStandardMaterial({ metalness: 0.56, color, roughness }),
    );
    m.position.y = y * h;
    m.receiveShadow = true;
    group.add(m);
  }
  hero.scene.parent.add(group);
  return () => {
    group.removeFromParent();
    for (const m of group.children) {
      m.geometry.dispose();
      m.material.dispose();
    }
  };
}
