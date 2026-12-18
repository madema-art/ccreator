import { MathUtils } from "three";

export const idleMorphs = [
  "eyeBlinkLeft",
  "eyeBlinkRight",
  "mouthSmile",
  "browInnerUp",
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
export function withLife(hero, time, draw) {
  const f = lifeFrame(time);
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
    for (const side of ["Left", "Right"]) {
      const eye = root.getObjectByName(side + "Eye");
      if (!eye) continue;
      remember(eye);
      eye.rotateY(f.lookX);
      eye.rotateX(f.lookY);
    }
    const weights = [f.blink, f.blink, f.smile, f.brow];
    root.traverse((m) => {
      if (!m.morphTargetDictionary || !m.morphTargetInfluences) return;
      const values = m.morphTargetInfluences;
      idleMorphs.forEach((key, i) => {
        const index = m.morphTargetDictionary[key];
        if (index == null) return;
        const base = values[index];
        values[index] = base + (1 - base) * weights[i];
        undo.push(() => {
          values[index] = base;
        });
      });
    });
    return draw();
  } finally {
    for (const restore of undo) restore();
    root.updateMatrixWorld(true);
  }
}
