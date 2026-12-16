// Hair coordinates are fractions of standing height relative to the hip joint.
// The same strokes paint the isolated sample and the original skin UV islands.
export const cuts = {
  None: null,
  Natural: {
    perineum: 0.76,
    width: 0.65,
    length: 0.62,
    density: 0.69,
    curl: 0.65,
  },
  Trimmed: {
    perineum: 0.54,
    width: 0.53,
    length: 0.23,
    density: 0.61,
    curl: 0.32,
  },
  Triangle: {
    perineum: 0.43,
    width: 0.52,
    length: 0.32,
    density: 0.82,
    curl: 0.46,
  },
  Strip: {
    perineum: 0.36,
    width: 0.23,
    length: 0.26,
    density: 0.81,
    curl: 0.27,
  },
  Full: { perineum: 1, width: 0.9, length: 0.82, density: 0.94, curl: 0.76 },
};
export const defaults = { position: 0.5, color: "#43291f" };
export function validGroom(v) {
  return (
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    typeof v.style === "string" &&
    Object.hasOwn(cuts, v.style) &&
    Object.entries(v).every(
      ([k, n]) =>
        k === "style" ||
        (k === "color"
          ? typeof n === "string" && /^#[0-9a-f]{6}$/i.test(n)
          : [
              "density",
              "length",
              "width",
              "position",
              "curl",
              "perineum",
            ].includes(k) &&
            Number.isFinite(n) &&
            n >= 0 &&
            n <= 1),
    )
  );
}

function front(x, y, g) {
  const strip = g.style === "Strip";
  const t =
    (y + 0.042 - (g.position - 0.5) * 0.035) /
    (0.046 + (g.style === "Full" ? 0.009 : 0));
  if (t <= 0 || t >= 1) return 0;
  const half = strip ? 0.002 + 0.02 * g.width : 0.007 + 0.044 * g.width;
  const u = Math.abs(x) / half;
  const shape = strip
    ? 1
    : g.style === "Triangle"
      ? 0.1 + 0.9 * t
      : (0.19 + 0.89 * t ** 0.82) *
        Math.sqrt(Math.max(0, 1 - ((t - 0.52) / 0.55) ** 4));
  const edge = g.style === "Natural" || g.style === "Full" ? 0.23 : 0.085;
  return (
    g.density *
    Math.max(0, Math.min(1, t / edge, (1 - t) / edge, (shape - u) / edge))
  );
}

const clamp = (n) => Math.max(0, Math.min(1, n));
function smooth(n) {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
}

// A tapered continuation overlaps the front, even when Position is high.
// The lower end is anchored to the body, independent of the front hairline.
function coverage(x, y, g) {
  const mound = front(x, y, g);
  if (!g.perineum) return mound;
  const start = -0.042 + (g.position - 0.5) * 0.035 + 0.019;
  const end = -0.14;
  const t = clamp((start - y) / (start - end));
  const width =
    (0.003 + 0.019 * g.width) *
    (0.43 + 0.75 * g.perineum) *
    (1 - 0.39 * smooth((t - 0.36) / 0.64));
  const path =
    g.density *
    Math.sqrt(g.perineum) *
    smooth(t / 0.16) *
    smooth((1 - t) / 0.14) *
    smooth((1 - Math.abs(x) / width) / 0.32);
  return Math.max(mound, path);
}

