import { defaults, regions, simulation } from "./motion-physics.js";
import { motionRig } from "./motion-rig.js";
import { motionSurface } from "./motion-surface.js";

// A short, locally synthesized impact. One buffer is shared across hits.
// The audio context only exists after an explicit opt-in.
function contactSound() {
  const ctx = new AudioContext();
  const wave = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.115),
    ctx.sampleRate,
  );
  const samples = wave.getChannelData(0);
  let low = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate;
    low += (2 * Math.random() - 1 - low) * 0.32;
    samples[i] =
      (1 - Math.exp(-1900 * t)) *
      (low * Math.exp(-55 * t) +
        0.34 * Math.sin(2 * Math.PI * t * (168 - 665 * t)) * Math.exp(-39 * t));
  }
  return {
    resume: () => ctx.resume(),
    close: () => ctx.close(),
    hit(strength) {
      const source = ctx.createBufferSource(),
        volume = ctx.createGain();
      source.buffer = wave;
      volume.gain.value = 0.55 * Math.sqrt(strength);
      source.connect(volume).connect(ctx.destination);
      source.start();
    },
  };
}

export function motionPanel({ current, data, refresh, renderer }) {
  const $ = (s) => document.querySelector(s);
  const options = { ...defaults },
    panel = $("#motionPanel"),
    toggle = $("#motion"),
    play = $("#playMotion"),
    sound = $("#impactSound"),
    contact = $("#seatContact");
  let audio, originalStance, indicator;
  sound.disabled = !window.AudioContext;
  sound.onchange = () => {
    if (sound.checked) {
      audio ??= contactSound();
      audio.resume();
    }
  };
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
    surface.setMotion(active);
    if (active.impact) {
      contact.classList.add("hit");
      clearTimeout(indicator);
      indicator = setTimeout(() => contact.classList.remove("hit"), 125);
      if (sound.checked) audio?.hit(active.impact);
    }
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
    const dance = mode === "Deep twerk";
    const stance = dance ? Math.max(0.42, originalStance) : originalStance;
    // Recapture the planted ankle targets when the preview widens the stance.
    // No edits to the underlying character or exported rig.
    rig?.reset();
    hero.pose(stance);
    rig = motionRig(hero);
    active = simulation(
      { ...data, stance, height: hero.height },
      options,
      mode,
    );
    if (!surface) surface = motionSurface(hero, active.offsets);

    $("#danceControls").hidden = !dance;
    contact.classList.remove("hit");
    playback(on);
    render();
  }
  function close() {
    if (panel.hidden) return;
    playback(false);
    rig.reset();
    current().pose(originalStance);
    clearTimeout(indicator);
    audio?.close();
    audio = null;
    sound.checked = false;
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
    originalStance = data.stance ?? 0;
    panel.hidden = false;
    $("#inspector").hidden = true;
    toggle.setAttribute("aria-expanded", "true");
    refresh.focus(mode === "Deep twerk" ? "dance" : "body");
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
      const previous = mode;
      mode = button.textContent;
      if (mode !== previous) {
        if (mode === "Deep twerk") refresh.focus("dance");
        else if (previous === "Deep twerk") refresh.focus("body");
      }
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
  slider("#danceDepth", "depth", "Squat depth", 40, 100);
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
