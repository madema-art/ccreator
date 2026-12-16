import { Vector3, Quaternion } from "three";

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
    correction(offset, lift) {
      const dx = a.x + offset.x - c.x,
        dz = a.z + offset.z - c.z;
      return (
        a.y +
        offset.y -
        c.y -
        lift -
        Math.sqrt(Math.max(0, (l1 + l2) ** 2 - dx * dx - dz * dz))
      );
    },
    solve(lift) {
      const start = position(hip),
        end = c.clone();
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
      const direction = pole
        .clone()
        .lerp(forward, amount * amount * (3 - 2 * amount));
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
      setWorldRotation(foot, base[2]);
    },
    reset() {
      [hip, knee, foot].forEach((bone, i) => bone.quaternion.copy(rest[i]));
    },
  };
}

export function motionRig(hero) {
  const root = hero.scene,
    origin = root.position.clone();
  const legs = ["Left", "Right"].map((s) => leg(root, s)).filter(Boolean);
  const arms = ["LeftArm", "RightArm"]
    .map((s) => root.getObjectByName(s))
    .filter(Boolean)
    .map((bone) => ({
      bone,
      rest: rotation(bone),
      local: bone.quaternion.clone(),
    }));
  return {
    apply({ root: offset, air, offsets }) {
      root.position.copy(origin).add(offset);
      root.position.y -= Math.max(
        0,
        ...legs.map((limb) => limb.correction(offset, air)),
      );
      for (const limb of legs) limb.solve(air);
      const drop = (air - offset.y) / hero.height;
      arms.forEach(({ bone, rest }, i) => {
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
    },
    reset() {
      root.position.copy(origin);
      for (const limb of legs) limb.reset();
      for (const arm of arms) arm.bone.quaternion.copy(arm.local);
      root.updateMatrixWorld(true);
    },
  };
}
