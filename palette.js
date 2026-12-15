import { looks, recipe, baseline, details, cosmetics } from "./surface.js";
const clamp = (n) => Math.min(1, Math.max(0, n));
function spectrum({ root, button, el, sync, change, remember }, surface) {
  const initial = surface.tone || "#d5a484";
  const box = el(root, "div", null, "palette"),
    square = el(box, "div", null, "square"),
    marker = el(square, "b");
  const hue = el(box, "input", null, "hue");
  hue.type = "range";
  hue.max = 360;
  hue.setAttribute("aria-label", "Hue");
  const row = el(box, "div", null, "swatches"),
    color = el(row, "input"),
    hex = el(row, "input", null, "hex");
  color.type = "color";
  color.setAttribute("aria-label", "Skin color");
  hex.setAttribute("aria-label", "Hex color");
  hex.maxLength = 7;
  const cache = () => JSON.parse(localStorage.formaColors || "[]");
  const saved = () => JSON.parse(localStorage.formaSwatches || "[]");
  let h,
    s,
    v,
    editing = false;
  function rgb(value) {
    const [r, g, b] = value
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16) / 255);
    v = Math.max(r, g, b);
    const d = v - Math.min(r, g, b);
    s = v ? d / v : 0;
    h = d
      ? (((v === r
          ? (g - b) / d
          : v === g
            ? (b - r) / d + 2
            : (r - g) / d + 4) +
          6) %
          6) *
        60
      : 0;
    hue.value = h;
    display(value);
  }
  function display(value) {
    square.style.setProperty("--t", h);
    marker.style.left = s * 100 + "%";
    marker.style.top = (1 - v) * 100 + "%";
    hex.value = color.value = value;
  }
  function update() {
    if (!editing) remember();
    editing = true;
    const channel = (n) => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))))
        .toString(16)
        .padStart(2, "0");
    };
    surface.tone = "#" + [5, 3, 1].map(channel).join("");
    display(surface.tone);
    sync();
  }
  function end() {
    editing = false;
    if (surface.tone)
      localStorage.formaColors = JSON.stringify(
        [...new Set([surface.tone, ...cache()])].slice(0, 7),
      );
    recent();
  }
  const pointer = (e) => {
    const r = square.getBoundingClientRect();
    s = clamp((e.clientX - r.left) / r.width);
    v = clamp(1 - (e.clientY - r.top) / r.height);
    update();
  };
  square.onpointerdown = (e) => {
    square.setPointerCapture(e.pointerId);
    pointer(e);
  };
  square.onpointermove = (e) => {
    if (square.hasPointerCapture(e.pointerId)) pointer(e);
  };
  square.onlostpointercapture = end;
  hue.oninput = () => {
    h = +hue.value;
    update();
  };
  hue.onchange = end;
  color.oninput = () => {
    rgb(color.value);
    update();
  };
  color.onchange = end;
  hex.onchange = () => {
    if (/^#?[a-f0-9]{6}$/i.test(hex.value)) {
      rgb("#" + hex.value.slice(-6));
      update();
      end();
    } else hex.value = color.value;
  };
  button(row, "Save color", () => {
    localStorage.formaSwatches = JSON.stringify(
      [...new Set([color.value, ...saved()])].slice(0, 24),
    );
    recent();
  });
  const draw = (parent, list) => {
    const line = el(parent, "div", null, "swatches");
    for (const c of list) {
      const b = button(line, "", () => {
        rgb(c);
        update();
        end();
      });
      b.style.background = c;
      b.title = c;
      b.setAttribute("aria-label", c);
    }
  };
  draw(box, [
    "#f7dac4",
    "#efc3a3",
    "#dba379",
    "#be835a",
    "#9d6345",
    "#78432c",
    "#502e23",
    "#38231e",
  ]);
  const more = el(box, "div");
  function recent() {
    more.replaceChildren();
    for (const [key, list] of [
      ["Recent", cache()],
      ["Saved", saved()],
    ])
      if (list.length) {
        el(more, "small", key);
        draw(more, list);
      }
  }
  recent();
  rgb(initial);
  button(box, "Use original texture color", () =>
    change(() => delete surface.tone),
  );
}
export function skinPanel(ui, data) {
  const { root, button, control, section, change } = ui,
    s = data.surface;
  spectrum(ui, s);
  const d = (s.details ??= {});
  button(root, "Natural variation", () =>
    change(() => {
      s.seed = Math.floor(Math.random() * 100000);
      for (const key of [
        "Freckles",
        "Pores",
        "Moles",
        "Facial redness",
        "Uneven pigmentation",
        "Dryness",
        "Dark circles",
      ])
        d[key] = 0.06 + Math.random() * 0.32;
    }),
  ).className = "basepick";
  for (const [heading, keys] of Object.entries(details)) {
    const box = section(heading);
    for (const k of keys) control(box, d, k, k, baseline(k, data.age));
  }
}
export function makeupPanel(ui, data) {
  const { root, el, button, control, section, change } = ui;
  const s = data.surface,
    p = (s.paint ??= {});
  const saved = () => JSON.parse(localStorage.formaLooks || "[]");
  const box = section("Makeup styles", true),
    gallery = el(box, "div", null, "makeupGrid");
  for (const style of [...Object.keys(looks).map(recipe), ...saved()]) {
    const name = style.name || "No Makeup";
    const b = button(
      gallery,
      name,
      () =>
        change(() => {
          data.makeup = 0;
          s.paint = { ...style };
        }),
      p.name === style.name,
    );
    const img = el(b, "img");
    img.alt = "";
    img.styleData = style;
    const sample = el(b, "span");
    for (const k of ["Lipstick", "Shadow", "Blush"])
      el(sample, "i").style.background =
        style[k + "Color"] ||
        { Lipstick: "#be8a7e", Shadow: "#876f66", Blush: "#dec0a5" }[k];
  }
  button(box, "Save current look", () => {
    const name = prompt("Name this look");
    if (name) {
      localStorage.formaLooks = JSON.stringify(
        [{ ...p, name: name.slice(0, 28) }, ...saved()].slice(0, 24),
      );
      change(() => (p.name = name.slice(0, 28)));
    }
  });
  control(root, p, "Intensity", "Overall intensity", 1);
  if (data.makeup)
    button(root, "Remove legacy makeup", () => change(() => (data.makeup = 0)));
  for (const [name, entries] of Object.entries(cosmetics)) {
    const group = section(name);
    for (const [k, c] of Object.entries(entries)) {
      control(group, p, k, k, 0);
      if (c) control(group, p, k + "Color", k + " color", c, true);
    }
  }
}
