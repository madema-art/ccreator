import { poses, poseModel } from "./studio-poses.js";

export function posePanel({ current, data, refresh, renderer, lighting }) {
  const toggle = document.querySelector("#poses");
  const panel = document.querySelector("#posePanel");
  const grid = panel.querySelector(".poseGrid");
  const auto = panel.querySelector("input");
  const label = toggle.querySelector("span");
  let selected = poses[0],
    restore;
  function close() {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }
  function suspend() {
    close();
    const hero = current();
    if (!hero?.studioPose) return;
    hero.studioPose.reset();
    delete hero.studioPose;
    renderer.shadowMap.needsUpdate = true;
  }
  function resume() {
    const hero = current();
    if (!hero || hero.studioPose || !selected.apply) return;
    hero.studioPose = poseModel(hero, selected, data);
    renderer.shadowMap.needsUpdate = true;
    refresh.render();
  }
  function choose(pose) {
    const hero = current();
    if (!hero) return;
    if (!selected.apply && pose.apply) restore = refresh.bookmark();
    suspend();
    selected = pose;
    for (const card of grid.children)
      card.setAttribute("aria-pressed", card.dataset.pose === pose.id);
    label.textContent = pose.apply ? pose.title : "Poses";
    toggle.classList.toggle("posed", !!pose.apply);
    toggle.setAttribute("aria-label", "Poses · " + pose.title);
    resume();
    if (auto.checked && pose.apply) refresh.focus("body");
    else if (!pose.apply && restore) restore();
    else refresh.render();
    if (!pose.apply) restore = null;
  }
  for (const pose of poses) {
    const card = document.createElement("button");
    card.dataset.pose = pose.id;
    card.setAttribute("aria-pressed", pose === selected);
    card.innerHTML = `<svg viewBox="0 0 64 48" aria-hidden="true"><circle cx="${pose.head[0]}" cy="${pose.head[1]}" r="5"/><path d="${pose.path}"/></svg>${pose.title}`;
    card.onclick = () => {
      choose(pose);
      toggle.focus({ preventScroll: true });
    };
    grid.append(card);
  }
  toggle.onclick = () => {
    if (!panel.hidden) return close();
    lighting.close();
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  };
  panel.querySelector(".poseClose").onclick = () => {
    close();
    toggle.focus();
  };
  document.addEventListener("pointerdown", (e) => {
    if (
      !panel.hidden &&
      !panel.contains(e.target) &&
      !toggle.contains(e.target)
    )
      close();
  });
  document.addEventListener("keydown", (e) => {
    if (!panel.hidden && e.key === "Escape") {
      close();
      toggle.focus();
      e.preventDefault();
    }
  });
  return {
    suspend,
    resume,
    clear() {
      if (selected.apply) choose(poses[0]);
      close();
    },
  };
}
