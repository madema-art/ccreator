import { fanSkirt } from "./open-hem.js";
import { detailDefaults, tissueRegions } from "./mons.js";
import { wear } from "./intimates.js";
import { Quaternion, Vector3 } from "three";

// Ara samples shoe weights near the instep, mixing in the shin. At a
// wide stance that swings the sole away from the counter-rotated foot.
// Redirect only the rigid pieces in the preview. Boot uppers still flex.
// Some primitives share a GLB attribute, so detach it before editing.
export function anchorShoes(scene) {
  const indices = new Map();
  scene.traverse((mesh) => {
    if (
      !mesh.isSkinnedMesh ||
      !/^(Heels?$|Heel soles$|Sneaker |Loafer |Oxford |Sandal |Slide |Flip-flop |Boot soles$|Shoes$)/.test(
        mesh.material.name,
      )
    )
      return;
    const { geometry, skeleton } = mesh;
    const { skinIndex, skinWeight } = geometry.attributes;
    const feet = new Map();
    for (const side of ["Left", "Right"]) {
      const leg = skeleton.bones.findIndex((b) => b.name === side + "Leg");
      const foot = skeleton.bones.findIndex((b) => b.name === side + "Foot");
      if (leg >= 0 && foot >= 0) feet.set(leg, foot);
    }
    if (!feet.size) return;
    if (!indices.has(skinIndex)) indices.set(skinIndex, skinIndex.clone());
    const copy = indices.get(skinIndex);
    for (const i of new Set(geometry.index.array)) {
      for (let j = 0; j < 4; j++) {
        if (!skinWeight.getComponent(i, j)) continue;
        const foot = feet.get(skinIndex.getComponent(i, j));
        if (foot !== undefined) copy.setComponent(i, j, foot);
      }
    }
    geometry.setAttribute("skinIndex", copy);
  });
}

// Pose the existing rig in the viewport only. Keep the animation bind pose
// intact for export, and counter-rotate each ankle to preserve shoe pitch.
export function stanceRig(hero) {
  anchorShoes(hero.scene);
  fanSkirt(hero);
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
    hero.poseSkirt?.(amount);
  };
}

const pelvisSections = {
  "Mons pubis": [
    "Upper mound size",
    "Mons fullness",
    "Mons width",
    "Mons projection",
  ],
  ...tissueRegions,
  Opening: ["Vaginal opening"],
  Preview: Object.keys(detailDefaults),
  "Pelvis & upper thighs": [
    "Pelvic contour",
    "Pelvic softness",
    "Upper inner thighs",
    "Inner thigh crease",
  ],
};
export const pelvisFields = Object.values(pelvisSections).flat();
export function pelvisPanel(
  { root, el, control, button, change, section },
  data,
  focus,
  editHair,
) {
  const actions = el(root, "div", null, "chips");
  button(actions, "Edit mound", () => {
    focus("mound");
    size.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "nearest" });
  });
  button(actions, "Rounded mound", () =>
    change(() =>
      Object.assign(data.tissue, {
        "Mons fullness": 0.9,
        "Mons width": 0.8,
        "Mons projection": 0.75,
      }),
    ),
  );
  button(actions, "Edit pubic hair", editHair);
  const heading = el(root, "h3", "Pubic mound (mons pubis)");
  heading.id = "pubic-mound";
  heading.tabIndex = -1;
  el(
    root,
    "p",
    "Lower the size to reduce the pad below the belly fold. Double-click to restore 100. Fine-tune the shape with fullness, width and projection.",
  );
  const [master, ...shape] = pelvisSections["Mons pubis"];
  const size = control(root, data.tissue, master, master, 1);
  for (const k of shape) control(root, data.tissue, k, k);
  for (const [title, fields] of Object.entries(tissueRegions)) {
    const box = section(title);
    if (title === "Labia")
      el(
        box,
        "p",
        "Adjust fitted and stylized contours. Set definition to 0 for a smooth center.",
      );
    if (title === "Clitoris" || title === "Anus")
      el(
        box,
        "p",
        title === "Clitoris"
          ? "Size 0 removes the projection and 100 gives the largest projection. Hood coverage softens the outline. Fitted layers follow the same shape at every opacity."
          : "Position moves the contour from front to back. Pelvic contour sets the overall strength.",
      );
    for (const k of fields) control(box, data.tissue, k, k);
    if (title === "Clitoris") {
      const key = "Glans definition";
      control(box, data.tissue, key, key, detailDefaults[key]);
      el(
        box,
        "p",
        "Definition separates the outline from the hood. Set it to 0 for a smooth transition.",
      );
    }
    if (title === "Labia") {
      const [key] = pelvisSections.Opening;
      control(box, data.tissue, key, key, 0);
      el(
        box,
        "p",
        "0 keeps the original surface. Raise the slider to widen the recessed contour under fitted fabric and in the stylized view.",
      );
      const inner = section("Inner labia (labia minora)");
      el(
        inner,
        "p",
        "Choose a starting fullness or adjust it below. Length, spacing and asymmetry affect only the inner folds. Fitted layers follow these edits.",
      );
      const row = el(inner, "div", null, "chips");
      for (const [name, amount] of [
        ["Off", 0],
        ["Subtle", 0.35],
        ["Defined", 0.75],
      ]) {
        button(row, name, () =>
          change(() => {
            data.tissue["Inner labia fullness"] = amount;
          }),
        );
      }
      for (const [k, initial] of Object.entries(detailDefaults)) {
        if (k.startsWith("Inner labia"))
          control(inner, data.tissue, k, k, initial);
      }
    }
  }
  el(root, "h3", "Stance & view");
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
  for (const k of pelvisSections["Pelvis & upper thighs"])
    control(root, data.tissue, k, k);
}
