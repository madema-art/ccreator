import { contactProfile, clearLimbs } from "./contact-profile.js";
import { poleRig } from "./pole-rig.js";
import { Vector3, Quaternion, Euler } from "three";

const position = (bone) => bone.getWorldPosition(new Vector3());
const rotation = (bone) => bone.getWorldQuaternion(new Quaternion());
function setWorldRotation(bone, q) {
  bone.quaternion.copy(rotation(bone.parent).invert().multiply(q));
}

// Capture the current stance, including heel pitch. Keep each ankle at
// the original contact point while translating the center of mass.
function leg(root, side) {
  const [hip, knee, foot] = ["UpLeg", "Leg", "Foot"].map((name) =>
    root.getObjectByName(side + name),
  );
  if (!hip || !knee || !foot) return;
  const a = position(hip),
    b = position(knee),
    c = position(foot);
  const upper = b.clone().sub(a),
    lower = c.clone().sub(b);
  const l1 = upper.length(),
    l2 = lower.length();
  const axis = c.clone().sub(a).normalize();
  const pole = upper.clone().addScaledVector(axis, -upper.dot(axis));
  const restBend = pole.length();
  const forward = new Vector3(side === "Left" ? 0.12 : -0.12, 0, 1).normalize();
  if (pole.lengthSq() < 1e-9) pole.copy(forward);
  pole.normalize();
  const base = [hip, knee, foot].map(rotation);
  const rest = [hip, knee, foot].map((b) => b.quaternion.clone());
  return {
    // If a wide stance has already used most of the leg's reach, lower
    // the pelvis just enough to keep the far foot on its mark.
    correction(offset, lift, step) {
      const start = step ? position(hip) : a.clone().add(offset);
      const end = step ? c.clone().add(step) : c;
      const dx = start.x - end.x,
        dz = start.z - end.z;
      return (
        start.y -
        end.y -
        lift -
        Math.sqrt(Math.max(0, (l1 + l2) ** 2 - dx * dx - dz * dz))
      );
    },
    solve(lift, turnout, step, tilt) {
      const start = position(hip),
        end = c.clone();
      if (step) end.add(step);
      end.y += lift;
      const dir = end.clone().sub(start),
        d = Math.min(l1 + l2, dir.length());
      dir.normalize();
      const along = (d * d + l1 * l1 - l2 * l2) / (2 * d);
      const bend = Math.sqrt(Math.max(0, l1 * l1 - along * along));
      // Preserve the authored alignment near rest. Deeper flexion tracks
      // the toes instead of magnifying a slight inward bias in the mesh.
      const amount = Math.min(
        1,
        Math.max(0, (bend - restBend) / (0.15 * (l1 + l2))),
      );
      const toe = forward.clone();
      toe.x += (side === "Left" ? 1 : -1) * turnout;
      const direction = pole
        .clone()
        .lerp(toe.normalize(), step ? 1 : amount * amount * (3 - 2 * amount));
      const mid = start
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(
          direction.addScaledVector(dir, -dir.dot(direction)).normalize(),
          bend,
        );
      const aim = (bone, from, to, q) =>
        setWorldRotation(
          bone,
          new Quaternion()
            .setFromUnitVectors(from.clone().normalize(), to.normalize())
            .multiply(q),
        );
      aim(hip, upper, mid.clone().sub(start), base[0]);
      aim(knee, lower, end.sub(mid), base[1]);
      setWorldRotation(
        foot,
        tilt
          ? new Quaternion()
              .setFromAxisAngle(new Vector3(1, 0, 0), tilt)
              .multiply(base[2])
          : base[2],
      );
    },
    reset() {
      [hip, knee, foot].forEach((bone, i) => bone.quaternion.copy(rest[i]));
    },
  };
}

