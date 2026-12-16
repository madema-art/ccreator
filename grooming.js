// Hair coordinates are fractions of standing height relative to the hip joint.
// The same strokes paint the isolated sample and the original skin UV islands.
export const cuts = {
  None: null,
  Natural: { width: 0.65, length: 0.62, density: 0.69, curl: 0.65 },
  Trimmed: { width: 0.53, length: 0.23, density: 0.61, curl: 0.32 },
  Triangle: { width: 0.52, length: 0.32, density: 0.82, curl: 0.46 },
  Strip: { width: 0.23, length: 0.26, density: 0.81, curl: 0.27 },
  Full: { width: 0.9, length: 0.82, density: 0.94, curl: 0.76 },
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
          : ["density", "length", "width", "position", "curl"].includes(k) &&
            Number.isFinite(n) &&
            n >= 0 &&
            n <= 1),
    )
  );
}

function coverage(x, y, g) {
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

// Store only the front hip triangles. Positions are sampled before soft-tissue
// deformation, so the UV coordinates follow body changes and stance.
export function patchVertex(i, pos, uv, height, hip) {
  return [
    pos[3 * i] / height,
    pos[3 * i + 1] / height - hip,
    uv[2 * i],
    uv[2 * i + 1],
  ];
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
      if (threshold >= coverage(x, y, g)) continue;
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

const left = [-0.094, 0.041, 0, 0],
  right = [0.094, 0.041, 1, 0],
  bottom = [-0.094, -0.07, 0, 1],
  end = [0.094, -0.07, 1, 1];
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
  canvas.height = 333;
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
    "Clothing or a fold can hide the hair. Try a higher Position or change the viewing angle.",
  );
  button(root, "Focus pelvis", () => focus("pelvis")).className = "basepick";
  for (const [key, title] of Object.entries({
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
