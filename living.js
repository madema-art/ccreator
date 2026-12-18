import { routines, stageShow } from "./routine.js";
import { phonemes } from "./speech.js";
import { actions, expressions, temperaments } from "./performance.js";
import { fabrics } from "./living-materials.js";
import { optics, grades, rooms } from "./optics.js";
import { withLife } from "./life.js";

export const choices = {
  quality: ["Edit", "Live", "Studio", "Cinematic"],
  personality: Object.keys(temperaments),
  expression: Object.keys(expressions),
  routine: routines,
  delivery: ["Animate", "Hold"],
  speech: ["Occasional", "Off", "Conversation", ...Object.keys(phonemes)],
  room: Object.keys(rooms),
  grade: Object.keys(grades),
  fabric: Object.keys(fabrics),
};
export const sliders = {
  pace: ["Performance speed", 100, 55, 155],
  hips: ["Hip sway", 78],
  gesture: ["Gesture size", 100],
  speechSpeed: ["Speech speed", 100, 85, 155],
  articulation: ["Articulation", 90],
  expressionSpeed: ["Expression speed", 100, 70, 160],
  vitality: ["Idle movement", 70],
  attention: ["Look at camera", 42],
  intensity: ["Expression", 60],
  asymmetry: ["Left / right emphasis", 0, -100],
  ...Object.fromEntries(
    Object.entries(actions).map(([key, label]) => [key, [label, 0, -100]]),
  ),
  wet: ["Eye moisture", 61],
  depth: ["Iris depth", 62],
  pupil: ["Pupil dilation", 46],
  micro: ["Pore detail", 46],
  wrap: ["Warm diffusion", 54],
  fuzz: ["Fine fuzz", 39],
  oil: ["T-zone sheen", 38],
  lines: ["Expression lines", 57],
  spots: ["Pigment variation", 43],
  veins: ["Vein tint", 32],
  stretch: ["Stretch marks", 31],
  flush: ["Pressure flush", 60],
  sway: ["Tip movement", 60],
  shine: ["Hair shine", 44],
  roots: ["Root shadow", 36],
  density: ["Tissue density", 48],
  firmness: ["Firmness", 48],
  damping: ["Damping", 56],
  gravity: ["Gravity response", 64],
  ease: ["Garment ease", 0],
  flutter: ["Fabric movement", 27],
  bounce: ["Room reflections", 43],
  lens: ["Lens · mm", 54, 24, 110],
  exposure: ["Exposure", 0, -80, 80],
  aperture: ["Focus blur", 36],
  focus: ["Focus offset", 0, -100],
  shutter: ["Motion trails", 0, 0, 75],
};
export function settings(raw) {
  const s = { backdrop: raw?.backdrop !== false };
  for (const [key, [, value, min = 0, max = 100]] of Object.entries(sliders))
    s[key] = Number.isFinite(raw?.[key])
      ? Math.max(min, Math.min(max, raw[key]))
      : value;
  for (const [key, values] of Object.entries(choices))
    s[key] = values.includes(raw?.[key])
      ? raw[key]
      : key === "quality"
        ? "Live"
        : values[0];
  return s;
}
const key = "formaLivingStudio1";
export function livingView({ scene, camera, renderer, stage, orbit, idle }) {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(key));
  } catch {}
  const s = settings(raw),
    lab = {
      reference: false,
      compare: false,
      heat: false,
      split: 50,
      rate: 1,
      turn: false,
      weight: null,
    };
  const display = optics(renderer, scene, camera, orbit);
  let show,
    epoch = 0,
    last = 0,
    time = 0,
    count = 0,
    then = 0,
    effort = 0,
    prev;
  const divider = document.createElement("div");
  divider.id = "liveWipe";
  divider.hidden = true;
  stage.append(divider);
  function draw(hero, now, dancing, study) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (study || !hero) {
      divider.hidden = true;
      renderer.render(scene, camera);
      return;
    }
    const on = s.quality !== "Edit";
    const moving =
      !!show ||
      document.querySelector(
        '#poses.playing,#playMotion[data-playing="true"],.onStage #playDance[aria-label="Pause"]',
      );
    const rate = dancing ? 1 : lab.rate;
    effort +=
      ((moving ? 1 : 0) - effort) *
      (1 - Math.exp(-dt * (moving ? 0.76 : 0.24)));
    if (idle.checked || moving) time += dt * rate;
    const animate = idle.checked || !!show;
    const compare = on && lab.compare && !dancing;
    divider.hidden = !compare;

    if (!dancing) {
      const fov =
        on && s.quality !== "Live"
          ? (360 / Math.PI) * Math.atan(12 / s.lens)
          : 25;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
    function original() {
      hero.liveMaterials?.(null);
      hero.liveMotion?.(null, 0);
      const base = () => renderer.render(scene, camera);
      if (animate) withLife(hero, time, base);
      else base();
    }
    try {
      if (on) {
        const profile = {
          ...s,
          animate,
          heat: lab.heat && !dancing,
          cueTime: time - epoch,
        };
        if (show) {
          const cue = show.advance(dt * rate);
          profile.onStage = true;
          profile.cueMood = cue.cueMood;
          profile.chat = cue.chat;
          if (s.expression === "Rest") profile.cueTime = cue.cueTime;
          renderer.shadowMap.needsUpdate = true;
          const label = document.getElementById("liveCue");
          if (label && label.textContent !== cue.name)
            label.textContent = cue.name;
        }
        if (lab.reference && !dancing)
          Object.assign(profile, { bounce: 0, exposure: 0, grade: "Neutral" });
        profile.still = !moving && !animate;
        const light =
          scene.children.reduce(
            (v, o) => v + (o.isLight ? o.intensity : 0),
            0,
          ) / 6;
        hero.liveMotion?.(profile, dt * rate);
        withLife(
          hero,
          time,
          (f) => {
            hero.liveMaterials?.(profile, time, dt, f, light);
            if (dancing) renderer.render(scene, camera);
            else display(profile, prev !== hero || compare);
          },
          profile,
          camera,
          effort,
        );
        if (compare) {
          divider.style.left = lab.split + "%";
          const { clientWidth: w, clientHeight: h } = stage;
          renderer.setScissor(0, 0, (w * lab.split) / 100, h);
          renderer.setScissorTest(true);
          original();
        }
      } else original();
    } finally {
      if (compare) renderer.setScissorTest(false);
      hero.liveMaterials?.(null);
    }
    prev = hero;
    const meter = document.getElementById("liveFPS");
    count++;
    if (meter && !moving && !animate && !lab.turn) meter.textContent = "Still";
    else if (now - then > 730) {
      if (meter)
        meter.textContent =
          now - then > 2200
            ? "Playing"
            : Math.round((1000 * count) / (now - then)) + " fps";
      count = 0;
      then = now;
    }
  }
  return {
    draw,
    s,
    lab,
    get performing() {
      return !!show;
    },
    begin(hero, data) {
      show = stageShow(hero, data, s);
      epoch = time;
      last = performance.now();
    },
    end() {
      show?.reset();
      show = null;
      epoch = time;
      renderer.shadowMap.needsUpdate = true;
    },
    replay() {
      epoch = time;
    },
    save() {
      try {
        localStorage.setItem(key, JSON.stringify(s));
      } catch {}
    },
  };
}
