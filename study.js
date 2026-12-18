import { noClothing } from "./wardrobe.js";

// A study changes the working copy only. In particular, retain the original
// garment stack, dyes, support settings and selected medium in the draft.
export function studyLook(data) {
  return {
    ...data,
    outfit: noClothing,
    layers: {},
    shoes: "none",
    surface: { ...data.surface, illustrated: true, inkStyle: "Pencil" },
  };
}

// Budget for multisampled color and depth on large displays. Never lower
// the regular studio's pixel ratio just to fit the study budget.
export function studyRatio(w, h, base, requested, maxSide) {
  if (!requested) return base;
  return Math.max(
    base,
    Math.min(requested, Math.sqrt(9000000 / (w * h)), maxSide / Math.max(w, h)),
  );
}
export const pencils = {
  pressure: ["Pencil pressure", 0.63],
  spacing: ["Line spacing", 0.45],
  relief: ["Fold contrast", 0.68],
  tooth: ["Paper texture", 0.3],
};

export function studyUniforms() {
  return Object.fromEntries(
    Object.entries(pencils).map(([key, [, value]]) => [
      "study_" + key,
      { value },
    ]),
  );
}

export function studyTools(refresh, onToggle) {
  const panel = document.getElementById("studyTools");
  const quality = panel.querySelector("select");
  const controls = panel.querySelector("fieldset");
  const uniforms = studyUniforms();
  const rows = [];
  for (const [key, [title, initial]] of Object.entries(pencils)) {
    const label = document.createElement("label");
    const slider = document.createElement("input"),
      number = document.createElement("output");
    label.textContent = title;
    slider.type = "range";
    slider.setAttribute("aria-label", title);
    label.append(number, slider);
    controls.append(label);
    const update = () => {
      uniforms["study_" + key].value = +slider.value / 100;
      number.value = slider.value;
    };
    const reset = () => {
      slider.value = Math.round(initial * 100);
      update();
    };
    slider.oninput = () => {
      update();
      refresh.render();
    };
    slider.ondblclick = () => {
      reset();
      refresh.render();
    };
    reset();
    rows.push(reset);
  }
  const resize = () => refresh.study(panel.hidden ? 0 : +quality.value);
  quality.onchange = resize;
  panel.querySelector(".studyReset").onclick = () => {
    rows.forEach((reset) => reset());
    quality.value = "2";
    resize();
  };
  const set = (active) => {
    panel.hidden = !active;
    panel.querySelector("details").open = false;
    resize();
  };
  panel.querySelector(".studyExit").onclick = () => onToggle(false);
  return {
    uniforms,
    set,
    get active() {
      return !panel.hidden;
    },
  };
}
