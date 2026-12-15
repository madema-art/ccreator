import { wear } from "./intimates.js";
import { Quaternion, Vector3 } from "three";

// Pose the existing rig in the viewport only. Keep the animation bind pose
// intact for export, and counter-rotate each ankle to preserve shoe pitch.
export function stanceRig(hero) {
  const sides = ["Left", "Right"]
    .map((side, i) => {
      const thigh = hero.scene.getObjectByName(side + "UpLeg");
      const ankle = hero.scene.getObjectByName(side + "Foot");
      if (!thigh || !ankle) return;
      return {
        thigh,
        ankle,
        sign: i ? -1 : 1,
        hipRest: thigh.quaternion.clone(),
        footRest: ankle.quaternion.clone(),
      };
    })
    .filter(Boolean);
  const floor = hero.scene.position.y;
  let last = 0;
  return (amount = 0) => {
    if (last === amount) return;
    last = amount;
    if (hero.drape) hero.drape.morphTargetInfluences[0] = amount;
    hero.scene.position.y = floor;
    let drop = 0;
    for (const { thigh, ankle, sign, hipRest, footRest } of sides) {
      thigh.quaternion.copy(hipRest);
      ankle.quaternion.copy(footRest);
      if (!amount) continue;
      const original = ankle.getWorldPosition(new Vector3());
      const level = ankle.getWorldQuaternion(new Quaternion());
      const parent = thigh.parent.getWorldQuaternion(new Quaternion());
      const spin = new Quaternion().setFromAxisAngle(
        new Vector3(0, 0, 1),
        amount * sign * 0.51,
      );
      thigh.quaternion.premultiply(
        parent.clone().invert().multiply(spin).multiply(parent),
      );
      ankle.quaternion.copy(
        ankle.parent
          .getWorldQuaternion(new Quaternion())
          .invert()
          .multiply(level),
      );
      drop += ankle.getWorldPosition(new Vector3()).y - original.y;
    }
    hero.scene.position.y -= drop / (sides.length || 1);
    hero.scene.updateMatrixWorld(true);
    hero.scene.traverse((o) => {
      if (o.skeleton) o.skeleton.update();
    });
    hero.poseSkin?.(amount);
    hero.poseBrief?.(amount);
  };
}

export const pelvisFields = [
  "Pelvic contour",
  "Mons fullness",
  "Mons width",
  "Mons projection",
  "Pelvic softness",
  "Upper inner thighs",
  "Inner thigh crease",
];
export function pelvisPanel(
  { root, el, control, button, change },
  data,
  focus,
) {
  const row = el(root, "div", null, "chips");
  for (const [name, width] of [
    ["Rest", 0],
    ["Open", 0.55],
    ["Wide", 1],
  ]) {
    button(
      row,
      name,
      () =>
        change(() => {
          data.stance = width;
        }),
      data.stance === width,
    );
  }
  function inspect(mode) {
    if ((data.stance ?? 0) < 0.5) change(() => (data.stance = 0.82));
    focus(mode);
  }
  button(row, "Inspect fit", () => inspect("pelvis"));
  const views = el(root, "div", null, "chips");
  button(views, "Underside", () => inspect("underside"));
  button(
    views,
    "Minimal brief",
    () => change(() => wear(data, ["minimal"])),
    data.layers?.lingerie?.brief === "minimal",
  );
  control(root, data, "stance", "Stance width", 0).addEventListener(
    "input",
    () =>
      row
        .querySelectorAll("button")
        .forEach((b) => b.removeAttribute("aria-pressed")),
  );
  el(root, "p", "Preview pose only. GLB exports keep the neutral rig.");
  el(root, "h3", "Underwear fit");
  control(root, data, "gusset", "Gusset width");
  el(root, "h3", "Pelvis & upper thighs");
  for (const k of pelvisFields) control(root, data.tissue, k, k);
}
