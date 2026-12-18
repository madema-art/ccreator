import {
  departments,
  braStyles,
  pastieShapes,
  pieces,
  ensembles,
  shades,
  textiles,
  heels,
  liningOpacity,
  heelStyle,
  liquidSuit,
  selection,
  suitChoices,
  wear,
} from "./intimates.js";
import { equip } from "./wardrobe.js";
import { sundayLook, heelFinish } from "./sunday.js";
import "./boutique.css";

const liningLimit = Math.round((1 - liningOpacity) * 100);
let department = "sets";
export function editPiece(slot, openTab) {
  department = slot;
  openTab?.("Lingerie");
}
function card(ui, parent, id, name, caption, active, choose) {
  const b = ui.button(parent, "", choose, active);
  b.title = name;
  const img = ui.el(b, "img");
  img.alt = "";
  img.src = "/thumbs/int-" + id + ".webp";
  ui.el(b, "b", name);
  ui.el(b, "small", caption);
}
function colors(ui, parent, style, initial, title) {
  const { el, button, control, change } = ui;
  const row = el(parent, "div", null, "dyes");
  for (const [label, color] of Object.entries(shades)) {
    const b = button(
      row,
      "",
      () => change(() => (style.color = color)),
      (style.color ?? initial) === color,
    );
    b.style.background = color;
    b.title = label;
    b.setAttribute("aria-label", label);
  }
  const input = control(row, style, "color", title, initial, true);
  input.parentElement.title = title;
  // The color wheel has an accessible name on the input itself.
  input.parentElement.firstChild.remove();
  input.addEventListener("input", () =>
    row
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", "false")),
  );
}
function select(ui, parent, name, items, style, field, initial) {
  const label = ui.el(parent, "label", name),
    menu = ui.el(label, "select");
  menu.setAttribute("aria-label", name);
  for (const value of items)
    menu.add(new Option(value[0].toUpperCase() + value.slice(1), value));
  menu.value = style[field] ?? initial;
  menu.onchange = () => ui.change(() => (style[field] = menu.value));
}
function suitOptions(ui, editor, finish, data) {
  const item = pieces.liquid;
  for (const [key, title] of [
    ["cut", "Cut"],
    ["bra", "Bust support"],
    ["feet", "Feet"],
  ])
    select(ui, editor, title, suitChoices[key], finish, key, item[key]);
  ui.control(
    editor,
    finish,
    "opacity",
    "Suit transparency",
    item.opacity,
    false,
    true,
  );
  ui.control(editor, finish, "shine", "Suit gloss", item.shine);
  ui.control(editor, finish, "tension", "Seam tension", item.tension);
  ui.el(
    editor,
    "p",
    "The built-in bra lifts and gathers the bust. Push-up gives the most lift. Transparency affects the entire suit, including the feet.",
  );
  ui.button(editor, "Match stilettos", () =>
    ui.change(() => {
      equip(data, "shoes", "heels");
      (data.shoeStyle ??= {}).heels = {
        type: 1,
        height: heels[1][1],
        pattern: "patent",
        color: finish.color ?? item.color,
      };
    }),
  ).className = "coordinate";
}

function hoseOptions(ui, editor, finish, data) {
  const item = pieces[data.layers.lingerie.hose];
  ui.control(
    editor,
    finish,
    "opacity",
    "Pantyhose transparency",
    item.opacity,
    false,
    true,
  );
  ui.control(
    editor,
    finish,
    "gussetColor",
    "Gusset color",
    item.gussetColor,
    true,
  );
  ui.control(
    editor,
    finish,
    "gussetOpacity",
    "Gusset transparency",
    item.gussetOpacity,
    false,
    true,
  );
  const row = ui.el(editor, "div", null, "chips");
  for (const [slot, label, id] of [
    ["bra", "bra", "softcup"],
    ["brief", "briefs", "hip"],
  ]) {
    const on = !!selection(data, slot);
    ui.button(
      row,
      (on ? "Remove " : "Add ") + label,
      () =>
        ui.change(() => {
          if (on) delete data.layers.lingerie[slot];
          else wear(data, [id]);
        }),
      on,
    );
  }
  ui.el(
    editor,
    "p",
    `Briefs sit under the nylon. With an opaque top, keep gusset transparency at ${liningLimit}% or less for studio skin. A lined babydoll or opaque briefs allow the full gusset range.`,
  );
}

