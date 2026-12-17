import { poseNormals } from "./pose-normals.js";
import * as T from "three";
import { blendWeights } from "./contour.js";
import { briefCut, briefHalfWidth } from "./fit.js";
import { dye, weave } from "./fabric.js";

const smooth = (x) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};

// Two signed distances instead of a hard inside/outside test. Both edges of
// a thin strap can cross the same triangle without touching any of its corners.
export function cutDistances(x, y, z, span, width, item) {
  const u = Math.abs(x),
    front = smooth((z / span + 0.11) / 0.55);
  const rise = item.rise ?? 0.031;
  const high = rise - (item.minimal ? 0.048 : 0.027) * smooth(1 - u / 0.105);
  const band = item.band ?? 0.004;
  const arch = smooth((z / span - 0.22) / 0.62);
  const micro = item.id === "micro";
  const bridge = micro
    ? (0.0045 + 0.015 * width) * (0.72 + 0.28 * front) + 0.003 * arch
    : (0.0075 + 0.016 * width) * (0.74 + 0.26 * front) +
      0.007 * arch +
      (item.id === "string" ? 0.003 : 0);
  const flare = micro
    ? 0.09 + 0.08 * item.coverage + (0.17 + 0.31 * item.coverage) * front
    : item.id === "thong"
      ? 0.18 + 0.32 * front
      : 0.21 + 0.46 * front;
  const center = -0.061 + (u - bridge) / flare;
  return [high - y, Math.max(y - high + band, (y - center) * flare)];
}

// Keep local fit changes within the cut, including narrow straps.
// Printed briefs always cover a central strip, even at minimum width.
export function briefCoverage(item, width) {
  if (item.minimal || item.id === "thong")
    return (point, span) => {
      const [high, low] = cutDistances(
        point.x,
        point.r.y,
        point.r.z,
        span,
        width,
        item,
      );
      return smooth(Math.min(high, low) / 0.003);
    };
  return ({ r }) => {
    const side = Math.abs(r.x);
    const front = r.z > 0.01;
    if (!briefCut(item, side, r.y, front, width, 0.062)) return 0;
    const center = briefHalfWidth(width, front);
    return smooth((center - side) / 0.003);
  };
}

function clip(poly, axis) {
  const result = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length];
    if (a[axis] >= 0) result.push(a);
    if (a[axis] * b[axis] >= 0) continue;
    const t = a[axis] / (a[axis] - b[axis]);
    result.push({
      shade: a.shade + (b.shade - a.shade) * t,
      p: a.p.clone().lerp(b.p, t),
      n: a.n.clone().lerp(b.n, t).normalize(),
      weights: blendWeights(a.weights, b.weights, t),
      high: a.high + (b.high - a.high) * t,
      low: a.low + (b.low - a.low) * t,
    });
  }
  return result;
}

// The first few millimetres of the texture are binding, a line of stitches
// and a recessed join. The micro cut sets opacity on the whole material.
function textile(item) {
  const size = 512,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"),
    pixels = ctx.createImageData(size, size);
  const { main, edge } = dye(item);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const mm = (x / size) * 96,
        u = (x / size) * 3,
        v = y / size;
      const band = mm < 1.85;
      const a = band
        ? 1
        : Math.min(1, weave(item.fabric, u, v)) *
          (item.id === "micro" ? 1 : item.opacity);
      const thread = mm > 0.75 && mm < 1.13 && y % 40 < 26;
      const light = thread
        ? 1.38
        : band
          ? 0.87 + 0.21 * Math.sin(mm * 1.7)
          : mm < 2.25
            ? 0.55
            : 0.93 + 0.074 * smooth((mm - 2.25) / 2);
      const grain =
        0.062 * Math.sin(x * 1.8 + y * 1.55) +
        0.025 * Math.sin(y * 2.1 - x * 0.55);
      const i = 4 * (y * size + x);
      for (let c = 0; c < 3; c++)
        pixels.data[i + c] =
          (band ? edge[c] : main[c] * (0.62 + 0.38 * a)) * (light + grain);
      pixels.data[i + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

export function tailor(hero, settings, item, { mesh, points, faces, span }) {
  const H = hero.height,
    anchors = [],
    vertices = [],
    normals = [],
    uv = [],
    colors = [],
    joints = [],
    weights = [],
    indices = [];
  for (const v of points) {
    v.shade = (1 - (v.contourShade ?? 0)) * (1 - 0.78 * (v.contact ?? 0));
    [v.high, v.low] = cutDistances(
      v.x,
      v.r.y,
      v.r.z,
      span,
      settings.gusset ?? 0.5,
      item,
    );
  }
  function emit(v) {
    if (v.id != null) return v.id;
    const d = Math.max(0, Math.min(v.high, v.low)) * H;
    const loft = 0.0007 + 0.00038 * Math.exp(-(((d - 0.001) / 0.0008) ** 2));
    const q = v.p.clone().addScaledVector(v.n, loft);
    const id = vertices.length / 3;
    colors.push(v.shade, v.shade, v.shade);
    anchors.push(v.p.x, v.p.y, v.p.z, loft);
    vertices.push(q.x, q.y, q.z);
    normals.push(v.n.x, v.n.y, v.n.z);
    uv.push(
      Math.min(0.998, d / 0.096),
      (q.z + 0.69 * q.y + 0.83 * Math.abs(q.x)) / 0.032,
    );
    for (let j = 0; j < 4; j++) {
      joints.push(v.weights[j]?.[0] ?? 0);
      weights.push(v.weights[j]?.[1] ?? 0);
    }
    v.id = id;
    return id;
  }
  for (const triangle of faces) {
    if (triangle.every((v) => v.high < 0) || triangle.every((v) => v.low < 0))
      continue;
    const poly = clip(clip(triangle, "high"), "low");
    // Preserve the full width of the binding even where both seams
    // intersect a face. The two distances have separate linear domains.
    for (const v of poly) v.ridge = v.high - v.low;
    const cut = poly.some((v) => v.ridge > 0) && poly.some((v) => v.ridge < 0);
    const parts = cut ? [clip(poly, "ridge")] : [poly];
    if (cut) {
      for (const v of poly) v.ridge = -v.ridge;
      parts.push(clip(poly, "ridge"));
    }
    for (const part of parts)
      for (let i = 2; i < part.length; i++)
        indices.push(emit(part[0]), emit(part[i - 1]), emit(part[i]));
  }
  if (!indices.length) return false;
  const g = new T.BufferGeometry();
  for (const [name, values, size] of [
    ["position", vertices, 3],
    ["normal", normals, 3],
    ["uv", uv, 2],
    ["color", colors, 3],
    ["skinWeight", weights, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(values, size));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  g.setIndex(indices);
  const opacity = item.id === "micro" ? item.opacity : 1;
  const material = new T.MeshStandardMaterial({
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
    name: "Fitted brief",
    vertexColors: true,
    map: textile(item),
    roughness: item.fabric === "Satin" ? 0.57 : 0.68,
    metalness: item.id === "base" ? 0.2 : 0.04,
  });
  const cloth = new T.SkinnedMesh(g, material);
  cloth.bind(mesh.skeleton, mesh.bindMatrix);
  cloth.frustumCulled = false;
  mesh.parent.add(cloth);
  hero.brief = cloth;
  hero.poseBrief = poseNormals(cloth, null, anchors);
  return true;
}