export function motionRig(hero, pole = false) {
  const root = hero.scene,
    origin = root.position.clone();
  const legs = ["Left", "Right"].map((s) => leg(root, s)).filter(Boolean);
  // Use absolute rotations captured before playback. The pelvis leads each
  // isolation, the lumbar chain absorbs it, and the head stays nearly level.
  const chain = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"].map(
    (name) => {
      const bone = root.getObjectByName(name);
      return (
        bone && { bone, rest: rotation(bone), local: bone.quaternion.clone() }
      );
    },
  );
  const accessories = [];
  const lap = hero.drape?.morphTargetDictionary?.lap;
  if (lap !== undefined) {
    const weights = hero.drape.morphTargetInfluences,
      rest = weights[lap];
    accessories.push(() => {
      weights[lap] = rest;
    });
  }
  for (const [mesh, joint] of [
    [hero.salon, chain[5]],
    ...(hero.finery ?? []).map((m) => [
      m,
      chain[m.userData.joint === "Neck" ? 4 : 5],
    ]),
    [hero.drape, chain[1]],
  ]) {
    if (!mesh || !joint) continue;
    const { parent } = mesh;
    mesh.updateMatrix();
    const local = mesh.matrix.clone();
    joint.bone.attach(mesh);
    accessories.push(() => {
      parent.add(mesh);
      local.decompose(mesh.position, mesh.quaternion, mesh.scale);
    });
  }
  if (pole) {
    const rig = poleRig(hero);
    return {
      ...rig,
      reset() {
        rig.reset();
        for (const restore of accessories) restore();
        root.updateMatrixWorld(true);
      },
    };
  }
  const fit = contactProfile(hero);
  function bend(index, x, y, z) {
    const item = chain[index];
    if (item)
      setWorldRotation(
        item.bone,
        new Quaternion()
          .setFromEuler(new Euler(x, y, z, "YXZ"))
          .multiply(item.rest),
      );
  }
  function torso({ pitch, lean, yaw, roll }) {
    bend(0, pitch, yaw, roll);
    bend(1, 0.53 * pitch + 0.47 * lean, yaw * 0.52, roll * 0.52);
    bend(2, 0.18 * pitch + 0.82 * lean, 0, 0);
    bend(3, lean, -yaw * 0.44, -roll * 0.45);
    bend(4, lean * 0.64, -yaw * 0.31, -roll * 0.33);
    bend(5, lean * 0.28, -yaw * 0.24, -roll * 0.18);
  }
  const arms = ["LeftArm", "RightArm"]
    .map((s) => root.getObjectByName(s))
    .filter(Boolean)
    .map((bone) => {
      const elbow = root.getObjectByName(bone.name.replace("Arm", "ForeArm"));
      const hand = root.getObjectByName(bone.name.replace("Arm", "Hand"));
      const arm = {
        bone,
        rest: rotation(bone),
        local: bone.quaternion.clone(),
      };
      if (elbow && hand) {
        const upper = position(elbow).sub(position(bone)).normalize();
        const lower = position(hand).sub(position(elbow)).normalize();
        arm.forearm = {
          bone: elbow,
          local: elbow.quaternion.clone(),
          rest: rotation(elbow),
        };
        // Solve the elbow from the current knee every frame. The wrist sits
        // above the kneecap so the palm can wrap down its forward surface.
        const handRest = rotation(hand);
        arm.hand = { bone: hand, local: hand.quaternion.clone() };
        const knee = root.getObjectByName(bone.name.replace("Arm", "Leg"));
        const l1 = position(bone).distanceTo(position(elbow)),
          l2 = position(elbow).distanceTo(position(hand));
        arm.balance = (pose, sign) => {
          hand.quaternion.copy(arm.hand.local);
          const point = (segment, from, x, y, z) => {
            const aim = new Quaternion().setFromUnitVectors(
              from,
              new Vector3(x, y, z).normalize(),
            );
            setWorldRotation(
              segment.bone,
              new Quaternion().slerp(aim, pose.down).multiply(segment.rest),
            );
          };
          if (pose.groove !== undefined) {
            const lift = pose.reach * (0.63 + 0.37 * sign * pose.accent);
            const x =
              sign * (0.17 + 0.34 * pose.clearance + 0.24 * pose.groove);
            point(
              arm,
              upper,
              x + sign * 0.45 * lift,
              -1 + 1.7 * lift,
              -0.15 - 0.43 * sign * pose.swing,
            );
            point(
              arm.forearm,
              lower,
              x * 0.48,
              -1 + 2.23 * lift,
              0.19 - 0.34 * sign * pose.swing + 0.33 * pose.groove,
            );
            if (pose.squat && knee) {
              const H = hero.height,
                S = position(bone),
                target = position(knee).add(
                  new Vector3(
                    sign * 0.009,
                    0.057 + 0.019 * pose.clearance,
                    0.026,
                  ).multiplyScalar(H),
                );
              const line = target.sub(S),
                d = Math.min(l1 + l2 - 0.0001, line.length());
              line.normalize();
              const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
              const pole = new Vector3(sign, 0, -0.25);
              const u = line
                .clone()
                .multiplyScalar(along)
                .addScaledVector(
                  pole.addScaledVector(line, -pole.dot(line)).normalize(),
                  Math.sqrt(Math.max(0, l1 * l1 - along * along)),
                );
              const f = line.multiplyScalar(d).sub(u);
              function aim(b, rest, from, dest) {
                const q = new Quaternion()
                  .setFromUnitVectors(from, dest.normalize())
                  .multiply(rest);
                setWorldRotation(b, rotation(b).slerp(q, pose.squat));
              }
              aim(bone, arm.rest, upper, u);
              aim(elbow, arm.forearm.rest, lower, f);
              aim(
                hand,
                handRest,
                lower,
                new Vector3(-sign * 0.15, -0.77, 0.63),
              );
            }
            return;
          }
          if (pose.steps) {
            const swing = -sign * 0.31 * pose.swing;
            point(
              arm,
              upper,
              sign * (0.17 + 0.36 * pose.clearance),
              -1,
              swing - 0.13,
            );
            point(
              arm.forearm,
              lower,
              sign * (0.018 + 0.12 * pose.clearance),
              -1,
              swing + 0.19,
            );
            return;
          }
          // Reach forward for balance, leaving the elbows soft and clear
          // of the knees even at the bottom of the squat.
          point(
            arm,
            upper,
            0.37 * sign,
            -0.77 + 0.24 * pose.clearance,
            0.5 + sign * pose.yaw,
          );
          point(arm.forearm, lower, -0.47 * sign, 0.09 + pose.roll * sign, 1);
        };
      }
      return arm;
    });
  return {
    apply({ root: offset, air, offsets, pose, stride }) {
      root.position.copy(origin).add(offset);
      if (stride) torso(stride);
      root.position.y -= Math.max(
        0,
        ...legs.map((limb, i) =>
          limb.correction(offset, air, stride?.steps[i]),
        ),
      );
      if (pose) torso(pose);
      if (lap !== undefined)
        hero.drape.morphTargetInfluences[lap] = pose
          ? pose.down * pose.depth
          : (stride?.squat ?? 0);
      legs.forEach((limb, i) =>
        limb.solve(
          air,
          pose?.turnout ?? stride?.turnout ?? 0,
          stride?.steps[i],
          stride?.tilt[i],
        ),
      );
      const drop = (air - offset.y) / hero.height;
      arms.forEach(({ bone, rest, balance }, i) => {
        if ((pose || stride) && balance)
          return balance(pose ?? stride, i ? -1 : 1);
        const swing = ((offset.x + offsets[5].x) * 1.35) / hero.height;
        const raise =
          (drop * 2.3 + (offsets[5].y / hero.height) * 3) * (i ? -1 : 1);
        setWorldRotation(
          bone,
          new Quaternion()
            .setFromAxisAngle(new Vector3(0, 0, 1), raise + swing)
            .multiply(rest),
        );
      });
      clearLimbs(fit, hero.height, undefined, { pinHands: !!stride?.squat });
    },
    reset() {
      root.position.copy(origin);
      for (const limb of legs) limb.reset();
      for (const item of [
        ...chain,
        ...arms,
        ...arms.flatMap((a) => [a.forearm, a.hand]),
      ])
        if (item) item.bone.quaternion.copy(item.local);
      for (const restore of accessories) restore();
      root.updateMatrixWorld(true);
    },
  };
}
