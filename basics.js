import { liquidSuit, nightie, pieces, selection } from "./intimates.js";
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
  // The sewn bodice and the stockings are a complete outfit even
  // without Ara's template cups. Check the effective visible panels so
  // hidden layers or a removed lining don't count as coverage.
  const slip = stockings && nightie(settings, params);
  const lined =
    slip &&
    slip.opacity >= pieces.blushNightie.opacity &&
    hose.opacity > 0 &&
    (brief?.opacity === 1 ||
      hose.gussetOpacity >= pieces.vintage.gussetOpacity);
  const sheer =
    upper?.opacity < 1 ||
    lower?.opacity < 1 ||
    bra?.opacity < 1 ||
    brief?.opacity < 1 ||
    suit?.opacity < 1 ||
    (stockings && !brief && hose.gussetOpacity < pieces.vintage.gussetOpacity);

  return {
    upper: bra?.id === "pasties" ? { ...bra, coverage: bra.cup } : upper,
    braOpacity: bra?.opacity ?? 1,
    removeTop,
    removeBottom: !!suit || soloBottom,
    bare,
    // A pair of stockings isn't a request to replace the skin under a
    // complete outfit. Exposed previews keep their diffuse art direction.
    stockings,
    matte:
      bare ||
      !!brief?.openGusset ||
      !!settings.layers?.topless ||
      (!lined && ((soloTop && !suit) || sheer)),
  };
}
