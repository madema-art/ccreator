import { paintArch, maturity } from "./portrait-detail.js";
import { paintGroom, moundFit } from "./grooming.js";
import { skinDetail } from "./skin-detail.js";
import { paintAreolas } from "./areola.js";
// Fixed MakeHuman UV atlas. Coordinates below are local to the rotated face island.
export const details = {
  Imperfections: [
    "Freckles",
    "Moles",
    "Birthmarks",
    "Acne",
    "Acne scars",
    "Healed scar",
    "Facial redness",
    "Broken capillaries",
    "Dark circles",
    "Under-eye bags",
    "Uneven pigmentation",
  ],
  "Aging & texture": [
    "Crow’s feet",
    "Lip lines",
    "Smile creases",
    "Lower lid lines",
    "Fine lines",
    "Deep wrinkles",
    "Dryness",
    "Pores",
    "Crepiness",
    "Age spots",
    "Sun damage",
    "Roughness",
  ],
  "Body details": [
    "Cellulite",
    "Varicose veins",
    "Spider veins",
    "Stretch marks",
    "Uneven tanning",
    "Elbows",
    "Knees",
    "Knuckles",
  ],
};
export function baseline(key, age) {
  const strength = {
    "Fine lines": 0.95,
    "Deep wrinkles": 0.72,
    "Age spots": 0.7,
    Crepiness: 0.7,
    Dryness: 0.5,
    "Dark circles": 0.36,
    "Under-eye bags": 0.58,
    "Sun damage": 0.37,
  };
  return Math.max(0, age * 2 - 1) * (strength[key] || 0);
}
export const cosmetics = {
  Lips: { Lipstick: "#9d2745", "Lip liner": "#681833", Gloss: "#fff2e2" },
  Eyes: {
    Shadow: "#763e65",
    Liner: "#221522",
    Wing: "#181324",
    "Lower lid": "#673a49",
    Mascara: "#241d22",
  },
  Brows: { Pencil: "#442919", Powder: "#57372b" },
  Cheeks: {
    Blush: "#d34856",
    Bronzer: "#8d452f",
    Contour: "#64362c",
    Highlighter: "#fff1d8",
  },
  Complexion: { Foundation: null, Concealer: null },
  Creative: { Glitter: "#ffe7a8", "Face paint": "#42cef3" },
};
export const looks = {
  "No Makeup": [],
  "Sunday Best": ["a31844", "6c4173", "d9566c", 98, 80, 92, 74, 87, 53, 11],
  "The Escort": ["a40c34", "633d32", "c06054", 100, 72, 89, 46, 100, 76, 8],
  "The Stripper": [
    "e00969",
    "451257",
    "ee4785",
    100,
    97,
    100,
    77,
    100,
    100,
    88,
  ],
  "Go-go Dancer": ["ff492e", "0067b7", "fd7455", 98, 100, 96, 70, 100, 97, 69],
  OnlyFans: ["be486b", "ba7667", "ed7084", 96, 63, 82, 71, 100, 67, 28],
  "Clean Girl": ["ba6c68", "ad7958", "e98776", 25, 15, 8, 31, 55, 0],
  Everyday: ["b55255", "784d37", "d97769", 50, 35, 32, 45, 17, 0],
  "Soft Glam": ["b65568", "975873", "db7162", 64, 55, 46, 55, 39, 23],
  "Full Glam": ["9c1c46", "683b64", "e25f74", 96, 84, 84, 72, 70, 82],
  Influencer: ["ad655b", "915239", "cd6553", 85, 65, 85, 72, 90, 85],
  Nightclub: ["951553", "443482", "dc4e88", 90, 99, 89, 60, 90, 82, 72],
  Bombshell: ["db1a30", "8b4c39", "e36a65", 98, 70, 80, 70, 82, 61],
  "Old Hollywood": ["a80d21", "9e6358", "e46561", 99, 34, 96, 49, 25, 99],
  Gothic: ["390d25", "241723", "873f64", 98, 98, 100, 20, 8, 69],
  Grunge: ["79304a", "473132", "a84c4d", 74, 94, 61, 32, 0, 15],
  Coquette: ["de577b", "e89392", "ff6893", 63, 58, 30, 99, 84, 32, 22],
  Editorial: ["692751", "168997", "c36245", 78, 98, 37, 35, 8, 95],
  Festival: ["cc317b", "6971d9", "f67691", 82, 90, 78, 70, 78, 81, 98],
  "1980s Glam": ["e21879", "287cd1", "fd4769", 89, 95, 74, 96, 51, 67, 37],
  "1990s Supermodel": ["955543", "815747", "b85c50", 86, 59, 75, 61, 25, 43],
};
export function recipe(name) {
  const [lip, eye, cheek, l, s, e, b, g, w, a = 0] = looks[name];
  if (!lip) return {};
  return {
    name,
    Lipstick: l / 100,
    Shadow: s / 100,
    Liner: e / 100,
    Wing: w / 100,
    Blush: b / 100,
    Gloss: g / 100,
    Glitter: a / 100,
    LipstickColor: "#" + lip,
    ShadowColor: "#" + eye,
    BlushColor: "#" + cheek,
    "Lower lid": s / 185,
    Mascara: e / 110,
    Contour: b / 180,
    Highlighter: g / 114,
    Foundation: 0.35,
    "Lip liner": l / 200,
    ...{
      "Sunday Best": {
        Foundation: 0.75,
        Powder: 0.58,
        Pencil: 0.78,
        "Lip liner": 0.85,
        "Lip linerColor": "#681735",
        Mascara: 0.97,
        Concealer: 0.63,
      },
      "The Escort": {
        "Lip liner": 0.82,
        "Lip linerColor": "#570e25",
        Pencil: 0.62,
        Bronzer: 0.38,
        Highlighter: 0.39,
        GlossColor: "#ffded4",
        GlitterColor: "#efb867",
      },
      "The Stripper": {
        Mascara: 1,
        "Lower lid": 0.79,
        ShadowColor: "#521767",
        GlitterColor: "#ffc0ed",
        GlossColor: "#ffe0fa",
        Pencil: 0.78,
        Highlighter: 0.63,
      },
      "Go-go Dancer": {
        "Lower lidColor": "#13c5d9",
        WingColor: "#14206e",
        GlitterColor: "#78f6ff",
        GlossColor: "#fff3dc",
        Mascara: 0.95,
        Highlighter: 0.58,
      },
      OnlyFans: {
        Foundation: 0.64,
        Concealer: 0.48,
        "Lip liner": 0.74,
        "Lip linerColor": "#9d4050",
        GlossColor: "#ffe4f2",
        Highlighter: 0.51,
        Blush: 0.49,
        Powder: 0.55,
      },
    }[name],
  };
}
// Keep the original recipe intact. Changing the finish or tone back to
// Original must restore custom pigment choices without rounding them.
export function completeLook(source = {}) {
  const paint = { ...source };
  const warmth = 2 * (source.Warmth ?? 0.5) - 1;
  const finish = 2 * (source.Finish ?? 0.5) - 1;
  if (warmth) {
    for (const key of [
      "Lipstick",
      "Lip liner",
      "Blush",
      "Shadow",
      "Lower lid",
      "Highlighter",
      "Bronzer",
      "Glitter",
    ]) {
      const color =
        source[key + "Color"] ||
        Object.values(cosmetics).find((g) => key in g)[key];
      const [r, g, b] = color
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16));
      const tint =
        warmth > 0
          ? [0.98 * r + 0.2 * g + 24, g * 0.92 + 0.18 * r, b * 0.65]
          : [
              r * 0.82 + 0.13 * b,
              g * 0.86 + 0.06 * b,
              b * 0.86 + 0.23 * r + 22,
            ];
      paint[key + "Color"] =
        "#" +
        tint
          .map((v, i) =>
            Math.max(
              0,
              Math.min(
                255,
                Math.round(
                  [r, g, b][i] * (1 - Math.abs(warmth)) + v * Math.abs(warmth),
                ),
              ),
            )
              .toString(16)
              .padStart(2, "0"),
          )
          .join("");
    }
  }
  if (finish) {
    for (const [k, boost] of [
      ["Gloss", 0.91],
      ["Highlighter", 0.68],
      ["Glitter", 0.24],
    ]) {
      const amount = source[k] ?? 0;
      const hasColor =
        k === "Gloss"
          ? source.Lipstick
          : k === "Glitter"
            ? amount
            : source.Blush || source.Shadow;
      if (amount || hasColor)
        paint[k] =
          finish < 0
            ? amount * (1 + finish)
            : amount + (1 - amount) * boost * finish;
    }
  }
  return paint;
}

