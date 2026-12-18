import { poses, poseModel } from "./studio-poses.js";

export function posePanel({ current, data, refresh, renderer, lighting }) {
  const toggle = document.querySelector("#poses");
  const panel = document.querySelector("#posePanel");
  const grid = panel.querySelector(".poseGrid");
  const auto = panel.querySelector("input");
  const label = toggle.querySelector("span");
  let selected = poses[0],
    restore;
  const play = panel.querySelector("#playPose"),
    rewind = panel.querySelector("#resetPose");
  const speed = panel.querySelector("#poseSpeed"),
    jiggle = panel.querySelector("#poseJiggle");
  let running = false,
    frame,
    last,
    phase = 0;
  function stopLoop() {
    cancelAnimationFrame(frame);
    last = undefined;
  }
  function draw(dt, seek) {
    const view = current()?.studioPose;
    if (!view) return;
    phase = view.animate(
      dt * refresh.live.lab.rate,
      +speed.value,
      +jiggle.value,
      seek,
    );
    renderer.shadowMap.needsUpdate = true;
    refresh.render();
  }
  function tick(now) {
    if (!running || !current()?.studioPose) return;
    draw(last == null ? 0 : Math.min(0.1, (now - last) / 1000));
    last = now;
    frame = requestAnimationFrame(tick);
  }
  function playback(on) {
    stopLoop();
    running = on;
    play.textContent = on ? "Pause pose" : "Play pose";
    play.setAttribute("aria-pressed", String(on));
    toggle.classList.toggle("playing", on);
    if (on) frame = requestAnimationFrame(tick);
  }
  play.onclick = () => playback(!running);
  rewind.onclick = () => {
    playback(false);
    phase = 0;
    suspend(false);
    resume();
  };
  for (const dial of [speed, jiggle])
    dial.oninput = () => {
      dial.nextElementSibling.value = dial.value + "%";
      if (phase && !running) draw(0);
    };
  function close() {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }
  function suspend(hide = true) {
    stopLoop();
    if (hide) close();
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
    if (phase) draw(0, phase);
    if (running) playback(true);
    renderer.shadowMap.needsUpdate = true;
    refresh.render();
  }
  function choose(pose) {
    const hero = current();
    if (!hero) return;
    if (!selected.apply && pose.apply) restore = refresh.bookmark();
    suspend(!pose.apply);
    selected = pose;
    phase = 0;
    play.disabled = rewind.disabled = !pose.apply;
    if (!pose.apply) playback(false);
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
      (panel.hidden ? toggle : card).focus({ preventScroll: true });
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
