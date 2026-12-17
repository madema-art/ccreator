import { Vector2, Euler, MathUtils, Quaternion, Vector3 } from "three";
import { motionSurface } from "./motion-surface.js";
import { simulation, defaults as springDefaults } from "./motion-physics.js";
import { clearLimbs, contactProfile } from "./contact-profile.js";
import { motionRig } from "./motion-rig.js";

const v = (...a) => new Vector3(...a);
const pos = (b) => b.getWorldPosition(v());
const rot = (b) => b.getWorldQuaternion(new Quaternion());
const turn = (x = 0, y = 0, z = 0) =>
  new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
function orient(b, q) {
  b.quaternion.copy(rot(b.parent).invert().multiply(q));
}

// Absolute pitches along the spine avoid compounding rotations at the neck.
function torso(rig, pitches, yaws = [], rolls = []) {
  const base = rig.bones.map(rot);
  const angles = pitches.map((x, i) => turn(x, yaws[i], rolls[i]));
  rig.bones.forEach((bone, i) =>
    orient(bone, angles[i].clone().multiply(base[i])),
  );
  return [angles[0], angles[3]];
}

// A continuous weight transfer with a second, faster settling beat. The
// same sample drives the joint targets and the fixed-step inertia solver.
export function poseDrive(id, height, time, out) {
  const phase = time * Math.PI * 1.48;
  const sway = Math.sin(phase);
  const dip = (1 - Math.cos(2 * phase)) * 0.5;
  const breath = Math.sin(phase * 0.5);
  if (id === "four")
    return out
      .set(0.009 * sway, -0.006 * dip, 0.024 * sway)
      .multiplyScalar(height);
  if (id === "back")
    return out
      .set(0.013 * sway, -0.012 * dip, 0.009 * breath)
      .multiplyScalar(height);
  return out
    .set((id === "hip" ? 0.024 : 0.017) * sway, -0.022 * dip, 0.008 * breath)
    .multiplyScalar(height);
}

function recline({ rig, h, size, stance, move, fit }) {
  const rock = move.x / (0.013 * h),
    curl = move.y / h;
  const [hips, chest] = torso(
    rig,
    [
      -1.73 + curl * 4,
      -1.66,
      -1.58,
      -1.51 - curl * 3,
      -1.35 - curl * 4,
      -1.22 - curl * 4,
    ],
    [rock * 0.051, rock * 0.022, 0, -rock * 0.024],
  );
  rig.legs.forEach((leg, i) => {
    const s = leg.sign;
    leg.direct(
      v(
        s * (0.83 + 0.45 * size + 0.28 * stance) + 0.125 * rock,
        1,
        -0.55 + 0.22 * size + 10 * curl,
      ),
      v(-s * 0.32, 0.48, 1),
      hips,
      turn(-1.04, s * 0.25),
    );
  });
  // A swivel about the ankle can shift a knee several centimetres.
  // Resolve it before targeting the hands, including during the rock.
  clearLimbs(fit, h, null, { region: "legs" });
  rig.legs.forEach((leg, i) => {
    const s = leg.sign;
    // Place the wrist outside the measured knee. The wrist target has to
    // be reachable or IK straightens the elbow and buries the fingers.
    const knee = pos(leg.b);
    const arm = rig.arms[i];
    const radius = fit
      ? 0.42 * fit.radii[2 * i] + 0.48 * fit.radii[2 * i + 1]
      : h * (0.04 + 0.023 * size);
    const reach = pos(arm.a).sub(knee).normalize();
    const outer = v(s, 0.38, -0.24).normalize();
    const grip = knee.clone().addScaledVector(outer, radius + 0.003 * h);
    const excess = grip.distanceTo(pos(arm.a)) - 0.98 * (arm.l + arm.r);
    grip.addScaledVector(reach, Math.max(0, excess) + 0.002 * h);
    arm.solve(grip, v(s, -0.6, -0.24), chest);
    rig.arms[i].grip?.point(v(-0.36 * s, 0.22, 1), v(-s, 1, -0.25));
  });
}
function tabletop({ rig, h, size, stance, move, scene, anchors }) {
  scene.position.add(move);
  const rock = move.z / h;
  const [hips, chest] = torso(rig, [
    1.83 + rock * 2,
    1.61 + rock,
    1.45,
    1.41 - rock,
    1.12,
    0.82 - rock * 2,
  ]);
  rig.legs.forEach((leg, i) => {
    const s = leg.sign;
    // Aim at fixed knee and hand contacts, even as the pelvis rocks.
    const toward = anchors[i]
      ? anchors[i].knee.clone().sub(pos(leg.a))
      : v(s * (0.34 + 0.31 * size + 0.3 * stance), -1, 0.13);
    leg.direct(toward, v(-s * 0.21, 0.025, -1), hips, turn(2.66, s * 0.16));
    const arm = rig.arms[i],
      wrist = pos(arm.a).addScaledVector(v(s * 0.039, 0, 0.073), h);
    wrist.y = pos(leg.b).y - h * (0.022 + 0.015 * size);
    anchors[i] ??= { knee: pos(leg.b), wrist };
    arm.solve(anchors[i].wrist, v(s * 0.54, 0, -1), chest);
    // Turn the fingers along the floor rather than into it.
    arm.grip?.point(v(0.13 * s, -0.12, 1), v(-s, 0, 0));
  });
}
function standing({ rig, h, size, scene, move, stance }, mode) {
  const hip = mode === "hip";
  const feet = rig.legs.map(({ c, sign: s }) =>
    pos(c).addScaledVector(
      hip
        ? s < 0
          ? v(-0.098, 0, 0.118)
          : v(-0.044, 0, 0)
        : v(
            s *
              (mode === "wide"
                ? 0.15 + 0.035 * size + 0.058 * stance
                : 0.034 + 0.068 * stance),
            0,
            0,
          ),
      h,
    ),
  );
  const lean = move.x / h;
  scene.position.x += move.x;
  scene.position.z += move.z;
  const [hips, chest] = hip
    ? torso(
        rig,
        [-0.12, -0.04, 0.04, 0.02, -0.06, 0.01],
        [0.25, 0.17, 0.05, -0.14, -0.13, 0.04],
        [
          0.141 + 3 * lean,
          0.076 + lean,
          -0.045,
          -0.108 - 2 * lean,
          -0.056,
          0.09,
        ],
      )
    : torso(
        rig,
        [0, 0, 0, -move.y / h, 0, 0],
        [],
        [2 * lean, lean, 0, -2 * lean, -lean, 0],
      );
  // Lower the pelvis until both heels can reach the ground.
  scene.position.y += Math.min(
    ...rig.legs.map(({ a, l, r }, i) => {
      const delta = feet[i].clone().sub(pos(a));
      return (
        delta.y +
        Math.sqrt(Math.max(0, (l + r) ** 2 - delta.x ** 2 - delta.z ** 2))
      );
    }),
  );
  scene.position.y += move.y;
  rig.legs.forEach((leg, i) => {
    const s = leg.sign;
    leg.solve(
      feet[i],
      v(s * 0.4, 0, 1),
      hips,
      turn(0, s * (hip && s > 0 ? 0.06 : 0.27)),
    );
    const arm = rig.arms[i];
    if (hip && s > 0) {
      const waist = pos(rig.bones[1]).addScaledVector(
        v(0.135 + 0.092 * size, 0.009, 0.048),
        h,
      );
      arm.solve(waist, v(1, 0.15, -0.34), chest);
      arm.grip?.point(v(-0.05, -0.66, 1), v(0, 1, 0.6));
    } else if (mode === "reach")
      arm.direct(v(s * 0.49, 1, 0.17), v(-s * 0.13, 1, 0.14), chest);
    else
      arm.direct(
        v(s * (0.35 + 0.48 * size), -1, -0.09),
        v(s * 0.11, -1, 0.34),
        chest,
      );
  });
}