export function paintSurface(hero, settings) {
  const { canvas, bitmap, overlay, material, samples } = hero.atlas,
    { tone, details: skin = {}, paint: raw, seed = 57 } = settings.surface;
  const paint = completeLook(raw);
  const ctx = canvas.getContext("2d", { willReadFrequently: true }),
    w = canvas.width,
    h = canvas.height;
  ctx.drawImage(bitmap, 0, 0, w, h);
  if (tone) {
    // Normalize around the forehead's local luminance, retaining source detail.
    const pixels = ctx.getImageData(0, 0, w, h),
      p = pixels.data;
    let ref = 0;
    for (let i = 0; i < 16; i++) {
      const k =
        4 *
        (Math.floor(((1050 + i) * h) / 2048) * w +
          Math.floor((1630 * w) / 2048));
      ref += (p[k] + 2 * p[k + 1] + p[k + 2]) / 64;
    }
    const [r, g, b] = tone
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16));
    for (let i = 0; i < p.length; i += 4) {
      const light = (p[i] + 2 * p[i + 1] + p[i + 2]) * 0.25;
      const diff = (light - ref) * 0.85;
      p[i] = 8 + r * 0.91 + diff;
      p[i + 1] = 8 + g * 0.91 + diff;
      p[i + 2] = 8 + b * 0.91 + diff;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  const amt = (k) => skin[k] ?? baseline(k, settings.age);
  const intensity = paint.Intensity ?? 1;
  const level = (k) => (paint[k] || 0) * intensity;
  const color = (k) =>
    paint[k + "Color"] ||
    Object.values(cosmetics).find((group) => k in group)?.[k];
  let state = seed;
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  function spot(x, y, rx, ry, c, a, soft = false) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    if (soft) {
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, c);
      gradient.addColorStop(1, c + "00");
      ctx.fillStyle = gradient;
    } else ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function line(x, y, cx, cy, X, Y, c, a, size) {
    if (a <= 0) return;
    ctx.save();
    ctx.strokeStyle = c;
    ctx.globalAlpha = Math.min(1, a);
    ctx.lineCap = "round";
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, X, Y);
    ctx.stroke();
    ctx.restore();
  }
  for (const [x, y, zone] of samples) {
    const n = rand();
    if (zone === "Legs" && n < 0.02) {
      const len = 9 + rand() * 23;
      line(
        x,
        y,
        x - 11,
        y + len * 0.7,
        x + 5,
        y + len,
        "#454079",
        amt("Varicose veins") * 0.45,
        2.5,
      );
      for (let i = 0; i < 5; i++)
        line(
          x,
          y,
          x + 3,
          y + i,
          x + rand() * 24 - 12,
          y + rand() * 21,
          "#8a2643",
          amt("Spider veins") * 0.6,
          0.7,
        );
    }
    if (zone === "Hips" || zone === "Legs") {
      spot(x, y, 5, 4, "#542d25", amt("Cellulite") * 0.37, true);
      spot(x, y + 3, 5, 3, "#ffddcb", amt("Cellulite") * 0.3, true);
    }
    if ((zone === "Hips" || zone === "Torso") && n < 0.03)
      for (let j = 0; j < 4; j++)
        line(
          x + j * 6,
          y,
          x + j * 6 + 4,
          y + 6,
          x + j * 6 + 1,
          y + 17,
          "#ffc7b9",
          amt("Stretch marks") * 0.65,
          1.5,
        );
    if (["Elbows", "Knees", "Knuckles"].includes(zone))
      spot(x, y, 11, 11, "#612c25", amt(zone) * 0.26, true);
    if (n < 0.15)
      spot(x, y, 26, 26, "#913f16", amt("Uneven tanning") * 0.13, true);
  }
  ctx.save();
  ctx.scale(w / 2048, h / 2048);
  ctx.translate(1510, 1298);
  ctx.rotate(-Math.PI / 2);
  const visible = 1 - 0.82 * level("Foundation"),
    under = visible * (1 - 0.86 * level("Concealer"));
  for (const [key, count, r, c, alpha] of [
    ["Pores", 4200, 0.82, "#431d16", 0.41],
    ["Dryness", 1800, 1.3, "#fff9e8", 0.38],
    ["Freckles", 235, 1.85, "#6f321c", 0.86],
    ["Moles", 13, 3.1, "#502319", 0.95],
    ["Age spots", 78, 5, "#864129", 0.6],
    ["Sun damage", 110, 9, "#af4822", 0.33],
    ["Acne", 64, 5, "#be2137", 0.71],
    ["Acne scars", 58, 3, "#63271c", 0.5],
    ["Uneven pigmentation", 125, 13, "#7d4438", 0.33],
  ]) {
    state = seed + key.charCodeAt(0);
    if (!amt(key)) continue;
    for (let i = 0; i < count; i++) {
      let x = rand() * 316 + 82,
        y = key === "Freckles" ? 220 + rand() * 72 : 80 + rand() * 322;
      if (
        (y > 317 && Math.abs(x - 240) < 56) ||
        (Math.abs(y - 205) < 22 && Math.abs(Math.abs(x - 240) - 73) < 38)
      )
        continue;
      let a = amt(key) * visible * (0.4 + 0.6 * rand()) * alpha,
        rad = r * (0.42 + rand());
      spot(x, y, rad, rad * 0.87, c, a, r > 2.5);
      if (key === "Acne scars" || key === "Acne")
        spot(x, y + 2, rad * 0.7, 1, "#ffdcc8", a * 0.7, true);
    }
  }
  spot(364, 305, 29, 24, "#943e36", amt("Birthmarks") * visible, true);
  line(
    124,
    128,
    145,
    156,
    148,
    208,
    "#813e30",
    amt("Healed scar") * 0.64 * visible,
    4,
  );
  line(
    126,
    128,
    147,
    156,
    150,
    208,
    "#ffe7ce",
    amt("Healed scar") * 0.88 * visible,
    2,
  );
  state = seed;
  for (let j = 0; j < 6; j++) {
    const y = 108 + j * 9 + rand() * 6,
      a = amt(j % 3 ? "Fine lines" : "Deep wrinkles") * 0.28 * visible;
    const start = 136 + rand() * 41,
      end = 299 + rand() * 38;
    for (let x = start; x < end; x += 4) {
      const curve = (t) =>
        y +
        Math.cos(t * 0.043 + j) * 1.4 +
        Math.sin(t * 0.11) * 0.6 +
        ((t - 236) / 35) ** 2;
      const fade = Math.sin((Math.PI * (x - start)) / (end - start));
      line(
        x,
        curve(x),
        x + 2,
        curve(x + 2) + rand(),
        x + 4,
        curve(x + 4),
        "#512717",
        a * fade,
        j % 3 ? 0.85 : 1.9,
      );
      line(
        x,
        curve(x) + 2,
        x + 2,
        curve(x + 2) + 2,
        x + 4,
        curve(x + 4) + 2,
        "#efd3ba",
        a * fade * 0.64,
        1.1,
      );
    }
  }
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(240, 0);
    ctx.scale(dir, 1);
    maturity(line, amt, visible);
    paintArch(ctx, settings.portrait, line, dir, settings.browShave);
    spot(76, 229, 45, 21, "#4b263c", amt("Dark circles") * 0.83 * under, true);
    spot(
      103,
      264,
      80,
      60,
      "#d64135",
      amt("Facial redness") * 0.75 * visible,
      true,
    );
    line(
      40,
      227,
      74,
      257,
      111,
      222,
      "#5f3027",
      amt("Under-eye bags") * 0.54 * under,
      3,
    );
    for (let j = 0; j < 9; j++) {
      line(
        111,
        210 + j,
        131,
        200 + j * 4,
        145,
        197 + j * 5,
        "#65281f",
        amt("Fine lines") * 0.44 * visible,
        1,
      );
      line(
        46 + j,
        244,
        48 + j,
        245 + j * 2,
        69 + j,
        264 + j,
        "#ad2532",
        amt("Broken capillaries") * 0.41 * visible,
        0.8,
      );
      line(
        90,
        235 + j * 2,
        108,
        237 + j * 3,
        131,
        224 + j * 2,
        "#683825",
        amt("Crepiness") * 0.35 * visible,
        0.8,
      );
    }
    for (const [k, x, y, rx, ry] of [
      ["Contour", 103, 295, 69, 37],
      ["Bronzer", 122, 256, 75, 61],
      ["Blush", 97, 268, 66, 44],
      ["Highlighter", 102, 245, 54, 16],
      ["Shadow", 78, 191, 63, 32],
      ["Lower lid", 78, 219, 48, 13],
      ["Powder", 78, 173, 55, 13],
    ])
      spot(x, y, rx, ry, color(k), level(k) * 0.88, true);
    line(
      34,
      207,
      75,
      180,
      111,
      205,
      color("Liner"),
      level("Liner"),
      1 + level("Liner") * 5,
    );
    line(99, 200, 119, 207, 136, 182, color("Wing"), level("Wing"), 5);
    line(
      42,
      178,
      83,
      152,
      119,
      178,
      color("Pencil"),
      level("Pencil") * 0.72,
      4,
    );
    for (let i = 0; i < 10; i++)
      line(
        70 + i * 4,
        195 + i * 0.8,
        75 + i * 4,
        194 + i * 0.7,
        77 + i * 4,
        188 + i * 0.67,
        color("Mascara"),
        level("Mascara"),
        1.6,
      );
    state = seed;
    for (let i = 0; i < 100; i++)
      spot(
        53 + rand() * 70,
        179 + rand() * 21,
        rand() * 1.8,
        1.3,
        color("Glitter"),
        level("Glitter"),
      );
    for (let i = 0; i < 3; i++)
      line(
        93,
        260 + 11 * i,
        117,
        248 + 11 * i,
        144,
        237 + 11 * i,
        color("Face paint"),
        level("Face paint"),
        5,
      );
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(196, 347);
  ctx.bezierCurveTo(218, 339, 220, 316, 240, 328);
  ctx.bezierCurveTo(260, 316, 262, 339, 284, 347);
  ctx.bezierCurveTo(270, 388, 211, 388, 196, 347);
  ctx.strokeStyle = color("Lip liner");
  ctx.globalAlpha = level("Lip liner");
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.clip();
  if (tone && settings.surface.lipTone) {
    ctx.globalAlpha = 0.58;
    ctx.fillStyle = settings.surface.lipTone;
    ctx.fillRect(190, 313, 100, 77);
  }
  ctx.globalAlpha = 0.74 * level("Lipstick");
  ctx.fillStyle = color("Lipstick");
  ctx.fillRect(190, 313, 100, 77);
  line(197, 348, 242, 344, 283, 348, "#340f18", level("Lipstick") * 0.48, 2);
  for (let j = -19; j <= 19; j++) {
    const x = 240 + 2.1 * j + 0.65 * Math.sin(j * 83);
    line(
      x,
      328,
      x - 0.6,
      348,
      x + 0.11 * j,
      376,
      "#652b33",
      amt("Lip lines") * (0.14 + 0.08 * Math.sin(j * 97)),
      0.92,
    );
  }
  const gloss = level("Gloss");
  hero.atlas.gloss = gloss;
  spot(239, 365, 30, 6, color("Gloss"), gloss * 0.73, true);
  // The mouth UVs jump across the opening. Shade each lip on its own
  // visible rim, including while the mouth is smiling or speaking.
  if (gloss > 0.7) {
    const shine = (gloss - 0.7) / 0.3;
    line(218, 367, 238, 381, 262, 367, color("Gloss"), shine * 0.38, 2.8);
    for (const [x, y, r] of [
      [221, 369, 3],
      [228, 373, 4],
      [235, 374, 5],
      [243, 374, 3],
      [252, 372, 6],
      [260, 368, 3],
      [231, 331, 4],
      [249, 331, 5],
    ]) {
      spot(x, y, r, 3.3, color("Gloss"), shine * 0.97, true);
      spot(x + 1, y - 0.45, r * 0.55, 1.3, "#ffffff", shine * 0.86);
    }
  }
  ctx.restore();
  if (hero.atlas.chest)
    paintAreolas(
      ctx,
      hero.atlas.chest,
      settings.surface.areola,
      settings.gender,
    );
  if (settings.surface.pubicHair)
    paintGroom(
      ctx,
      hero.atlas.hairPatch,
      settings.surface.pubicHair,
      moundFit(settings),
    );
  ctx.drawImage(overlay, 0, 0, w, h);
  if (hero.atlas.knit) ctx.drawImage(hero.atlas.knit, 0, 0);
  material.color.set(tone ? "#ffffff" : settings.skinTint);
  material.roughness =
    0.86 + 0.14 * amt("Roughness") - 0.1 * level("Highlighter");
  if (!hero.atlas.chest && material.isMeshStandardMaterial)
    skinDetail(material, amt("Pores"), gloss);
  material.map.image = canvas;
  material.map.needsUpdate = true;
}
