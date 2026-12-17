import { anatomy, fatGroups } from "./tissue.js";
export function ui(root, { remember, sync, change }) {
  const el = (parent, tag, text, cls) => {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    parent.append(e);
    return e;
  };
  const button = (parent, text, on, active) => {
    const b = el(parent, "button", text);
    b.onclick = on;
    if (active != null) b.setAttribute("aria-pressed", String(active));
    return b;
  };
  function section(label, open = false) {
    const box = el(root, "details", null, "fold");
    box.open = open;
    el(box, "summary", label);
    return box;
  }
  function control(
    parent,
    obj,
    key,
    name,
    initial = 0.5,
    color = false,
    reverse = false,
  ) {
    const label = el(parent, "label", name),
      output = el(label, "output");
    const input = el(color ? label : parent, "input");
    input.type = color ? "color" : "range";
    input.setAttribute("aria-label", name);
    const scale = (value) => (reverse ? 1 - value : value);
    const paint = () => {
      input.value = color
        ? (obj[key] ?? initial)
        : Math.round(scale(obj[key] ?? initial) * 100);
      if (!color) {
        output.value = input.value;
        input.style.setProperty("--x", input.value + "%");
      }
    };
    paint();
    let first = true;
    input.oninput = () => {
      if (first) remember();
      first = false;
      obj[key] = color ? input.value : scale(input.value / 100);
      paint();
      sync();
    };
    input.onchange = () => (first = true);
    input.ondblclick = () =>
      change(() => {
        delete obj[key];
      });
    return input;
  }
  return { root, button, el, control, section, change, remember, sync };
}
export function regions(tab) {
  if (tab === "Arms") return ["Arms & hands"];
  if (tab === "Legs") return ["Legs & feet"];
  if (tab === "Abdomen") return ["Abdomen & pelvis"];
  if (tab === "Glutes") return ["Lower back & sacrum"];
  return tab === "Distribution"
    ? fatGroups
    : tab === "Jaw"
      ? ["Chin", "Jawline & neck"]
      : anatomy[tab]
        ? [tab]
        : [];
}
export function anatomyPanel(tab, { section, control, root, el }, data) {
  const featured =
    tab === "Distribution"
      ? [
          "Upper back rolls",
          "Bra-line fold",
          "Lower back rolls",
          "Back waist fullness",
          "Back roll drop",
          "Love handles",
          "Flanks",
          "Underarm folds",
          "Lumbar pads",
          "Upper glutes",
        ]
      : [];
  if (tab === "Distribution") {
    el(root, "h3", "Fat distribution & folds");
    el(
      root,
      "p",
      "Use fullness for volume and drop for how low the roll sits. Double-click a slider to return it to 50.",
    );
  }
  if (featured.length) {
    el(root, "h3", "Back & waist");
    for (const key of featured) control(root, data.tissue, key, key);
  }
  regions(tab).forEach((region, i) => {
    const parent =
      region === tab
        ? root
        : section(region, !i && ["Distribution", "Arms", "Legs"].includes(tab));
    if (parent === root)
      el(root, "h3", tab === "Shoulders" ? "Skeletal frame" : "Contour");
    for (const key in anatomy[region]) {
      if (featured.includes(key) || (tab === "Jaw" && key.startsWith("Jowl ")))
        continue;
      control(parent, data.tissue, key, key);
    }
  });
}
