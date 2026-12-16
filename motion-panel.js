import { defaults, regions, simulation } from "./motion-physics.js";
import { motionRig } from "./motion-rig.js";
import { motionSurface } from "./motion-surface.js";

export function motionPanel({ current, data, refresh, renderer }) {
  const $ = (s) => document.querySelector(s);
  const options = { ...defaults },
    panel = $("#motionPanel"),
    toggle = $("#motion"),
    play = $("#playMotion");
  let active,
    rig,
    surface,
    restore,
    mode = "Bounce",
    running = false,
    frame,
    last;
  function render(seconds = 0) {
    active.advance(seconds);
    rig.apply(active);
    renderer.shadowMap.needsUpdate = true;
    refresh.render();
  }
  function animate(now) {
    if (!running) return;
    const dt = last === undefined ? 0 : Math.min(0.08, (now - last) / 1000);
    last = now;
    render(dt);
    frame = requestAnimationFrame(animate);
  }
  function playback(on) {
    cancelAnimationFrame(frame);
    running = on;
    last = undefined;
    play.dataset.playing = String(on);
    play.querySelector("span").textContent = on ? "Pause" : "Play";
    if (on) frame = requestAnimationFrame(animate);
  }
  function restart(on) {
    const hero = current();
    // Keep uniform references stable across preset changes.
    const next = simulation({ ...data, height: hero.height }, options, mode);
    if (!active) surface = motionSurface(hero, next.offsets);
    else surface.setOffsets(next.offsets);
    active = next;
    playback(on);
    render();
  }
  function close() {
    if (panel.hidden) return;
    playback(false);
    rig.reset();
    surface.dispose();
    renderer.shadowMap.needsUpdate = true;
    panel.hidden = true;
    $("#inspector").hidden = false;
    toggle.setAttribute("aria-expanded", "false");
    restore();
    active = rig = surface = restore = null;
  }
  for (const id of ["#library", "#save", "#new"])
    $(id).addEventListener("click", close, true);
  toggle.onclick = () => {
    if (!panel.hidden) return close();
    const hero = current();
    if (!hero) return;
    restore = refresh.bookmark();
    rig = motionRig(hero);
    panel.hidden = false;
    $("#inspector").hidden = true;
    toggle.setAttribute("aria-expanded", "true");
    refresh.focus("body");
    restart(true);
    play.focus({ preventScroll: true });
  };
  $("#motionClose").onclick = () => {
    close();
    toggle.focus();
  };
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || panel.hidden || $("dialog[open]")) return;
    if (e.key === "Escape") $("#motionClose").click();
  });
  document.addEventListener("visibilitychange", () => {
    last = undefined;
  });
  play.onclick = () => playback(!running);
  $("#rewindMotion").onclick = () => restart(false);
  for (const button of document.querySelectorAll("#motions button"))
    button.onclick = () => {
      mode = button.textContent;
      for (const b of button.parentNode.children)
        b.setAttribute("aria-pressed", String(b === button));
      restart(true);
    };
  const resets = [];
  function slider(parent, name, label, min, max) {
    const wrap = document.createElement("label");
    wrap.textContent = label;
    const value = document.createElement("output"),
      input = document.createElement("input");
    input.type = "range";
    input.setAttribute("aria-label", label);
    input.min = min;
    input.max = max;
    function sync() {
      input.value = options[name];
      input.style.setProperty(
        "--x",
        ((options[name] - min) * 100) / (max - min) + "%",
      );
      value.textContent = options[name] + "%";
    }
    input.oninput = () => {
      options[name] = input.valueAsNumber;
      sync();
      if (!running) render();
    };
    input.ondblclick = () => {
      options[name] = defaults[name];
      sync();
      if (!running) render();
    };
    resets.push(sync);
    sync();
    wrap.append(value, input);
    $(parent).append(wrap);
  }
  slider("#motionControls", "strength", "Strength", 0, 250);
  slider("#motionControls", "settle", "Bounce duration", 0, 100);
  slider("#motionControls", "speed", "Playback speed", 20, 160);
  for (const [name] of regions) slider("#motionRegions", name, name, 0, 200);
  $("#motionDefaults").onclick = () => {
    Object.assign(options, defaults);
    resets.forEach((sync) => sync());
    if (!running) render();
  };
  return { close };
}