// Inventory entries pair a reusable rig operation with a starting camera
// and a small silhouette. No pose is part of the editable character data.
export const poses = [
  {
    id: "rest",
    title: "Editor stance",
    path: "M32 15V30L25 44M32 30L39 44M17 26L32 17L47 26",
    head: [32, 8],
  },
  {
    id: "back",
    title: "Knees up",
    path: "M4 41H60M16 34L37 36L26 15L46 9L50 5M37 36L39 16L55 24L59 21M18 34L16 21L31 14M19 34L27 25L42 17",
    head: [9, 33],
    view: [0.62, 1, 1.13],
    apply: recline,
  },
  {
    id: "four",
    title: "All fours",
    path: "M4 42H60M46 19Q34 21 19 13L23 39H6M19 13L29 34H14M46 19L43 39H50M46 19L54 34H59",
    head: [54, 15],
    view: [1, 0.32, -0.68],
    apply: tabletop,
  },
  ...[
    [
      "hip",
      "Hip pop",
      "M32 15L36 29L34 44M36 29L23 35L28 44M20 32L25 18L38 16L46 23L36 28",
      [30, 8],
      [0.24, 0.03, 1],
    ],
    [
      "wide",
      "Wide stance",
      "M32 15V28L15 44M32 28L49 44M16 27L32 17L48 27",
      [32, 8],
      [0, 0, 1],
    ],
    [
      "reach",
      "Arms up",
      "M32 19V31L26 45M32 31L38 45M19 4L24 19H40L45 4",
      [32, 11],
      [0.32, 0, 1],
    ],
  ].map(([id, title, path, head, view]) => ({
    id,
    title,
    path,
    head,
    view,
    apply: (ctx) => standing(ctx, id),
  })),
];

