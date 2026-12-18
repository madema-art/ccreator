import { Vector3, MathUtils, Quaternion } from "three";
import { contactProfile } from "./contact-profile.js";
import { joint } from "./pole-rig.js";
import { motionRig } from "./motion-rig.js";
import { motionSurface } from "./motion-surface.js";
import { defaults, simulation } from "./motion-physics.js";

const acts = {
  Greeting: "Smile",
  Conversation: "Laugh",
  "Hands on hips": "Half smile",
  "Sway walk": "Smile",
  "Latin sway": "Half smile",
  "Disco step": "Wink",
  "Body roll": "Air kiss",
  "Turn & shake": "Wink",
  "Fabric caress": "Half smile",
};
export const routines = ["Auto mix", ...Object.keys(acts)];
const social = [
  "Greeting",
  "Conversation",
  "Sway walk",
  "Hands on hips",
  "Disco step",
  "Conversation",
  "Latin sway",
];
const playful = [
  "Hands on hips",
  "Sway walk",
  "Latin sway",
  "Fabric caress",
  "Turn & shake",
  "Body roll",
  "Disco step",
];
const mix = [
  "Greeting",
  "Conversation",
  "Hands on hips",
  "Sway walk",
  "Latin sway",
  "Fabric caress",
  "Disco step",
  "Body roll",
  "Turn & shake",
];
const quiet = ["Conversation", "Hands on hips", "Greeting", "Sway walk"];
const ease = MathUtils.smootherstep;
const { sin, cos, PI } = Math;
const v = (x, y, z) => new Vector3(x, y, z);
const up = v(0, 1, 0);
const pos = (b) => b.getWorldPosition(v());
const rotation = (b) => b.getWorldQuaternion(new Quaternion());
function aim(bone, from, to, rest, alpha) {
  const q = new Quaternion()
    .setFromUnitVectors(from, to.normalize())
    .multiply(rest);
  bone.quaternion.slerp(rotation(bone.parent).invert().multiply(q), alpha);
}
function arm(root, side) {
  const [a, b, w, finger] = ["Arm", "ForeArm", "Hand", "HandMiddle1"].map((n) =>
    root.getObjectByName(side + n),
  );
  if (!a || !b || !w) return;
  const upper = pos(b).sub(pos(a)),
    lower = pos(w).sub(pos(b));
  const l = upper.length(),
    r = lower.length();
  upper.normalize();
  lower.normalize();
  const hand = finger && pos(finger).sub(pos(w)).normalize();
  const [qa, qb, qw] = [a, b, w].map(rotation),
    rest = w.quaternion.clone();
  return {
    reset() {
      w.quaternion.copy(rest);
    },
    reach(goal, hint, direction, alpha) {
      const [u, d] = joint(pos(a), goal, hint, l, r);
      aim(a, upper, u, qa, alpha);
      aim(b, lower, d, qb, alpha);
      if (hand) aim(w, hand, direction, qw, alpha);
    },
  };
}
// Each phrase ends on the same two foot marks. Advance only the swinging
// foot between strikes, including on the return trip and the pivot.
function footprints(u, feet, path, turn, angles) {
  const strike = Math.floor(u),
    f = u - strike;
  const smooth = ease(f, 0, 1);
  return feet.map((foot, i) => {
    const moving = strike % 2 === i;
    const last = Math.max(0, strike - (moving ? 1 : 0));
    const prev = path[last],
      next = moving ? (path[strike + 1] ?? prev) : prev;
    const travel = MathUtils.lerp(prev, next, smooth);
    if (angles) angles[i] = travel;
    const step = foot
      .clone()
      .applyAxisAngle(up, turn ? travel : 0)
      .sub(foot);
    if (!turn) step.z += travel;
    if (moving) step.y += 0.041 * sin(PI * f) ** 2;
    return step;
  });
}
const walk = [0, 0.115, 0.225, 0.225, 0.112, 0, -0.1, -0.1, 0, 0];
const pivot = [0, 0.25, 0.5, 0.75, 1, 1].map((n) => n * PI);
export function actFrame(t, s, dressed, feet) {
  t = Math.max(0, t);
  const index = Math.floor(t / 6),
    time = t % 6;
  const bold = s.personality === "Seductress";
  const list = bold
    ? playful
    : ["Friendly + flirty", "Playful", "Dramatic"].includes(s.personality)
      ? mix
      : ["Reserved", "Shy", "Sophisticated", "Relaxed"].includes(s.personality)
        ? quiet
        : social;
  let name = s.routine === "Auto mix" ? list[index % list.length] : s.routine;
  if (!dressed && name === "Fabric caress") name = "Hands on hips";
  const side = index % 2 ? -1 : 1;
  const beat = time * PI,
    env = ease(time, 0, 0.65) * (1 - ease(time, 5.22, 6));
  const hips = (s.hips / 100) * (bold ? 1.22 : list === quiet ? 0.58 : 1);
  let x = 0.023 * sin(beat * 0.54),
    y = -0.009,
    z = 0,
    swing = 0,
    lean = 0.026,
    pitch = 0,
    yaw = 0.096 * sin(beat * 0.53),
    roll = 0.06 * sin(beat * 0.54),
    turn = 0;
  let steps = [v(), v()];
  const angles = [0, 0];
  if (name === "Sway walk") {
    const u = MathUtils.clamp(((time - 0.35) * 9) / 5.3, 0, 9);
    steps = footprints(u, feet, walk, false);
    z = (steps[0].z + steps[1].z) / 2;
    x = -0.034 * sin(u * PI);
    y = -0.024 + 0.009 * sin(u * PI) ** 2;
    roll = 0.123 * sin(u * PI);
    yaw = 0.155 * cos(u * PI);
    swing = -cos(u * PI);
    lean = 0.068;
  } else if (name === "Turn & shake") {
    const u = MathUtils.clamp(
      ((Math.min(time, 6 - time) - 0.15) * 5) / 1.65,
      0,
      5,
    );
    turn = PI * ease(u, 0, 5);
    steps = footprints(u, feet, pivot, true, angles).map((step, i) =>
      step.add(feet[i]).applyAxisAngle(up, -turn).sub(feet[i]),
    );
    const bend = ease(time, 1.66, 2.55) * (1 - ease(time, 3.72, 4.32));
    const shake =
      ease(time, 2.23, 2.72) * (1 - ease(time, 3.62, 4.05)) * sin(beat * 5);
    x = 0.037 * shake;
    y = -0.028 - 0.062 * bend + 0.012 * shake;
    z = -0.072 * bend;
    lean = 0.78 * bend;
    pitch = 0.45 * bend;
    roll = 0.18 * shake;
    yaw = 0.16 * shake;
  } else if (name === "Hands on hips") {
    x = 0.043 * side * sin(beat * 0.28);
    roll = x * 3.4;
    yaw = 0.24 * side * sin(beat * 0.31);
  } else if (name === "Body roll") {
    lean = 0.08 + 0.23 * sin(beat);
    pitch = 0.16 * sin(beat - 1.27);
    z = 0.043 * cos(beat) * env;
    y = -0.043 + 0.026 * sin(beat);
    yaw = 0.115 * sin(beat * 0.5);
  } else if (name === "Disco step" || name === "Latin sway") {
    const disco = name === "Disco step",
      a = beat * (disco ? 1 : 1.34);
    x = 0.054 * sin(a);
    y = -0.033 + 0.021 * cos(a * 2);
    roll = 0.18 * sin(a + 0.32);
    yaw = 0.24 * cos(a);
    swing = 0.54 * sin(a);
    pitch = 0.08 * sin(2 * a);
    if (disco)
      steps = steps.map((p, i) => {
        const sign = i ? -1 : 1;
        const tap = Math.max(0, -sign * sin(a)) ** 2;
        return p.set(
          sign * 0.064 * tap * env,
          0.076 * tap * (1 - tap) * env,
          0,
        );
      });
  }
  return {
    name,
    side,
    time,
    turn,
    angles,
    env,
    steps,
    chat: ["Greeting", "Conversation"].includes(name),
    cueMood: acts[name],
    root: v(x * hips * env, y * env, z),
    lean: lean * env,
    pitch: pitch * env,
    yaw: yaw * env * hips,
    roll: roll * env * hips,
    swing: swing * env,
  };
}
function gesture(frame, sign, limb, core, h, s) {
  if (!limb) return;
  limb.reset();
  const { name, side, time, env } = frame;
  const active = sign === side,
    beat = time * PI;
  const chest = name === "Fabric caress";
  const section = core?.[chest ? 2 : 0];
  if (!section) return;
  const { bone, left, right, radius } = section;
  bone.updateWorldMatrix(true, false);
  const center = left.clone().lerp(right, 0.5).applyMatrix4(bone.matrixWorld);
  const width = (left.distanceTo(right) * 0.5 + radius) / h;
  // Clothing can remove the side of the hip from the skin stream.
  // Use both sections for breadth and keep the wrist on the turning waist.
  const waist = core[1],
    span = Math.max(
      width,
      (waist.left.distanceTo(waist.right) * 0.5 + waist.radius) / h,
      0.105,
    );
  const turn = new Quaternion().setFromAxisAngle(up, frame.yaw);
  let offset = v(
      sign * (span + 0.017),
      0.065 + sign * frame.roll * span,
      0.032,
    ).applyQuaternion(turn),
    dir = v(-0.2 * sign, -0.85, 0.71).applyQuaternion(turn),
    hint = v(sign, -0.35, -0.68);
  let amount = env;
  if (chest) {
    const a = beat * 0.86 + sign * 0.5;
    offset = v(
      sign * (Math.max(0.071, width * 0.81) + 0.009 * cos(a)),
      -0.032 + 0.014 * sin(a),
      radius / h + 0.017,
    );
    dir = v(-sign * (0.43 + 0.12 * sin(a)), 1, -0.12);
    offset.applyAxisAngle(up, -frame.yaw * 0.44);
    hint.set(sign * 0.58, -1, 0.05);
  } else if (name === "Greeting" && active) {
    offset = v(sign * (0.205 + 0.039 * sin(beat * 3)), 0.327, 0.115);
    dir = v(sign * 0.61 * sin(beat * 3 + 0.61), 1, 0.12);
  } else if (name === "Conversation") {
    amount *= 0.65 + 0.35 * sign * sin(beat * 0.88);
    offset = v(sign * 0.151, 0.158 + 0.058 * sign * sin(beat * 0.88), 0.247);
    dir = v(sign * 0.23, 0.55 * cos(beat), 1);
    hint.z = 0.03;
  } else if (name === "Disco step" && active) {
    offset = v(
      sign * (0.2 + 0.084 * sin(beat)),
      0.323 + 0.106 * cos(beat * 2),
      0.124,
    );
    dir = v(sign * 0.43, 1, 0.27);
  } else if (name === "Latin sway" && active) {
    offset = v(sign * 0.236, 0.213 + 0.062 * sin(beat), 0.14);
    dir = v(sign, 0.42 * cos(beat), 0.31);
  } else if (
    name === "Sway walk" ||
    name === "Turn & shake" ||
    (name === "Body roll" && !active)
  )
    return;
  limb.reach(
    center.addScaledVector(offset, h),
    hint,
    dir,
    (amount * s.gesture) / 100,
  );
}
export function stageShow(hero, data, s) {
  const root = hero.scene,
    h = hero.height,
    q = root.quaternion.clone();
  hero.pose(0);
  root.updateMatrixWorld(true);
  const fit = contactProfile(hero),
    rig = motionRig(hero);
  const arms = ["Left", "Right"].map((side) => arm(root, side));
  const ankles = ["LeftFoot", "RightFoot"].map((n) => root.getObjectByName(n));
  const feet = ankles.map((b) =>
    pos(b)
      .sub(root.position)
      .multiplyScalar(1 / h),
  );
  const sample = (t) => actFrame(t, s, hero.liveDressed, feet);
  const physics = simulation(
    {
      ...data,
      stance: 0,
      height: h,
      chestSupport: hero.chestSupport,
      freeChest: !!hero.suit,
    },
    defaults,
    (time, out) => out.copy(sample(time).root).multiplyScalar(h),
  );
  const surface = motionSurface(hero, physics.offsets);
  return {
    advance(dt) {
      physics.advance((dt * s.pace) / 100);
      const frame = sample(physics.time);
      root.quaternion.copy(q);
      rig.apply({
        root: physics.root,
        air: 0,
        offsets: physics.offsets,
        stride: {
          ...frame,
          steps: frame.steps.map((p) => p.multiplyScalar(h)),
          tilt: [0, 0],
          down: 1,
          clearance: MathUtils.smoothstep(data.weight ?? 0.5, 0.62, 1.7),
        },
      });
      arms.forEach((a, i) => gesture(frame, i ? -1 : 1, a, fit?.core, h, s));
      if (frame.turn) {
        ankles.forEach((bone, i) => {
          const heading = new Quaternion().setFromAxisAngle(
            up,
            frame.angles[i] - frame.turn,
          );
          bone.quaternion.copy(
            rotation(bone.parent)
              .invert()
              .multiply(heading)
              .multiply(rotation(bone)),
          );
        });
        // Look into the pivot before the shoulders follow.
        const glance =
          ease(frame.time, 0.26, 1.1) * (1 - ease(frame.time, 1.65, 2.48)) -
          ease(frame.time, 3.68, 4.38) * (1 - ease(frame.time, 4.73, 5.69));
        root.getObjectByName("Head")?.rotateY(0.55 * glance);
        root.getObjectByName("Neck")?.rotateY(0.24 * glance);
      }
      root.rotateY(frame.turn);
      root.updateMatrixWorld(true);
      surface.setMotion(physics);
      return {
        name: frame.name,
        cueMood: frame.cueMood,
        cueTime: physics.time,
        chat: frame.chat,
      };
    },
    reset() {
      root.quaternion.copy(q);
      arms.forEach((a) => a?.reset());
      rig.reset();
      surface.dispose();
      hero.pose(data.stance ?? 0);
    },
  };
}
