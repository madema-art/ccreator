import { upperSmile } from "./portrait.js";
import { startCut } from "./pixie-cuts.js";
// This public preset contains only head styling. No saved character or photo.
export function roundPortrait(data) {
  const d = structuredClone(data);
  for (const key of Object.keys(d.modifiers))
    if (
      /^(head|forehead|eyebrows|eyes|nose|mouth|chin|cheek|neck)\/|^forma\/(6|17)-/.test(
        key,
      )
    )
      delete d.modifiers[key];
  Object.assign(d.modifiers, {
    "head/head-scale-horiz": 0.35,
    "head/head-scale-vert": -0.38,
    "head/head-fat": 0.08,
    "head/head-round": 0.51,
    "head/head-oval": 0.06,
    "chin/chin-width": -0.28,
    "chin/chin-prominent": 0.4,
    "chin/chin-height": -0.17,
    "chin/chin-bones": -0.17,
    "cheek/cheek-volume": 0.23,
    "cheek/cheek-trans": 0.48,
    "cheek/cheek-bones": -0.16,
    "nose/nose-scale-horiz": 0.03,
    "nose/nose-scale-vert": -0.06,
    "nose/nose-scale-depth": -0.18,
    "nose/nose-point": -0.23,
    "nose/nose-point-width": 0.35,
    "nose/nose-nostrils-width": 0.11,
    "nose/nose-volume": 0.29,
    "mouth/mouth-scale-horiz": 0.13,
    "mouth/mouth-scale-vert": 0.1,
    "mouth/mouth-upperlip-volume": 0.16,
    "mouth/mouth-lowerlip-volume": 0.32,
    "mouth/mouth-angles": 0.04,
    "mouth/mouth-laugh-lines": 0.42,
    "mouth/mouth-cupidsbow": -0.11,
    "eyes/eye-scale": 0.12,
    "eyes/eye-trans": 0.1,
    "eyes/eye-height2": 0.49,
    "eyes/eye-eyefold": -0.13,
    "eyes/eye-bag": 0.14,
    "forma/6-6-Left": -0.09,
    "eyebrows/eyebrows-trans:down|up": 0.24,
    "eyebrows/eyebrows-angle": 0.12,
  });
  Object.assign(d.tissue, {
    "Jowl fullness": 0.65,
    "Jowl sag": 0.64,
    "Jawline definition": 0.26,
    "Under-chin fullness": 0.69,
    "Double chin": 0.59,
    "Neck circumference": 0.5,
    "Cheek fullness": 0.6,
    "Chin roundness": 0.75,
    "Chin point": 0.49,
    "Nose asymmetry": 0.52,
    "Neck folds": 0.57,
  });
  d.portrait = {
    breadth: 0.51,
    cheekPad: 0.42,
    lowerCheek: 0.39,
    ...upperSmile,
    cheekLift: 0.78,
    fold: 0.49,
    softness: 0.72,
    elasticity: 0.38,
    jawBlend: 0.3,
    chinPad: 0.38,
    neckRoll: 0.93,
    neckLines: 0.57,
    hood: 0.26,
    lowerLid: 0.27,
    bulb: 0.6,
    ala: 0.27,
    bridge: 0.42,
    corners: 0.17,
    lipPad: 0.46,
    brows: 1,
    arch: 0.32,
    density: 0.48,
    taper: 0.72,
    browColor: "#684536",
    browGray: 0.17,
  };
  d.eyes = "gray_green";
  d.eyelashes = "eyelashes02";
  d.browShave = "none";
  d.surface.details = {
    ...d.surface.details,
    "Facial redness": 0.36,
    "Dark circles": 0.26,
    "Under-eye bags": 0.48,
    "Deep wrinkles": 0.54,
    "Fine lines": 0.66,
    Pores: 0.64,
    "Uneven pigmentation": 0.28,
    "Age spots": 0.34,
    "Crow’s feet": 0.54,
    "Lip lines": 0.56,
    "Smile creases": 0.68,
    "Lower lid lines": 0.53,
  };
  d.surface.paint = {
    name: "Everyday",
    Lipstick: 0.77,
    LipstickColor: "#bf2148",
    "Lip liner": 0.24,
    Gloss: 0.49,
    Blush: 0.28,
    BlushColor: "#d15861",
    Shadow: 0.15,
    ShadowColor: "#7f625e",
    Liner: 0.35,
    Mascara: 0.43,
  };
  d.surface.lipTone = "#b75563";
  d.hair = "salonWhisper";
  startCut(d, d.hair);
  d.earrings = "none";
  d.adornments = { ear: "crystal", chain: "silver", length: 0.55, drop: 0.46 };
  return d;
}
