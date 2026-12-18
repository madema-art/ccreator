import {
  lightSettings,
  studio,
  looks,
  followCamera,
  lightAngles,
} from "./lighting.js";
import { preciseValues } from "./studio-tools.js";
import { Vector3 } from "three";

export function lightingPanel(lights, camera, render) {
  const $ = (s) => document.querySelector(s);
  const panel = $("#lightPanel"),
    toggle = $("#lighting"),
    preset = $("#lightPreset"),
    map = $("#lightMap"),
    follow = $("#lightFollow"),
    color = $("#lightColor");
  const key = "formaLightingV1";
  let selected = "main",
    settings,
    frame;
  try {
    settings = lightSettings(JSON.parse(localStorage.getItem(key)));
  } catch {
    settings = lightSettings();
  }
  lights.configure(settings);
  const sources = panel.querySelectorAll("[data-source]");
  const sliders = [];
  for (const name of Object.keys(looks)) preset.add(new Option(name, name));
  function display() {
    const source = settings[selected],
      room = selected === "room";
    for (const b of sources) {
      b.setAttribute("aria-pressed", b.dataset.source === selected);
      b.style.setProperty("--tint", settings[b.dataset.source].color);
    }
    color.value = source.color;
    color.nextElementSibling.textContent = source.color.toUpperCase();
    $("#lightPosition").hidden = room;
    $("#roomHint").hidden = !room;
    $("#lightShadow").hidden = !("shadow" in source) || !lights.hasShadows();
    if (!room) {
      follow.checked = source.follow;
      map.style.setProperty("--left", ((source.angle + 180) / 360) * 100 + "%");
      map.style.setProperty(
        "--top",
        ((90 - source.elevation) / 180) * 100 + "%",
      );
      map.style.setProperty("--tint", source.color);
    }
    for (const update of sliders) update(source);
  }
  function change() {
    preset.value = "";
    display();
    lights.configure(settings);
    // Coalesce drag events. Lighting changes never rebuild the character.
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        render();
      });
    try {
      localStorage.setItem(key, JSON.stringify(settings));
    } catch {}
  }
  function slider(parent, prop, title, min, max, unit) {
    const label = document.createElement("label"),
      input = document.createElement("input"),
      out = document.createElement("output");
    label.className = "lightControl";
    input.type = "range";
    input.id = label.htmlFor = "light-" + prop;
    input.min = min;
    input.max = max;
    input.setAttribute("aria-label", title);
    input.oninput = () => {
      settings[selected][prop] = input.valueAsNumber;
      change();
    };
    input.ondblclick = () => {
      settings[selected][prop] = studio[selected][prop];
      change();
    };
    sliders.push((source) => {
      if (!(prop in source)) return;
      const value = Math.round(source[prop]);
      out.textContent = value + unit;
      input.value = value;
      input.style.setProperty("--x", (100 * (value - min)) / (max - min) + "%");
    });
    label.append(title, out);
    $(parent).append(label, input);
  }
  slider("#lightIntensity", "intensity", "Intensity", 0, 300, "%");
  slider("#lightAngles", "angle", "Horizontal angle", -180, 180, "°");
  slider("#lightAngles", "elevation", "Elevation", -90, 90, "°");
  slider("#lightShadow", "shadow", "Shadow strength", 0, 100, "%");
  preciseValues(panel);
  for (const b of sources)
    b.onclick = () => {
      selected = b.dataset.source;
      display();
    };
  for (const b of panel.querySelectorAll("[data-tint]")) {
    b.style.background = b.dataset.tint;
    b.onclick = () => {
      settings[selected].color = b.dataset.tint;
      change();
    };
  }
  color.oninput = () => {
    settings[selected].color = color.value;
    change();
  };
  follow.onchange = () => {
    followCamera(settings[selected], camera.quaternion, follow.checked);
    change();
  };
  $("#aimLight").onclick = () => {
    const source = settings[selected];
    const eye = new Vector3(0, 0, 1);
    if (!source.follow) eye.applyQuaternion(camera.quaternion);
    Object.assign(source, lightAngles(eye));
    change();
  };
  function place(e) {
    const rect = map.getBoundingClientRect();
    const fraction = (n) => Math.max(0, Math.min(1, n));
    settings[selected].angle = Math.round(
      fraction((e.clientX - rect.left) / rect.width) * 360 - 180,
    );
    settings[selected].elevation = Math.round(
      90 - fraction((e.clientY - rect.top) / rect.height) * 180,
    );
    change();
  }
  map.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    map.setPointerCapture(e.pointerId);
    place(e);
  };
  map.onpointermove = (e) => {
    if (map.hasPointerCapture(e.pointerId)) place(e);
  };
  function apply(name) {
    settings = lightSettings(looks[name]);
    change();
    preset.value = name;
  }
  preset.onchange = () => apply(preset.value);
  $("#resetLights").onclick = () => apply("Studio");
  preset.value =
    Object.keys(looks).find(
      (name) =>
        JSON.stringify(settings) === JSON.stringify(lightSettings(looks[name])),
    ) || "";
  function close() {
    panel.hidden = true;
    document.body.classList.remove("lighting");
    toggle.setAttribute("aria-expanded", "false");
  }
  toggle.onclick = () => {
    if (!panel.hidden) return close();
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("lighting");
    display();
    $("#lightsDone").focus({ preventScroll: true });
  };
  $("#lightsDone").onclick = () => {
    close();
    toggle.focus();
  };
  $("#motion").addEventListener("click", close, true);
  document.addEventListener("keydown", (e) => {
    if (
      e.defaultPrevented ||
      panel.hidden ||
      e.key !== "Escape" ||
      $("dialog[open]")
    )
      return;
    e.preventDefault();
    $("#lightsDone").click();
  });
  return {
    close,
    reference(enabled) {
      lights.configure(enabled ? studio : settings);
    },
    refresh: () => {
      if (!panel.hidden) display();
    },
  };
}