export function featuredLooks(ui, data, focus) {
  const b = ui.button(ui.root, "Easter Sunday", () => {
    ui.change(() => sundayLook(data));
    focus("body");
  });
  b.className = "currentCut";
  b.setAttribute("aria-label", "Easter Sunday");
  const img = ui.el(b, "img");
  img.src = "/thumbs/part-sunday.webp";
  img.alt = "";
  b.prepend(img);
  ui.el(b, "small", "Wear full look");
  ui.el(
    ui.root,
    "p",
    "Includes Sunday Best makeup, matching nails, pearls, a watch, a wedding band and a purse. Edit pieces in Wardrobe and Jewelry.",
  );
  featuredPiece(ui, data, focus, pieces.liquid, !!liquidSuit(data));
  featuredPiece(
    ui,
    data,
    focus,
    pieces.vintage,
    selection(data, "hose")?.id === "vintage",
  );
}
function featuredPiece(ui, data, focus, item, active) {
  const { root, el, button, change } = ui;
  const l = data.layers;
  const row = button(
    root,
    item.name,
    () => {
      change(() => {
        if (active) {
          delete l.lingerie[item.slot];
          delete l.solo;
        } else wear(data, [item.id]);
      });
      if (!active) focus("body");
    },
    active,
  );
  row.className = "currentCut";
  row.setAttribute("aria-label", item.name);
  const img = el(row, "img");
  img.alt = "";
  img.src = "/thumbs/int-" + item.id + ".webp";
  row.prepend(img);
  el(row, "small", active ? "Remove" : "Wear");
  if (active) {
    const editor = el(root, "section", null, "fitting");
    const finish = ((l.finishes ??= {})[item.id] ??= {});
    colors(
      ui,
      editor,
      finish,
      item.color,
      item.suit ? "Suit color" : "Pantyhose color",
    );
    if (item.suit) suitOptions(ui, editor, finish, data);
    else {
      hoseOptions(ui, editor, finish, data);
      button(editor, "Reset pantyhose", () =>
        change(() => delete l.finishes[item.id]),
      ).className = "coordinate";
    }
  }
}
export function boutique(ui, data, redraw) {
  const { root, el, button, control, change } = ui;
  const l = data.layers,
    items = l.lingerie || {};
  const go = (slot) => {
    department = slot;
    redraw();
    root.scrollTop = 0;
  };
  const nav = el(root, "div", null, "departments");
  for (const [slot, title] of Object.entries(departments))
    button(nav, title, () => go(slot), department === slot);
  const selected = Object.values(items)
    .map((id) => pieces[id])
    .filter(Boolean);
  if (selected.length) {
    const row = el(root, "div", null, "tryon");
    for (const item of selected) {
      const b = button(
        row,
        item.name,
        () => go(item.slot),
        department === item.slot,
      );
      b.style.setProperty("--dye", l.finishes?.[item.id]?.color ?? item.color);
    }
    button(row, "Clear", () =>
      change(() => {
        delete l.lingerie;
        delete l.solo;
      }),
    );
  }
  const item = pieces[items[department]];
  if (item) {
    const editor = el(root, "section", null, "fitting");
    const title = el(editor, "div", null, "lineup");
    el(title, "b", item.name);
    button(title, "Reset", () => change(() => delete l.finishes[item.id]));
    button(title, "Remove", () =>
      change(() => {
        delete items[department];
        delete l.solo;
      }),
    );
    const finish = ((l.finishes ??= {})[item.id] ??= {});
    colors(
      ui,
      editor,
      finish,
      item.color,
      item.pantyhose ? "Pantyhose color" : "Custom color",
    );
    if (selected.length > 1)
      button(editor, "Match color across set", () =>
        change(() => {
          for (const piece of selected)
            (l.finishes[piece.id] ??= {}).color = finish.color ?? item.color;
        }),
      ).className = "coordinate";
    if (item.suit) suitOptions(ui, editor, finish, data);
    else if (item.pantyhose) hoseOptions(ui, editor, finish, data);
    else {
      select(ui, editor, "Fabric", textiles, finish, "fabric", item.fabric);
      if (!item.nightie)
        control(
          editor,
          finish,
          "trim",
          "Trim color",
          item.trim ?? finish.color ?? item.color,
          true,
        );
      control(
        editor,
        finish,
        "opacity",
        "Transparency",
        item.opacity,
        false,
        true,
      );
    }
    if (item.nightie)
      el(
        editor,
        "p",
        "One color covers the straps, bodice and hem. Wear alone or layer with stockings.",
      );
    if (item.slot === "slip")
      el(
        editor,
        "p",
        `At 0–${liningLimit}% babydoll transparency, the lining keeps studio skin at any pantyhose or gusset setting.`,
      );
    if (item.id === "cone") {
      const row = el(editor, "div", null, "chips");
      for (const [name, color, trim] of [
        ["White", "#fffdf8", "#d6c9bd"],
        ["Beige", "#e1c1a0", "#b79678"],
      ])
        button(
          row,
          name,
          () => change(() => Object.assign(finish, { color, trim })),
          (finish.color ?? item.color) === color,
        );
    }
    if (item.fittedCup) {
      const patch = item.id === "pasties";
      if (patch)
        select(ui, editor, "Shape", pastieShapes, finish, "shape", item.shape);
      control(
        editor,
        finish,
        "cup",
        patch ? "Pastie size" : "Cup size",
        item.cup,
      );
      if (!patch)
        el(editor, "p", "Adjust fabric coverage independently of breast size.");
    }
    if (item.lift)
      control(
        editor,
        finish,
        "support",
        item.fittedCup && item.id !== "pushUp" ? "Support" : "Push-up lift",
        item.lift,
      );
    if (["brief", "bra"].includes(department))
      el(
        editor,
        "p",
        "0 is solid, 100 is clear. Other layers keep their own settings.",
      );
  }
  const grid = el(root, "div", null, "merch");
  if (department === "sets") {
    for (const [key, [title, ...ids]] of Object.entries(ensembles)) {
      const active =
        ids.length === selected.length &&
        ids.every((id) => items[pieces[id].slot] === id);
      card(
        ui,
        grid,
        key,
        title,
        ids.length + " pieces · " + pieces[ids[0]].fabric,
        active,
        () => {
          change(() => wear(data, ids, true));
          root.scrollTop = 0;
        },
      );
    }
  } else {
    for (const p of Object.values(pieces).filter(
      (p) =>
        p.slot === department &&
        (department !== "bra" || braStyles.includes(p.id)),
    )) {
      card(
        ui,
        grid,
        p.id,
        p.name,
        (l.finishes?.[p.id]?.fabric ?? p.fabric) +
          (p.nightie ? " · Wear alone" : ""),
        item === p,
        () => {
          change(() => wear(data, [p.id]));
          root.scrollTop = 0;
        },
      );
    }
  }
}
export function shoePanel(ui, data) {
  const { root, el, button, change, remember, sync } = ui;
  const current = heelStyle(data);
  el(root, "h3", "Heel collection");
  const grid = el(root, "div", null, "merch pumps");
  const boot = current && data.shoeStyle.heels?.boot;
  card(
    ui,
    grid,
    "boot",
    "Thigh-high stiletto boots",
    (boot ? current.height : 10) + " cm",
    !!boot,
    () =>
      change(() => {
        equip(data, "shoes", "heels");
        data.shoeStyle.heels = {
          ...heelFinish,
          boot: true,
          height: 10,
          color: "#211925",
        };
      }),
  );
  heels.forEach(([name, height, , material], type) => {
    card(
      ui,
      grid,
      "pump" + type,
      name,
      (current?.type === type ? current.height : height) + " cm",
      !boot && current?.type === type,
      () =>
        change(() => {
          equip(data, "shoes", "heels");
          data.shoeStyle.heels = { type, height, pattern: material };
        }),
    );
  });
  if (data.shoes === "none") return;
  const editor = el(root, "section", null, "fitting");
  const style = (data.shoeStyle[data.shoes] ??= {});
  const row = el(editor, "div", null, "lineup");
  el(
    row,
    "b",
    boot
      ? "Thigh-high stiletto boots"
      : current
        ? heels[current.type][0]
        : "Shoe color",
  );
  button(row, "Reset", () => change(() => delete data.shoeStyle[data.shoes]));
  button(row, "Barefoot", () => change(() => equip(data, "shoes", "none")));
  if (current) {
    const label = el(editor, "label", "Heel height"),
      output = el(label, "output"),
      input = el(editor, "input");
    input.type = "range";
    input.min = 2;
    input.max = 10;
    input.value = current.height;
    input.setAttribute("aria-label", "Heel height");
    function show() {
      output.value = input.value + " cm";
      grid.querySelector("[aria-pressed=true] small").textContent =
        output.value;
      input.setAttribute("aria-valuetext", output.value);
      input.style.setProperty("--x", (input.value - 2) * 12.5 + "%");
    }
    show();
    let editing = false;
    input.oninput = () => {
      if (!editing) remember();
      editing = true;
      style.height = Number(input.value);
      show();
      sync();
    };
    input.onchange = () => (editing = false);
    select(
      ui,
      editor,
      "Finish",
      ["patent", "nappa", "leather"],
      style,
      "pattern",
      current.pattern,
    );
  }
  colors(ui, editor, style, current?.color ?? "#ffffff", "Shoe color");
}

