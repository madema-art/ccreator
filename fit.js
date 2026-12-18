import { customRegions, detailDefaults, moundLift } from "./mons.js";
import { basePieces, basicBrief } from "./basics.js";
import { liquidSuit, selection } from "./intimates.js";
import { noClothing } from "./wardrobe.js";

// Fitted cuts follow the skinned surface, including the underside.
// Explicit bikini selections keep their original cut at standard sizes.
export function fittedBrief(data, params) {
  if (params.bottom !== "bikini_bottom" || data.outfit === noClothing) return;
  if (liquidSuit(data, params)) return;
  const { bottom } = basePieces(data);
  if (bottom) return basicBrief(bottom);
  const chosen = selection(data, "brief");
  if (chosen) return chosen;
  if (
    selection(data, "hose")?.pantyhose ||
    selection(data, "slip") ||
    selection(data, "body")
  )
    return;
  if (
    (data.tissue?.["Upper mound size"] ?? 1) === 1 &&
    !customRegions(data.tissue) &&
    !data.tissue?.["Vaginal opening"] &&
    Object.entries(detailDefaults).every(
      ([k, value]) => (data.tissue?.[k] ?? value) === value,
    ) &&
    !moundLift(data.tissue) &&
    data.weight <= 1 &&
    (data.gusset ?? 0.5) === 0.5 &&
    (data.tissue?.["Pelvic contour"] ?? 0.5) === 0.5
  )
    return;
  const style = data.layers?.styles?.bikini_bottom;
  const color = style?.color ?? "#c99136";
  return {
    id: "base",
    slot: "brief",
    minimal: true,
    color,
    opacity: 1,
    fabric: style?.pattern === "lace" ? "Lace" : "Satin",
  };
}

export const bottomMesh = (name) =>
  name === "Bikini bottom" || name === "Bikini waist ties";
export function removePanels(hero) {
  const remove = [];
  hero.scene.traverse((o) => {
    if (o.isMesh && bottomMesh(o.material.name)) remove.push(o);
  });
  for (const o of remove) {
    o.removeFromParent();
    o.geometry.dispose();
    o.material.dispose();
  }
}
export function removeExportPanels(json) {
  const ids = new Map();
  json.materials = json.materials.filter((m, i) => {
    if (bottomMesh(m.name)) return false;
    ids.set(i, ids.size);
    return true;
  });
  for (const mesh of json.meshes) {
    mesh.primitives = mesh.primitives.filter((p) => ids.has(p.material));
    for (const p of mesh.primitives) p.material = ids.get(p.material);
  }
}

export const briefHalfWidth = (width, front) =>
  (0.007 + width * 0.021) * (front ? 1 : 0.8);

// Signed distances to each seam. Leg openings climb away from a continuous
// center strip unless the design has an open gusset. A separate back slope gives different seat coverage.
export function briefCut(item, side, t, front, width, depth, z) {
  const band = item.band ?? (item.minimal ? 0.005 : 0.009);
  const rise = item.rise ?? (item.high ? 0.094 : item.minimal ? 0.031 : 0.055);
  const high =
    rise -
    (item.v ? 0.041 : item.minimal ? 0.037 : 0) * Math.max(0, 1 - side / 0.105);
  // Blend the two cuts around the hip to keep the seam continuous.
  const a =
    z == null ? Number(front) : Math.min(1, Math.max(0, (z + 0.017) / 0.054));
  const mix = a * a * (3 - 2 * a);
  const slope =
    mix * (item.leg ?? (item.minimal ? 1.38 : 0.84)) +
    (1 - mix) * (item.back ?? (item.minimal ? 3 : 0.46));
  const center = briefHalfWidth(width, true) * (0.8 + 0.2 * mix);
  const leg = item.short
    ? -(item.length ?? 0.08)
    : Math.min(high - band, -depth + Math.max(0, side - center) * slope);
  const low = leg + (item.scallop ? 0.0035 * Math.sin(side * 315) : 0);
  if (item.openGusset) {
    // A rounded opening and a bound return on both front and back.
    const end = -0.028 + 0.016 * mix;
    const radius = Math.min(center * 0.72, 0.012);
    const gap = Math.hypot(side, Math.max(0, t - end));
    if (gap < radius) return 0;
    if (gap < radius + 0.0028 && t >= low && t <= high) return 2;
  }
  const second =
    item.double && side > 0.048 && t > high + 0.009 && t < high + 0.014;
  if (!second && (t < low || t > high)) return 0;
  return second ||
    high - t < Math.min(band, 0.009) ||
    t - low < 0.0035 ||
    (item.short && t < -0.019 && Math.abs(side - center) < 0.002) ||
    (item.panel && Math.abs(side - 0.042 - 0.25 * t) < 0.003)
    ? 2
    : 1;
}
