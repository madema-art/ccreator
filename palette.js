import { inkLabels, media } from "./illustration.js";
import {
  completeLook,
  looks,
  recipe,
  baseline,
  details,
  cosmetics,
} from "./surface.js";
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
export function stylizationPanel(
  { root, control, el, button, change, section },
  { surface },
) {
  el(root, "h3", "Stylized skin");
  const study = el(
    root,
    "button",
    "Pencil Study · no clothing",
    "basepick studyToggle",
  );
  study.setAttribute("aria-label", "Pencil Study");
  study.title =
    "Inspect the model in high-resolution pencil. Your outfit returns on exit.";
  const row = el(root, "div", null, "baseActions");
  const all = !!surface.illustrated;
  button(
    row,
    "Automatic",
    () => change(() => delete surface.illustrated),
    !all,
  );
  button(
    row,
    "All outfits",
    () =>
      change(() => {
        surface.illustrated = true;
      }),
    all,
  );
  el(
    root,
    "p",
    all ? "Stylized skin stays on when you change outfits." : "",
    all ? "styleNote" : "styleNote autoStyle",
  );
  const selected = surface.inkStyle ?? "Classic";
  const grid = el(root, "div", null, "inkSwatches");
  for (const name of Object.keys(media)) {
    const pick = button(
      grid,
      name,
      () =>
        change(() => {
          surface.inkStyle = name;
        }),
      name === selected,
    );
    const sample = document.createElement("img");
    sample.src = "/thumbs/ink-" + name + ".webp";
    sample.alt = "";
    pick.prepend(sample);
  }
  control(root, surface, "stylization", "Stylization");
  const ends = el(root, "div", "Soft paint", "ends");
  el(ends, "span", "Graphic ink");
  const box = section("Finish details");
  const byStyle = (surface.inkDetails ??= {});
  const values = (byStyle[selected] ??= {});
  el(
    box,
    "p",
    "Each finish remembers its settings. Double-click a slider to restore its starting value.",
  );
  for (const [key, label] of Object.entries(inkLabels)) {
    if (key === "outline") el(box, "h3", "Light & color");
    if (key === "wash") el(box, "h3", "Surface texture");
    control(box, values, key, label, media[selected][key]);
  }
  button(box, "Reset " + selected + " details", () =>
    change(() => delete byStyle[selected]),
  ).className = "basepick";
}
export function skinPanel(ui, data) {
  const { root, button, control, section, change } = ui,
    s = data.surface;
  stylizationPanel(ui, data);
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
const collections = {
  Soft: ["Everyday", "Clean Girl", "Soft Glam", "Coquette", "1990s Supermodel"],
  Glam: [
    "Sunday Best",
    "Bombshell",
    "Full Glam",
    "Old Hollywood",
    "Influencer",
    "OnlyFans",
    "The Escort",
  ],
  Bold: [
    "Nightclub",
    "Editorial",
    "Festival",
    "Gothic",
    "1980s Glam",
    "Grunge",
    "Go-go Dancer",
    "The Stripper",
  ],
};
let lookFilter = "All";

export function makeupPanel(ui, data) {
  const { root, el, button, control, section, change } = ui;
  const s = data.surface,
    p = (s.paint ??= {});
  const saved = JSON.parse(localStorage.formaLooks || "[]");
  const active = Object.values(cosmetics).some((group) =>
    Object.keys(group).some((key) => p[key] > 0),
  );
  const name = p.name || (active || data.makeup ? "Custom look" : "No Makeup");
  const box = el(root, "div", null, "lookStudio");
  const panel = root.closest("aside");
  function apply(style) {
    change(() => {
      data.makeup = 0;
      s.paint = { ...style };
    });
    // After picking from a long list, keep the whole-look controls in view.
    panel.scrollTop = 0;
  }
  const head = el(box, "div", null, "lookHead");
  const current = el(head, "div", null, "currentLook");
  const portrait = el(current, "img");
  portrait.alt = "";
  portrait.styleData = p;
  el(head, "strong", name);
  const clear = button(head, "Clear", () => apply({}));
  clear.title = "No Makeup";
  const save = button(head, "Save look", () => {
    const input = prompt(
      "Name this look",
      p.name && !Object.hasOwn(looks, p.name) ? p.name : "",
    );
    const title = input?.trim().slice(0, 28);
    if (!title) return;
    if (Object.hasOwn(looks, title)) {
      alert("Choose a different name from the built-in looks.");
      return;
    }
    if (
      saved.some((x) => x.name === title) &&
      !confirm("Replace your saved look “" + title + "”?")
    )
      return;
    localStorage.formaLooks = JSON.stringify(
      [{ ...p, name: title }, ...saved.filter((x) => x.name !== title)].slice(
        0,
        24,
      ),
    );
    lookFilter = "Saved";
    change(() => (p.name = title));
  });
  save.className = "keepLook";
  if (active) {
    const mix = el(box, "div", null, "lookMix");
    control(mix, p, "Intensity", "Overall intensity", 1);
    for (const [key, label, choices] of [
      ["Warmth", "Tone", ["Cool", "Original", "Warm"]],
      ["Finish", "Finish", ["Matte", "Original", "Glow"]],
    ]) {
      const line = el(mix, "div", null, "lookOptions");
      el(line, "span", label);
      choices.forEach((title, i) => {
        const choice = button(
          line,
          title,
          () => change(() => (p[key] = i / 2)),
          (p[key] ?? 0.5) === i / 2,
        );
        choice.setAttribute("aria-label", label + " " + title);
      });
    }
  } else
    el(
      box,
      "p",
      "Choose a look to try it on. Then adjust the whole look at once.",
    );
  const tabs = el(box, "div", null, "lookFilters");
  const grid = el(box, "div", null, "makeupGrid");
  const filters = [
    "All",
    ...Object.keys(collections),
    ...(saved.length ? ["Saved"] : []),
  ];
  const cards = [];
  function filter(label) {
    lookFilter = label;
    for (const b of tabs.children)
      b.setAttribute("aria-pressed", String(b.textContent === label));
    for (const [b, group] of cards)
      b.hidden = label !== "All" && group !== label;
  }
  for (const label of filters) button(tabs, label, () => filter(label));
  function card(style, group) {
    const b = button(grid, "", () => apply(style), style.name === name);
    b.title = style.name;
    b.setAttribute("aria-label", style.name);
    const portrait = el(b, "div", null, "lookFace");
    const img = el(portrait, "img");
    img.alt = "";
    img.styleData = style;
    const swatches = el(portrait, "span");
    const colors = completeLook(style);
    for (const k of ["Shadow", "Blush", "Lipstick"])
      el(swatches, "i").style.background =
        colors[k + "Color"] || Object.values(cosmetics).find((g) => k in g)[k];
    el(b, "b", style.name);
    cards.push([b, group]);
  }
  for (const style of saved) card(style, "Saved");
  for (const [group, styles] of Object.entries(collections))
    for (const title of styles) card(recipe(title), group);
  filter(filters.includes(lookFilter) ? lookFilter : "All");
  // Finder can reveal a matching card even when another filter is active.
  grid.addEventListener("showlook", () => filter("All"));
  const details = section("Fine-tune by area");
  for (const [name, entries] of Object.entries(cosmetics)) {
    const group = section(name);
    details.append(group);
    for (const [k, c] of Object.entries(entries)) {
      control(group, p, k, k, 0);
      if (c) control(group, p, k + "Color", k + " color", c, true);
    }
  }
  const lash = root
    .querySelector('[aria-label="Lash style"]')
    ?.closest("label");
  if (lash) details.firstElementChild.after(lash);
}