// Unroll the rest surface around the hip axis. The angular coordinate
// continues through horizontal triangles where a front projection collapses.
// Leg weights separate touching thighs without relying on the preview pose.
export function patchVertex(i, pos, uv, height, hip, balance = 0, leg = 0) {
  const x = pos[3 * i] / height,
    y = pos[3 * i + 1] / height - hip,
    z = pos[3 * i + 2] / height;
  const turn = smooth((0.061 - z) / 0.027);
  const arc = -0.066 * Math.atan2(Math.max(0.001, -y), z);
  const along = y + (arc - y) * turn;
  const across = x + 0.025 * balance * smooth((-along - 0.029) / 0.036);
  return [across, along, uv[2 * i], uv[2 * i + 1], leg];
}
export function paintGroom(ctx, triangles, settings) {
  const cut = cuts[settings?.style];
  if (!cut || !triangles?.length) return;
  const g = { ...defaults, ...cut, ...settings };
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = g.color;
  for (const [a, b, c] of triangles) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      ex = c[0] - a[0],
      ey = c[1] - a[1];
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-10) continue;
    const du = (b[2] - a[2]) * width,
      dv = (b[3] - a[3]) * height,
      eu = (c[2] - a[2]) * width,
      ev = (c[3] - a[3]) * height;
    // Inverse projection gives the direction of growth even on rotated UVs.
    const downX = (ex * du - dx * eu) / det,
      downY = (ex * dv - dx * ev) / det;
    const angle = Math.atan2(downY, downX);
    const scale = Math.min(
      3700,
      Math.sqrt(Math.abs((du * ev - dv * eu) / det)),
    );
    let seed = 14711 + Math.round(a[2] * 178392 + b[3] * 193215);
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const count = Math.floor(Math.abs(det) * 690000 + rand());
    for (let i = 0; i < count; i++) {
      const q = Math.sqrt(rand()),
        m = q * rand(),
        n = q - m;
      const x = a[0] + dx * m + ex * n,
        y = a[1] + dy * m + ey * n;
      const threshold = rand(),
        theta = angle + (rand() - 0.5) * 2.4;
      const len = scale * (0.0007 + 0.0046 * g.length) * (0.48 + rand());
      const curl = (rand() - 0.5) * 2 * g.curl;
      const alpha = 0.48 + rand() * 0.48;
      const leg = (a[4] ?? 0) * (1 - m - n) + (b[4] ?? 0) * m + (c[4] ?? 0) * n;
      const fade = 1 - smooth((leg - 0.37) / 0.21);
      if (threshold >= coverage(x, y, g) * fade) continue;
      const u = a[2] * width + du * m + eu * n,
        v = a[3] * height + dv * m + ev * n;
      const sx = Math.cos(theta) * len,
        sy = Math.sin(theta) * len;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(0.74, scale * 0.00038);
      ctx.beginPath();
      ctx.moveTo(u, v);
      ctx.bezierCurveTo(
        u + 0.35 * sx - curl * sy,
        v + 0.35 * sy + curl * sx,
        u + 0.84 * sx + curl * sy,
        v + 0.84 * sy - curl * sx,
        u + sx,
        v + sy,
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

const left = [-0.123, 0.046, 0, 0],
  right = [0.123, 0.046, 1, 0],
  bottom = [-0.123, -0.154, 0, 1],
  end = [0.123, -0.154, 1, 1];
const swatch = [
  [left, right, end],
  [left, end, bottom],
];
export function groomingPanel(
  { root, button, el, change, control },
  data,
  focus,
) {
  const current = data.surface.pubicHair;
  const style = current?.style ?? "None";
  const choices = el(root, "div", null, "builds");
  for (const name of Object.keys(cuts)) {
    button(
      choices,
      name,
      () =>
        change(() => {
          if (name === "None") delete data.surface.pubicHair;
          else
            data.surface.pubicHair = {
              style: name,
              color: current?.color ?? defaults.color,
              position: current?.position ?? 0.5,
            };
        }),
      style === name,
    );
  }
  if (style === "None") {
    el(
      root,
      "p",
      "Choose a style to add pubic hair. You can adjust it independently of other body hair.",
    );
    return;
  }
  const canvas = el(root, "canvas", null, "hairSample");
  canvas.width = 564;
  canvas.height = 460;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Pubic hair sample");
  const ctx = canvas.getContext("2d");
  function preview() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paintGroom(ctx, swatch, current);
  }
  preview();
  el(
    root,
    "p",
    "The sample runs from front to back. Set Perineum coverage to 0 for front only. Clothing and folds can hide the hair.",
  );
  const views = el(root, "div", null, "chips");
  button(views, "Focus pelvis", () => focus("pelvis"));
  button(views, "Underside", () => focus("underside"));
  for (const [key, title] of Object.entries({
    perineum: "Perineum coverage",
    density: "Density",
    width: "Width",
    length: "Length",
    curl: "Curl",
    position: "Position",
    color: "Hair color",
  })) {
    const input = control(
      root,
      current,
      key,
      title,
      cuts[style][key] ?? defaults[key],
      key === "color",
    );
    input.addEventListener("input", preview);
  }
}