export function poseModel(hero, pose, data) {
  const { scene, height: h } = hero;
  const stance = data.stance ?? 0;
  hero.pose(0);
  const rig = motionRig(hero, true);
  const size = MathUtils.smoothstep(data.weight ?? 0.5, 0.58, 1.85);
  const offsets = Array.from({ length: 8 }, () => v());
  const fit = contactProfile(hero);
  const surface = motionSurface(hero, offsets, {
    anchor: !!hero.apron?.apronFit,
  });
  const reset = () => {
    surface.dispose();
    rig.reset();
    hero.poseSkin?.(0);
    hero.poseBrief?.(0);
    hero.pose(stance);
  };
  const origin = scene.position.clone();
  const bind = rig.bones.map((b) => b.matrixWorld.clone().invert());
  const rest = [];
  scene.traverse((b) => {
    if (b.isBone) rest.push([b, b.quaternion.clone()]);
  });
  try {
    const options = { ...springDefaults };
    const physics = simulation(
      {
        ...data,
        height: h,
        chestSupport: hero.chestSupport,
        freeChest: !!hero.suit,
      },
      options,
      (time, out) => poseDrive(pose.id, h, time, out),
    );
    const ctx = {
      rig,
      h,
      scene,
      size,
      stance,
      move: physics.root,
      fit,
      anchors: [],
    };
    function place() {
      pose.apply(ctx);
      // Keep the authored wrists and ankles fixed while elbows and
      // knees swivel away from the torso, including on animated frames.
      clearLimbs(fit, h, null, {
        pinHands: true,
        // In tabletop the knees are planted. In recline they were solved first.
        region: pose.id === "back" || pose.id === "four" ? "arms" : "all",
      });
    }
    place();
    scene.updateMatrixWorld(true);
    // Resolve normals and cloth offsets across the spread hip joints.
    scene.traverse((mesh) => mesh.skeleton?.update());
    hero.poseSkin?.(1);
    hero.poseBrief?.(1);
    // Sample the actual skinned silhouette, including thicker builds. Save
    // these points for re-framing after a resize or manual camera move.
    const points = [];
    scene.traverse((mesh) => {
      if (mesh.isBone) points.push(pos(mesh));
      if (mesh.isSkinnedMesh && mesh.material.name === "Skin") {
        const n = mesh.geometry.attributes.position.count;
        for (let i = 0; i < n; i += Math.ceil(n / 2000))
          points.push(mesh.localToWorld(mesh.getVertexPosition(i, v())));
      }
    });
    const floor = Math.min(...points.map((p) => p.y));
    scene.position.y -= floor;
    points.forEach((p) => (p.y -= floor));
    scene.updateMatrixWorld(true);
    surface.setMotion({ offsets, split: v(), apron: new Vector2() });
    // Map camera presets from the standing skeleton onto the posed one.
    const transforms = rig.bones.map((b, i) =>
      b.matrixWorld.clone().multiply(bind[i]),
    );
    function focus(mode, target, direction, distance) {
      const index = mode === "head" ? 5 : mode === "chest" ? 3 : 0;
      // A measured landmark already comes from a posed mesh vertex.
      if (mode !== "mound" || !hero.moundTarget)
        target.add(origin).sub(scene.position).applyMatrix4(transforms[index]);
      direction.transformDirection(transforms[index]);
      return [target, direction, distance];
    }
    // Temporarily return the bones to rest only for synchronous thumbnail
    // draws. The orbit camera and the selected stance never change.
    function portrait(draw) {
      const placed = scene.position.clone();
      const rotations = rest.map(([bone]) => bone.quaternion.clone());
      try {
        scene.position.copy(origin);
        rest.forEach(([bone, q]) => bone.quaternion.copy(q));
        scene.updateMatrixWorld(true);
        return draw();
      } finally {
        scene.position.copy(placed);
        rest.forEach(([bone], i) => bone.quaternion.copy(rotations[i]));
        scene.updateMatrixWorld(true);
      }
    }
    function frame(camera) {
      const dir = v(...pose.view).normalize();
      const right = v(0, 1, 0).cross(dir).normalize();
      const up = dir.clone().cross(right);
      const center = v();
      const ranges = [right, up, dir].map((axis) => {
        const distances = points.map((p) => axis.dot(p));
        const min = Math.min(...distances),
          max = Math.max(...distances);
        center.addScaledVector(axis, (min + max) / 2);
        return max - min;
      });
      const span = Math.max(
        (ranges[0] + 0.09 * h) / camera.aspect,
        ranges[1] + 0.09 * h,
      );
      return [
        center,
        dir,
        ranges[2] / 2 +
          (0.56 * span) / Math.tan(MathUtils.degToRad(camera.fov / 2)),
      ];
    }
    function animate(dt, speed, strength, phase) {
      options.speed = speed;
      options.strength = strength;
      if (phase != null) physics.seek(phase);
      physics.advance(dt);
      scene.position.copy(origin);
      rest.forEach(([bone, q]) => bone.quaternion.copy(q));
      place();
      scene.position.y -= floor;
      scene.updateMatrixWorld(true);
      surface.setMotion(physics);
      return physics.time;
    }
    return { reset, frame, focus, portrait, animate };
  } catch (e) {
    reset();
    throw e;
  }
}