import {
  basePieces,
  baseStyle,
  fittingSettings,
  setTopless,
} from "./basics.js";
import { noClothing } from "./wardrobe.js";

export function basicPanel(ui, data, focus) {
  const { root, el, section, button, control, change } = ui;
  const on = !!data.layers.topless;
  const row = el(root, "div", null, "baseActions");
  const active = basePieces(fittingSettings(data));
  button(
    row,
    "Bare Minimum",
    () => change(() => equip(data, "outfit", "none")),
    !!active.top && !!active.bottom,
  );
  button(
    row,
    "No clothing",
    () => change(() => equip(data, "outfit", noClothing)),
    data.outfit === noClothing,
  );
  if (
    data.outfit !== noClothing &&
    (on ||
      !selection(data, "hose")?.pantyhose ||
      selection(data, "bra") ||
      data.layers.top)
  )
    button(
      row,
      on ? "Restore top" : "Topless",
      () => change(() => setTopless(data, !on)),
      on,
    );
  if (on) {
    const note = el(root, "div", null, "outfitNote");
    button(note, "Inspect breasts", focus);
  }
  if (data.outfit === noClothing) return;
  if (active.top || active.bottom)
    el(
      root,
      "p",
      "Micro set · 0 is solid, 100 is clear. Expand each piece for color and fit.",
    );
  for (const slot of ["top", "bottom"]) {
    if (!active[slot]) continue;
    const top = slot === "top",
      title = top ? "Micro top" : "Micro bottom";
    const style = (data.basics[slot] ??= {});
    control(
      root,
      style,
      "opacity",
      (top ? "Top" : "Bottom") + " transparency",
      1,
      false,
      true,
    );
    const box = section(title);
    box.classList.add("baseFold");
    const editor = el(box, "section", null, "fitting");
    const summary = box.firstChild;
    summary.style.setProperty("--fabric", active[slot].color);
    colors(ui, editor, style, baseStyle.color, title + " color");
    editor
      .querySelector("input[type=color]")
      .addEventListener("input", () =>
        summary.style.setProperty("--fabric", style.color),
      );
    select(ui, editor, "Fabric", textiles, style, "fabric", baseStyle.fabric);
    control(
      editor,
      style,
      "trim",
      title + " trim",
      style.color ?? baseStyle.color,
      true,
    );
    control(
      editor,
      style,
      "coverage",
      top ? "Cup coverage" : "Panel coverage",
      baseStyle.coverage,
    );
    if (!top) {
      control(editor, style, "rise", "Waist height", 0.4);
      control(editor, data, "gusset", "Gusset width");
    }
    const tools = el(editor, "div", null, "chips");
    if (active.top && active.bottom)
      button(tools, "Match colors", () =>
        change(() => {
          const other = (data.basics[top ? "bottom" : "top"] ??= {});
          other.color = style.color ?? baseStyle.color;
          if (style.trim) other.trim = style.trim;
          else delete other.trim;
        }),
      );
    button(tools, "Reset " + (top ? "top" : "bottom"), () =>
      change(() => {
        data.basics[slot] = {};
        if (!top) data.gusset = 0.5;
      }),
    );
  }
}
