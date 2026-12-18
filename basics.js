import { liningOpacity, liquidSuit, nightie, selection } from "./intimates.js";
import { looks, noClothing, outfitParts } from "./wardrobe.js";

export const baseStyle = {
  color: "#c99136",
  fabric: "Satin",
  opacity: 1,
  coverage: 0.35,
};
export function basicStyle(data, slot) {
  return { ...baseStyle, ...data.basics?.[slot] };
}

// Keep the wardrobe intact. Suppress upper layers only on the working copy
// so a saved fitting session can restore the exact top, jacket and support.
export function fittingSettings(data) {
  if (!data.layers?.topless || data.outfit === noClothing) return data;
  const layers = {
    ...data.layers,
    top: "",
    jacket: "",
    dress: "",
    hidebra: true,
    hidebody: true,
    hideslip: true,
  };
  return {
    ...data,
    outfit: Object.hasOwn(looks, data.outfit) ? data.outfit : "none",
    layers,
  };
}
export function basePieces(data) {
  const result = {};
  if (data.outfit !== "none") return result;
  const l = data.layers ?? {};
  if (
    l.solo ||
    selection(data, "hose")?.pantyhose ||
    selection(data, "slip") ||
    selection(data, "body")
  )
    return result;
  const parts = outfitParts(data);
  if (parts.dress && !l.hidedress) return result;
  if (!l.topless && !parts.top && !selection(data, "bra"))
    result.top = basicStyle(data, "top");
  if (!parts.bottom && !selection(data, "brief"))
    result.bottom = basicStyle(data, "bottom");
  return result;
}
export function setTopless(data, on) {
  if (on) {
    if (data.outfit === noClothing) data.outfit = "none";
    data.layers.topless = true;
  } else delete data.layers.topless;
}
export function basicBrief(style) {
  return {
    ...style,
    id: "micro",
    slot: "brief",
    minimal: true,
    band: 0.0026,
    rise: 0.014 + 0.022 * (style.rise ?? 0.4),
  };
}
export function basicFit(settings, params) {
  const { top, bottom } = basePieces(settings);
  const upper = params.top === "bikini_top" && top;
  const lower = params.bottom === "bikini_bottom" && bottom;
  const bare = settings.outfit === noClothing;
  const hose = selection(settings, "hose");
  const stockings = !!hose?.pantyhose;
  const bra = params.top === "bikini_top" && selection(settings, "bra");
  const brief =
    params.bottom === "bikini_bottom" && selection(settings, "brief");
  const suit = liquidSuit(settings, params);
  const overlay =
    stockings || !!selection(settings, "body") || !!selection(settings, "slip");
  // Ara supplies template bikini meshes. Only keep an actual chosen layer.
  const soloTop = overlay && params.top === "bikini_top" && !bra;
  const soloBottom = overlay && params.bottom === "bikini_bottom" && !brief;
  const removeTop =
    !!bra?.fittedCup ||
    !!suit ||
    soloTop ||
    bare ||
    !!settings.layers?.topless ||
    !!upper;
  // The same sewn lining painted by knit() covers the bust and hips
  // regardless of how transparent the layers underneath it are.
  const slip = nightie(settings, params);
  const lined = slip?.opacity >= liningOpacity;
  // The insert replaces the nylon. Its own opacity controls coverage
  // when there is no lined slip or opaque brief over this region.
  const insertCovers = stockings && hose.gussetOpacity >= liningOpacity;
  const lowerExposed =
    !!brief?.openGusset ||
    (!insertCovers && (stockings ? brief?.opacity !== 1 : brief?.opacity < 1));
  const sheer =
    upper?.opacity < 1 ||
    lower?.opacity < 1 ||
    bra?.opacity < 1 ||
    suit?.opacity < 1;

  // A missing top needs the diffuse torso material and chest bindings.
  // Only independent coverage changes or an explicit style need the ink pass.
  const topless =
    !!settings.layers?.topless ||
    (soloTop && stockings && !suit && !slip && !selection(settings, "body"));
  const automatic =
    bare ||
    (!lined && (sheer || lowerExposed || (soloTop && !suit && !topless)));
  return {
    upper: bra?.id === "pasties" ? { ...bra, coverage: bra.cup } : upper,
    braOpacity: bra?.opacity ?? 1,
    removeTop,
    removeBottom: !!suit || soloBottom,
    bare,
    stockings,
    matte: automatic || topless,
    illustrated: automatic || !!settings.surface?.illustrated,
  };
}
