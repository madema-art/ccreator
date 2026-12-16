// Preset rows in features.js keep their original indices. These independent
// controls expose the remaining native targets without changing saved IDs.
export const refinements = {
  Face: {
    "Head proportions": [
      ["Head depth", 2, 0],
      ["Back of head", 1, 10],
      ["Head angle", 1, 2],
      ["Facial maturity", 1, 0],
      ["Horizontal position", 2, 3],
      ["Vertical position", 2, 4],
      ["Forward position", 2, 5],
    ],
    "Blend face shapes": [
      "Oval",
      "Round",
      "Rectangular",
      "Square",
      "Triangular",
      "Inverted triangle",
      "Diamond",
    ].map((name, i) => [name, 1, i + 3]),
  },
  Nose: {
    "Bridge & profile": [
      ["Upper bridge width", 9, 3],
      ["Middle width", 9, 4],
      ["Lower width", 9, 5],
      ["Bridge hump", 10, 3],
      ["Bridge slope", 10, 2],
      ["Compression", 10, 0],
      ["Volume", 10, 4],
    ],
    "Base & nostrils": [
      ["Base height", 9, 2],
      ["Septum angle", 10, 7],
      ["Nostril flare", 10, 8],
    ],
    Placement: [
      ["Vertical position", 8, 0],
      ["Forward position", 8, 1],
      ["Horizontal position", 8, 2],
    ],
  },
  Eyes: {
    "Lids & folds": [
      ["Fold angle", 6, 2, 7],
      ["Inner eye fold", 6, 3, 7],
      ["Under-eye height", 6, 1, 7],
    ],
    "Opening & corners": [
      ["Outer lid opening", 6, 5, 7],
      ["Inner lid opening", 6, 7, 7],
      ["Outer corner reach", 6, 8, 7],
      ["Inner corner reach", 6, 9, 7],
    ],
  },
  Mouth: {
    "Upper lip & Cupid’s bow": [
      ["Upper lip height", 12, 2],
      ["Upper lip width", 12, 3],
      ["Upper lip curve", 13, 8],
      ["Upper lip center", 13, 9],
      ["Cupid’s bow shape", 13, 10],
      ["Philtrum volume", 13, 6],
    ],
    "Lower lip": [
      ["Lower lip height", 12, 0],
      ["Lower lip width", 12, 1],
      ["Lower lip curve", 13, 2],
      ["Lower lip center", 13, 4],
    ],
    "Depth & placement": [
      ["Mouth depth", 11, 2],
      ["Horizontal position", 11, 3],
      ["Vertical position", 11, 4],
      ["Forward position", 11, 5],
    ],
  },
  Ears: {
    "Ear contours": [
      ["Ear height", 14, 2, 15],
      ["Forward position", 14, 0, 15],
      ["Wing shape", 14, 7, 15],
      ["Outer flap", 14, 8, 15],
    ],
  },
  Jaw: { "Jaw profile": [["Jaw projection", 16, 6]] },
};

// The engine's nominal left/right IDs both fire a mirrored pair. Derive
// one-sided targets from their actual paths, leaving those old IDs intact.
export const paired = { Eyes: 6, Ears: 14, Cheeks: 17 };
export const sideId = (g, i, side) => `forma/${g}-${i}-${side}`;
export function sideSliders(catalog) {
  return Object.values(paired).flatMap((g) =>
    catalog.sliders[g].sliders.flatMap((slider, i) =>
      ["Left", "Right"].map((side) => {
        const prefix = "/" + side[0].toLowerCase() + "-";
        const target = slider.targets.find((pair) =>
          pair.some((id) => id?.includes(prefix)),
        );
        if (!target)
          throw Error("Missing " + side + " target for " + slider.id);
        return { ...slider, id: sideId(g, i, side), targets: [target] };
      }),
    ),
  );
}
export function detailGroups(tab, fields) {
  const sections = { ...refinements[tab] };
  const g = paired[tab];
  if (g) {
    const pairs = [...fields, ...Object.values(sections).flat()];
    for (const side of ["Left", "Right"])
      sections[side + " side only"] = pairs.map(([name, , i]) => [
        side + " · " + name,
        sideId(g, i, side),
      ]);
  }
  return sections;
}
