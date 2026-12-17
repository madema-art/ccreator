// Native choices use the same iris artwork as the model. The hex values
// seed the custom color picker when the current choice is a texture.
export const irises = {
  blackbrown: ["Black brown", "#2d1913"],
  darkbrown: ["Dark brown", "#502819"],
  brown: ["Brown", "#84442d"],
  brownlight: ["Amber", "#ad7838"],
  green: ["Green", "#47734b"],
  gray_green: ["Gray green", "#849989"],
  bluegreen: ["Turquoise", "#57b9ac"],
  lightblue: ["Light blue", "#74b1cd"],
  blue: ["Blue", "#376687"],
  deepblue: ["Deep blue", "#4d4878"],
  grey: ["Gray", "#9daba9"],
  ice: ["Ice", "#bce0ce"],
};
const brows = {
  Black: "#211c1a",
  Espresso: "#432c23",
  Brown: "#674233",
  Auburn: "#904c31",
  Blonde: "#b08959",
  Taupe: "#988576",
  Gray: "#837d79",
  Silver: "#d9d4cc",
};
export const customIris = (value) =>
  typeof value === "string" && /^#[\da-f]{6}$/i.test(value);

export function colorPanel({ root, el, button, change }, data, eyes) {
  const box = el(root, "div", null, "faceColor");
  const title = eyes ? "Eye color" : "Eyebrow color";
  const heading = el(box, "div", null, "colorHeading");
  el(heading, "b", title);
  const current = eyes ? data.eyes : data.portrait.browColor;
  const choices = eyes
    ? Object.entries(irises)
    : Object.entries(brows).map(([name, hex]) => [hex, [name, hex]]);
  const active = choices.find(([id]) => id === current);
  const value = active?.[1][1] ?? current ?? "#76503c";
  const caption = el(
    heading,
    "span",
    active?.[1][0] ?? (current ? value.toUpperCase() : "Default"),
  );
  const set = (color) =>
    change(() => {
      if (eyes) data.eyes = color;
      else if (color) data.portrait.browColor = color;
      else delete data.portrait.browColor;
    });
  const swatches = el(box, "div", null, eyes ? "irisColors" : "browColors");
  for (const [id, [name, hex]] of choices) {
    const b = button(swatches, "", () => set(id), current === id);
    b.title = name;
    b.setAttribute("aria-label", name + " " + (eyes ? "eyes" : "eyebrows"));
    const dot = el(b, "span");
    dot.style.backgroundColor = hex;
    if (eyes) {
      dot.style.backgroundImage =
        "url(/assets/textures/eyes_" +
        (id === "gray_green" ? "grey" : id) +
        ".png)";
      if (id === "gray_green") dot.className = "grayGreen";
    }
    b.onmouseenter = () => (caption.textContent = name);
    b.onmouseleave = () =>
      (caption.textContent =
        active?.[1][0] ?? (current ? value.toUpperCase() : "Default"));
  }
  const row = el(box, "div", null, "customDye");
  const label = el(row, "label", "Custom color");
  const input = el(label, "input");
  input.type = "color";
  input.setAttribute("aria-label", title);
  input.value = value;
  input.oninput = () => (caption.textContent = input.value.toUpperCase());
  input.onchange = () => set(input.value);
  if (!eyes) button(row, "Default", () => set(null), !current);
}

// Ara's paired irises occupy two discs in a 1024-square atlas.
// Keep the pupil, dark limbal ring, sclera and catchlights intact.
export function dyeIris(bytes, width, height, hex) {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16));
  for (const [cx, cy] of [
    [0.707, 0.297],
    [0.293, 0.703],
  ]) {
    for (
      let y = Math.floor((cy - 0.12) * height);
      y < (cy + 0.12) * height;
      y++
    )
      for (
        let x = Math.floor((cx - 0.12) * width);
        x < (cx + 0.12) * width;
        x++
      ) {
        const r = Math.hypot((x + 0.5) / width - cx, (y + 0.5) / height - cy);
        const i = 4 * (y * width + x);
        const light = (bytes[i] + 2 * bytes[i + 1] + bytes[i + 2]) / 4;
        const mix = Math.max(
          0,
          Math.min(
            1,
            (r - 0.029) / 0.009,
            (0.117 - r) / 0.014,
            (light - 14) / 28,
            (246 - light) / 34,
          ),
        );
        if (!mix) continue;
        for (let k = 0; k < 3; k++) {
          const tone = (rgb[k] * light) / 154 + Math.max(0, light - 174) * 0.38;
          bytes[i + k] += mix * (tone - bytes[i + k]);
        }
      }
  }
}

// Preserve the transparent hair mask and variation along the strands.
// Normalize pigment relative to each style's own base texture.
export function dyeBrow(bytes, hex) {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16));
  let weight = 0,
    total = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    weight += bytes[i + 3];
    total += (bytes[i + 3] * (bytes[i] + 2 * bytes[i + 1] + bytes[i + 2])) / 4;
  }
  const mean = total / (weight || 1);
  for (let i = 0; i < bytes.length; i += 4) {
    if (!bytes[i + 3]) continue;
    const light = (bytes[i] + 2 * bytes[i + 1] + bytes[i + 2]) / 4;
    const grain = Math.min(1.65, (light + 22) / (mean + 22));
    for (let k = 0; k < 3; k++) bytes[i + k] = rgb[k] * grain;
  }
}
