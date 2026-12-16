import { isLayered, finishes } from "./pixie-cuts.js";
import { classicFive, salon } from "./salon.js";
import { Color, Vector3 } from "three";

const fringeCuts = new Set([
  classicFive,
  "salonSpike",
  "salonFeathered",
  "salonCrop",
  "salonBob",
  "salonCurtain",
  "salonShag",
  "salonRinglets",
  "short02",
]);
export const hasFringe = (hair) =>
  isLayered(hair) || fringeCuts.has(hair) || hair.endsWith("_with_bangs");
const signed = (d, k) => 2 * (d?.[k] ?? 0.5) - 1;
const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export function pixiePalette(tint, design = {}) {
  const base = new Color(tint && tint !== "#ffffff" ? tint : "#e0aa6a");
  const root = design.rootColor
    ? new Color(design.rootColor)
    : base.clone().multiplyScalar(0.23);
  const lightness = base.getHSL({}).l;
  const highlight = design.highlightColor
    ? new Color(design.highlightColor)
    : base
        .clone()
        .lerp(new Color("#fff6dd"), Math.min(1, lightness ** 2 * 1.42));
  return { base, root, highlight };
}

export function cutPanel({ root, control, section, el, change, button }, data) {
  if (data.hair === "none") return;
  const d = data.hairDesign;
  const styled = Object.hasOwn(salon, data.hair);
  const row = el(root, "label", null, "bangs");
  const toggle = el(row, "input");
  toggle.type = "checkbox";
  toggle.checked = (d.bangs ?? Number(hasFringe(data.hair))) >= 0.5;
  toggle.onchange = () => change(() => (d.bangs = Number(toggle.checked)));
  el(row, "span", "Bangs");
  const knobs = (box, items) => {
    for (const [k, name] of Object.entries(items)) control(box, d, k, name);
  };
  if (toggle.checked) {
    const fringe = section("Bangs & sweep", true);
    knobs(fringe, {
      fringeLength: "Bangs length",
      fringeWidth: "Bangs width",
      sweep: "Bangs sweep",
      split: "Part opening",
    });
  }
  const lengths = section("Section lengths", true);
  knobs(lengths, {
    length: "Overall length",
    crown: "Crown length",
    left: "Left side length",
    right: "Right side length",
    back: "Back length",
  });
  const feathered = isLayered(data.hair);
  const styling = section(styled ? "Shape & highlights" : "Shape & texture");
  knobs(styling, {
    volume: "Volume",
    wave: "Wave depth",
    frequency: "Wave frequency",
    ...(styled
      ? { highlights: "Highlights", roots: "Root depth", texture: "Flyaways" }
      : {}),
    ...(feathered ? { feathering: "Feathering", density: "Hair density" } : {}),
    ...(data.hair === "salonSpike" || feathered
      ? { spikes: "Spike height" }
      : {}),
  });
  if (feathered) {
    const palette = el(styling, "div", null, "chips");
    for (const [title, { hairTint, ...mix }] of Object.entries(finishes))
      button(palette, title, () =>
        change(() => {
          data.hairTint = hairTint;
          Object.assign(d, mix);
        }),
      );
    knobs(styling, { gray: "Gray strands", silver: "Silver strands" });
    control(styling, d, "grayColor", "Gray color", "#aaa49c", true);
    control(styling, d, "silverColor", "Silver color", "#f5f2ed", true);
    const { root, highlight } = pixiePalette(data.hairTint);
    control(
      styling,
      d,
      "rootColor",
      "Root color",
      "#" + root.getHexString(),
      true,
    );
    control(
      styling,
      d,
      "highlightColor",
      "Highlight color",
      "#" + highlight.getHexString(),
      true,
    );
    button(styling, "Restore golden blonde", () =>
      change(() => {
        data.hairTint = "#ffffff";
        delete d.rootColor;
        delete d.highlightColor;
        for (const k of ["gray", "silver", "grayColor", "silverColor"])
          delete d[k];
        delete d.roots;
        delete d.highlights;
      }),
    );
  }
}

// In head-local coordinates +X is the character's left. Smooth weights at
// the part and nape keep neighbouring locks together along the boundaries.
export function shapePoint(p, design, tip, classic = false) {
  const { x, y, z } = p;
  const back = smooth((-z - 0.18) / 0.77);
  const side = smooth((Math.abs(x) - 0.08) / 0.64);
  const crown = smooth((y - 0.34) / 0.69);
  const ends = tip * (1 - crown);
  const region =
    back * signed(design, "back") +
    (1 - back) * side * signed(design, x < 0 ? "right" : "left");
  const drop = ends * (0.53 + Math.max(0, -y) * 0.49);
  p.y -= drop * (region + (classic ? 0.78 * signed(design, "length") : 0));
  p.y += 0.31 * crown * signed(design, "crown") * (0.45 + 0.55 * tip);
  const wave = signed(design, "wave"),
    freq = signed(design, "frequency");
  const phase = (1 - y) * (7 + 4 * freq) + x * 1.2;
  const ripple = ends * ((0.12 * wave + 0.025 * freq) * Math.sin(phase));
  const volume = classic ? 0.16 * signed(design, "volume") * tip : 0;
  p.x += x * (volume + ripple);
  p.z += z * (volume + ripple);
  return p;
}

// Adjust the guide curve before constructing the strand frames and normals.
export function cutGuides(lock, d, enabled) {
  function body(path, ...args) {
    const points = path.map((p, i) =>
      shapePoint(p.clone(), d, (i / (path.length - 1)) ** 1.6),
    );
    lock(points, ...args);
  }
  function fringe(path, ...args) {
    if (!enabled) return;
    const points = path.map((p, i) => {
      const q = p.clone(),
        t = (i / (path.length - 1)) ** 2;
      const x = q.x;
      q.x +=
        t *
        (0.3 * signed(d, "fringeWidth") * x +
          0.52 * signed(d, "sweep") +
          0.39 * signed(d, "split") * Math.tanh(7 * x));
      q.y -= t * (0.36 + 0.21 * Math.max(0, -q.y)) * signed(d, "fringeLength");
      q.z +=
        t * (0.23 * (x * x - q.x * q.x) + 0.065 * signed(d, "fringeLength"));
      return q;
    });
    lock(points, ...args);
  }
  return { body, fringe };
}

export function addBangs(fringe, volume = 0.5) {
  for (let i = 0; i < 32; i++) {
    const u = (i / 31) * 2 - 1,
      x = 0.78 * u,
      edge = u * u;
    const height = 1.05 + volume * 0.15;
    const V = (...a) => new Vector3(...a);
    fringe(
      [
        V(x * 0.23, 0.9, 0.21),
        V(x * 0.55, height - 0.09 * edge, 0.5),
        V(x * 0.89, 0.81 - 0.12 * edge, 0.91 - 0.22 * edge),
        V(x, 0.48 - 0.12 * edge, 1.07 - 0.27 * edge),
        V(
          x + 0.04 * Math.sin(i * 1.77),
          0.19 - 0.16 * edge + 0.045 * Math.sin(i * 2.2),
          1.11 - 0.32 * edge,
        ),
      ],
      0.055 + 0.015 * Math.sin(i * 4),
      20,
    );
  }
}
