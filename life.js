import {
  performanceFrame,
  expressionKeys,
  temperaments,
} from "./performance.js";
import { MathUtils, Vector3, Quaternion } from "three";

export const idleMorphs = [
  ...new Set(["eyeBlinkLeft", "eyeBlinkRight", ...expressionKeys]),
];
const fixations = [
  [0, 0, 0],
  [1.7, 0.071, 0.021],
  [2.3, 0.049, 0.013],
  [4.6, -0.09, -0.035],
  [6.2, -0.015, 0],
  [8.8, 0.025, -0.067],
  [9.7, 0, 0.014],
  [12.6, -0.052, 0.018],
  [14, 0, 0],
];
export function lifeFrame(seconds) {
  const t = seconds % 17.6;
  let blink = 0;
  for (const start of [1.65, 5.83, 6.13, 11.11, 14.42]) {
    const u = t - start;
    blink = Math.max(
      blink,
      MathUtils.smoothstep(u, 0, 0.073) *
        (1 - MathUtils.smoothstep(u, 0.098, 0.209)),
    );
  }
  const gaze = seconds % 15.3;
  const i = fixations.findLastIndex(([start]) => start <= gaze);
  const [start, x, y] = fixations[i],
    [, px, py] = fixations[Math.max(0, i - 1)];
  const u = MathUtils.smootherstep(gaze - start, 0, 0.12);
  return {
    blink,
    lookX: MathUtils.lerp(px, x, u),
    lookY: MathUtils.lerp(py, y, u),
    breath: Math.sin(1.51 * seconds + 0.27 * Math.sin(0.71 * seconds)),
    shift: 0.7 * Math.sin(0.87 * seconds) + 0.3 * Math.sin(1.28 * seconds),
    smile: 0.048 * (1 + Math.sin(0.95 * seconds)) * 0.5,
    brow: 0.064 * Math.max(0, Math.sin(1.19 * seconds)) ** 3,
  };
}

// Layer on the current pose for this draw alone. Keep the clavicles and
// neck in world space so contacts, the head and accessories stay registered.
export function withLife(hero, time, draw, settings, camera, effort = 0) {
  const t = settings ? time * temperaments[settings.personality][0] : time;
  const f = settings
    ? performanceFrame(
        settings,
        t,
        lifeFrame(t),
        lifeFrame(Math.max(0, t - 0.016)),
        effort,
      )
    : lifeFrame(t);
  const root = hero.scene,
    undo = [];
  function remember(bone) {
    const p = bone.position.clone(),
      q = bone.quaternion.clone();
    undo.push(() => {
      bone.position.copy(p);
      bone.quaternion.copy(q);
    });
  }
  try {
    const spine = root.getObjectByName("Spine1");
    if (spine) {
      const anchors = ["Neck", "LeftShoulder", "RightShoulder"]
        .map(
          (name) =>
            root.getObjectByName(name) ??
            root.getObjectByName(name.replace("Shoulder", "Arm")),
        )
        .filter(Boolean);
      const world = anchors.map((b) => {
        remember(b);
        b.updateWorldMatrix(true, false);
        return b.matrixWorld.clone();
      });
      remember(spine);
      spine.translateY(0.0018 * hero.height * f.breath);
      spine.translateZ(0.0021 * hero.height * f.breath);
      spine.translateX(0.0027 * hero.height * f.shift);
      spine.rotateZ(0.009 * f.shift);
      spine.rotateX(-0.006 * f.breath);
      anchors.forEach((b, i) => {
        b.parent.updateWorldMatrix(true, false);
        const local = b.parent.matrixWorld.clone().invert().multiply(world[i]);
        local.decompose(b.position, b.quaternion, b.scale.clone());
      });
    }
    const head = root.getObjectByName("Head");
    if (head && settings && (f.nod || f.tilt)) {
      // Playback already attaches rigid accessories. In the editor apply
      // the same head transform temporarily and restore their parent.
      for (const mesh of [hero.salon, ...(hero.finery || [])]) {
        if (mesh?.parent !== root) continue;
        const anchor =
          mesh.userData.joint === "Neck" ? root.getObjectByName("Neck") : head;
        if (!anchor) continue;
        mesh.updateMatrix();
        const local = mesh.matrix.clone();
        anchor.attach(mesh);
        undo.push(() => {
          root.add(mesh);
          local.decompose(mesh.position, mesh.quaternion, mesh.scale);
        });
      }
      remember(head);
      head.rotateX(f.nod);
      head.rotateZ(f.tilt);
      const neck = root.getObjectByName("Neck");
      if (neck && spine) neck.translateY(0.0015 * hero.height * f.swallow);
    }
    for (const side of ["Left", "Right"]) {
      const eye = root.getObjectByName(side + "Eye");
      if (!eye) continue;
      remember(eye);
      let x = f.lookX,
        y = f.lookY;
      if (camera && settings?.attention && head) {
        const dir = camera.position
          .clone()
          .sub(eye.getWorldPosition(new Vector3()))
          .normalize()
          .applyQuaternion(head.getWorldQuaternion(new Quaternion()).invert());
        // Always relax back to neutral when the viewer moves behind the head.
        const gain =
          (settings.attention / 100) * MathUtils.smoothstep(dir.z, 0.18, 0.8);
        x =
          x * (1 - 0.87 * gain) +
          gain * MathUtils.clamp(Math.atan2(dir.x, dir.z), -0.43, 0.43);
        y =
          y * (1 - 0.87 * gain) -
          gain *
            MathUtils.clamp(
              Math.asin(MathUtils.clamp(dir.y, -1, 1)),
              -0.29,
              0.29,
            );
      }
      eye.rotateY(x);
      eye.rotateX(y);
    }
    const weights = f.values ?? {
      eyeBlinkLeft: f.blink,
      eyeBlinkRight: f.blink,
      mouthSmile: f.smile,
      browInnerUp: f.brow,
    };
    root.traverse((m) => {
      if (!m.morphTargetDictionary || !m.morphTargetInfluences) return;
      const values = m.morphTargetInfluences;
      idleMorphs.forEach((key) => {
        const index = m.morphTargetDictionary[key];
        const relax = f.blend?.[key] ?? 0;
        if (index == null || (!weights[key] && !relax)) return;
        const base = values[index];
        const rest = base * (1 - relax);
        values[index] = rest + (1 - rest) * (weights[key] ?? 0);
        undo.push(() => {
          values[index] = base;
        });
      });
    });
    return draw(f);
  } finally {
    for (const restore of undo) restore();
    root.updateMatrixWorld(true);
  }
}
