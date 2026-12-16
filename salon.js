import { layeredCuts } from "./pixie-cuts.js";
// Keep the original Classic 5 ID so older characters use the new groom.
export const classicFive = "culturalibre_hair_05";
export const salonGroups = {
  "Short & swept": {
    [classicFive]: "Classic 5",
    salonSpike: "Classic 5 · Spiky",
    salonFeathered: "Feathered Pixie",
    salonCrop: "Feather crop",
    salonRoll: "Pompadour",
    salonQuiff: "Windblown quiff",
    salonCoils: "Close coils",
  },
  "Textured pixies": Object.fromEntries(
    Object.entries(layeredCuts).map(([id, [title]]) => [id, title]),
  ),
  "Bobs & layers": {
    salonBob: "French bob",
    salonLob: "Glass lob",
    salonCurtain: "Curtain lob",
    salonShag: "Wolf shag",
    salonRipple: "Wavy bob",
    salonLong: "Silk layers",
  },
  "Waves & curls": {
    salonWaves: "Riviera waves",
    salonSpiral: "Corkscrew curls",
    salonCloud: "Coil halo",
    salonRinglets: "Curly fringe",
    salonMermaid: "Mermaid waves",
    salonCrimp: "Crimped lengths",
  },
  "Braids & updos": {
    salonBraid: "Dutch plaits",
    salonKnot: "Top knot",
    salonPony: "High pony",
    salonPuffs: "Twin puffs",
    salonChignon: "Low chignon",
    salonTails: "Twin tails",
    salonPlait: "Rope braid",
    salonPuff: "Crown puff",
  },
};
export const salon = Object.assign({}, ...Object.values(salonGroups));
