// Values use the same units as the editor. Copy them on selection so
// every feature remains editable and any subsequent save is self-contained.
export const layeredCuts = {
  salonWhisper: [
    "Soft layers",
    "#dfb680",
    {
      rootColor: "#805239",
      highlightColor: "#ffedc7",
      fringeLength: 0.53,
      volume: 0.24,
      crown: 0.4,
      spikes: 0.42,
      sweep: 0.46,
      left: 0.56,
      right: 0.6,
      length: 0.48,
      texture: 0.76,
      gray: 0.14,
      silver: 0.15,
    },
  ],
  salonFrost: [
    "Frosted points",
    "#c7b5a0",
    {
      spikes: 0.91,
      volume: 0.69,
      crown: 0.67,
      fringeLength: 0.33,
      feathering: 0.93,
      density: 0.35,
      rootColor: "#695442",
      silver: 0.55,
      gray: 0.18,
      texture: 0.8,
      back: 0.35,
    },
  ],
  salonDune: [
    "Side swept",
    "#c59868",
    {
      sweep: 0.13,
      left: 0.31,
      right: 0.72,
      crown: 0.56,
      fringeWidth: 0.31,
      fringeLength: 0.69,
      volume: 0.38,
      texture: 0.33,
      feathering: 0.47,
      spikes: 0.18,
      gray: 0.06,
    },
  ],
  salonMist: [
    "Silver tousle",
    "#867873",
    {
      spikes: 0.73,
      silver: 0.43,
      gray: 0.56,
      rootColor: "#635c56",
      texture: 0.85,
      wave: 0.78,
      split: 0.78,
      back: 0.63,
      volume: 0.56,
      fringeLength: 0.39,
    },
  ],
  salonPetal: [
    "Petal crop",
    "#b27b53",
    {
      length: 0.3,
      back: 0.29,
      texture: 0.6,
      fringeLength: 0.43,
      left: 0.38,
      right: 0.4,
      crown: 0.48,
      spikes: 0.32,
      feathering: 0.77,
      split: 0.38,
      density: 0.67,
    },
  ],
  salonGale: [
    "Swept crest",
    "#815036",
    {
      bangs: 0,
      crown: 0.73,
      volume: 0.64,
      back: 0.43,
      spikes: 0.82,
      texture: 0.75,
      feathering: 0.86,
      wave: 0.7,
      silver: 0.1,
      highlights: 0.28,
    },
  ],
};
export const isLayered = (id) =>
  id === "salonFeathered" || Object.hasOwn(layeredCuts, id);
export function startCut(data, id) {
  const [, tint, settings] = layeredCuts[id] ?? [null, "#ffffff", {}];
  data.hairDesign = { ...settings };
  if (isLayered(id)) data.hairTint = tint;
}
export const finishes = {
  Honey: {
    hairTint: "#e1ae72",
    rootColor: "#815129",
    highlightColor: "#ffecc8",
    gray: 0.04,
    silver: 0.02,
  },
  Champagne: {
    hairTint: "#dabe9b",
    rootColor: "#84634f",
    highlightColor: "#fff6dd",
    gray: 0.14,
    silver: 0.29,
  },
  Pewter: {
    hairTint: "#74635a",
    rootColor: "#514840",
    highlightColor: "#d4cbc1",
    gray: 0.61,
    silver: 0.19,
  },
  Moonlight: {
    hairTint: "#bcb3ae",
    rootColor: "#77706d",
    highlightColor: "#f9faff",
    gray: 0.31,
    silver: 0.78,
  },
};
