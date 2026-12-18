import { lilac, plum } from "./sunday.js";
import { pieces as lingerie } from "./intimates.js";
import { pieces, jewels } from "./garments.js";
import { outfitParts, looks, noClothing } from "./wardrobe.js";
const pretty = (id) =>
  id === "sunday"
    ? "Easter Sunday dress"
    : id.replaceAll("_", " ").replace(/^./, (l) => l.toUpperCase());
const fabrics = [
  "solid",
  "linen",
  "denim",
  "satin",
  "leather",
  "lace",
  "foil",
  "velvet",
  "jersey",
  "suiting",
  "pinstripe",
  "striped",
  "tropical",
  "ankara",
];
export function wardrobePanel(ui, data, gallery, edit) {
  const { root, el, button, section, control, change } = ui,
    l = data.layers;
  const slots = {
    top: "Tops",
    bottom: "Bottoms",
    dress: "Dresses",
    jacket: "Outerwear",
  };
  const parts = outfitParts(data);
  el(root, "h3", "Wearing");
  const items = {};
  for (const [slot, id] of Object.entries(l.lingerie || {})) items[slot] = id;
  const covered = (slot) =>
    (slot === "top" && l.lingerie?.bra && parts.top === "bikini_top") ||
    (slot === "bottom" &&
      l.lingerie?.brief &&
      parts.bottom === "bikini_bottom");
  if (
    data.outfit !== noClothing &&
    data.outfit !== "none" &&
    !Object.hasOwn(looks, data.outfit)
  )
    items.Outfit = data.outfit;
  for (const slot in slots)
    if (parts[slot] && !covered(slot)) items[slot] = parts[slot];
  if (data.shoes !== "none") items.Shoes = data.shoes;
  if (!Object.keys(items).length)
    el(
      root,
      "p",
      data.outfit === noClothing
        ? "No clothing · Barefoot"
        : data.layers.topless
          ? "Topless · Micro bottom"
          : "Bare Minimum · Barefoot",
    );
  if (l.solo)
    button(root, "Show all layers", () => change(() => delete l.solo));
  const editors = {};
  for (const [slot, id] of Object.entries(items)) {
    if (
      l.topless &&
      ["bra", "top", "slip", "body", "dress", "jacket", "Outfit"].includes(slot)
    )
      continue;
    const row = el(root, "article", null, "worn"),
      image = el(row, "img");
    const piece = lingerie[id];
    const boot =
      slot === "Shoes" && id === "heels" && data.shoeStyle.heels?.boot;
    image.src = boot
      ? "/thumbs/int-boot.webp"
      : "/thumbs/" +
        (piece ? "int-" : slots[slot] ? "part-" : "") +
        id +
        ".webp";
    image.alt = "";
    const info = el(row, "div");
    el(
      info,
      "b",
      boot ? "Thigh-high stiletto boots" : (piece?.name ?? pretty(id)),
    );
    const buttons = el(info, "div");
    const hidden = l.solo ? l.solo !== slot : l["hide" + slot];
    button(buttons, hidden ? "Show" : "Hide", () =>
      change(() => {
        delete l.solo;
        l["hide" + slot] = !hidden;
      }),
    );
    button(buttons, l.solo === slot ? "All" : "Solo", () =>
      change(() => {
        l.solo = l.solo === slot ? "" : slot;
      }),
    );
    if (piece || slot === "Shoes") button(buttons, "Edit", () => edit(slot));
    if (slots[slot])
      button(buttons, "Edit", () => {
        editors[slot].open = true;
        editors[slot].scrollIntoView({ block: "nearest" });
      });
    button(buttons, "Remove", () =>
      change(() => {
        delete l.solo;
        if (slot === "Outfit" || slot === "Shoes")
          data[slot.toLowerCase()] = "none";
        else if (piece) delete l.lingerie[slot];
        else l[slot] = "";
      }),
    );
  }
  el(
    root,
    "p",
    data.outfit === noClothing
      ? "Choose a piece to dress your character again."
      : "Dresses replace tops and bottoms while visible. Edit the default pieces above. Topless temporarily hides upper layers. Export uses the visible layers.",
  );
  for (const [slot, label] of Object.entries(slots)) {
    const box = (editors[slot] = section(label));
    const chosen = parts[slot];
    if (chosen && !covered(slot)) {
      const styles = (l.styles ??= {});
      const style = (styles[chosen] ??= {});
      control(
        box,
        style,
        "color",
        "Garment color",
        chosen === "sunday" ? lilac : "#51424b",
        true,
      );
      if (chosen === "sunday")
        control(box, style, "trim", "Sash and ribbon", plum, true);
      const line = el(box, "label", "Fabric"),
        select = el(line, "select");
      select.add(new Option("Original", ""));
      for (const name of chosen.startsWith("bikini_")
        ? ["solid", "satin", "lace", "foil", "velvet", "ankara", "leopard"]
        : fabrics)
        select.add(new Option(pretty(name), name));
      select.value = style.pattern || "";
      select.onchange = () =>
        change(() => {
          if (select.value) style.pattern = select.value;
          else delete style.pattern;
        });
      button(box, "Restore material", () =>
        change(() => delete styles[chosen]),
      );
    }
    gallery(
      box,
      pieces[slot].map((id) => ({ id: "part-" + id, name: pretty(id) })),
      chosen ? "part-" + chosen : "",
      (id) =>
        change(() => {
          if (data.outfit !== "none" && !Object.hasOwn(looks, data.outfit))
            data.outfit = "none";
          delete l.solo;
          delete l.hideOutfit;
          delete l["hide" + slot];
          if (slot !== "bottom") delete l.topless;
          if (slot !== "jacket" && l.lingerie?.body === "liquid")
            delete l.lingerie.body;
          l[slot] = id.slice(5);
          if (l.lingerie && l[slot] === "bikini_top") delete l.lingerie.bra;
          if (l.lingerie && l[slot] === "bikini_bottom")
            delete l.lingerie.brief;
          if (slot === "top" || slot === "bottom") l.hidedress = true;
        }),
    );
  }
}
export function jewelryPanel({ root, el, button, section, change }, data) {
  el(root, "h3", "Earrings");
  function buttons(parent, items, key) {
    const grid = el(parent, "div", null, "chips");
    for (const id of items)
      button(
        grid,
        id === "watch_gold" ? "Ladies’ gold watch" : pretty(id),
        () =>
          change(() => {
            if (key === "earrings") delete data.adornments.ear;
            data[key] = id;
          }),
        data[key] === id,
      );
  }
  buttons(
    root,
    ["none", "studs", "small_hoops", "big_hoops", "pearl_drops"],
    "earrings",
  );
  buttons(root, ["gold", "silver"], "earringMetal");
  el(root, "p", "Select multiple pieces. Select an item again to remove it.");
  for (const [name, ids] of Object.entries(jewels)) {
    const grid = el(section(name, true), "div", null, "chips");
    for (const id of ids) {
      const on = data.accessories.includes(id);
      button(
        grid,
        id === "watch_gold" ? "Ladies’ gold watch" : pretty(id),
        () =>
          change(() => {
            data.accessories = on
              ? data.accessories.filter((x) => x !== id)
              : [...data.accessories, id];
          }),
        on,
      );
    }
  }
}
