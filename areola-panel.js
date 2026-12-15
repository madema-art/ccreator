import { defaults, styles } from "./areola.js";
import { equip, noClothing, restoreOutfit } from "./wardrobe.js";

const pigments = {
  Blush: "#d58982",
  Rose: "#b96565",
  Clay: "#a75f47",
  Berry: "#884455",
  Chestnut: "#69392f",
  Cocoa: "#49272a",
};

export function areolaPanel(
  { section, button, el, control, change },
  data,
  previous,
  focus,
) {
  const exposed = data.outfit === noClothing || data.layers.topless;
  const box = section("Areolas", exposed);
  box.classList.add("areola");
  const actions = el(box, "div", null, "chips");
  if (!exposed) {
    button(actions, "Preview without clothing", () => {
      change(() => equip(data, "outfit", noClothing));
      focus();
    });
  } else {
    button(actions, "Focus", focus);
    if (data.outfit === noClothing && previous)
      button(actions, "Restore outfit", () =>
        change(() => restoreOutfit(data, previous)),
      );
  }
  button(actions, "Reset areolas", () =>
    change(() => delete data.surface.areola),
  );

  const options = (data.surface.areola ??= {});
  const line = el(box, "div", null, "nippleLine");
  el(line, "b", "Nipple position");
  button(line, "Center both", () =>
    change(() => {
      delete options.horizontal;
      delete options.vertical;
    }),
  );
  control(
    box,
    options,
    "horizontal",
    "Both · inward to outward",
    defaults.horizontal,
  );
  control(
    box,
    options,
    "vertical",
    "Both · lower to higher",
    defaults.vertical,
  );
  const presets = el(box, "div", null, "chips");
  const matches = (style) =>
    Object.entries(style).every(
      ([key, value]) => (options[key] ?? defaults[key]) === value,
    );
  for (const [name, style] of Object.entries(styles)) {
    button(
      presets,
      name,
      () => change(() => Object.assign(options, style)),
      matches(style),
    );
  }

  const row = el(box, "div", null, "swatches");
  const auto = button(
    row,
    "Auto",
    () => change(() => delete options.color),
    !options.color,
  );
  auto.title = "Match the skin tone";
  for (const [name, color] of Object.entries(pigments)) {
    const b = button(
      row,
      "",
      () => change(() => (options.color = color)),
      options.color === color,
    );
    b.style.background = color;
    b.title = name;
    b.setAttribute("aria-label", name + " pigment");
  }
  const color = control(
    box,
    options,
    "color",
    "Areola color",
    pigments.Rose,
    true,
  );
  const hex = color.parentElement.querySelector("output");
  hex.value = options.color ?? "Auto";
  color.addEventListener("input", () => (hex.value = color.value));
  for (const [key, label] of Object.entries({
    size: "Areola size",
    shape: "Shape · wide to tall",
    angle: "Angle",
    strength: "Pigment strength",
    softness: "Edge softness",
    balance: "Size balance · left to right",
  }))
    control(box, options, key, label, defaults[key]);
  box.addEventListener("input", () => {
    for (const b of presets.children)
      b.setAttribute("aria-pressed", matches(styles[b.textContent]));
    for (const b of row.children)
      b.setAttribute(
        "aria-pressed",
        b === auto ? !options.color : options.color === pigments[b.title],
      );
  });
}
