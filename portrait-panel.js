import { upperSmile } from "./portrait.js";
export const portraitFields = {
  Face: {
    featureHeight: "Facial feature height",
    breadth: "Facial breadth",
    smile: "Smile",
    partLips: "Lip separation",
  },
  Cheeks: {
    cheekPad: "Cheek cushion",
    lowerCheek: "Lower cheek fullness",
    cheekLift: "Smile lift",
    fold: "Nasolabial depth",
  },
  Jaw: {
    chinCurve: "Chin U-shape",
    chinDrape: "Chin drop",
    chinFold: "Under-chin fold",
    jawBlend: "Jaw softness",
    chinPad: "Rounded chin pad",
    neckRoll: "Chin to neck blend",
    neckLines: "Neck creases",
  },
  Eyes: {
    hood: "Upper lid hood",
    lowerLid: "Lower lid cushion",
    lidRoll: "Upper lid roll",
    lidShelf: "Lower lid straightness",
  },
  Nose: {
    bulb: "Tip roundness",
    ala: "Wing roundness",
    bridge: "Bridge softness",
    rimCover: "Nostril coverage",
  },
  Mouth: {
    corners: "Corner lift",
    lipTaper: "Lip taper",
    lipPad: "Lower lip cushion",
    upperTeeth: "Upper teeth show",
    lowerTeeth: "Lower teeth show",
    smile: "Smile",
    partLips: "Lip separation",
  },
  Skin: { softness: "Facial softness", elasticity: "Facial elasticity" },
  Brows: {
    arch: "Arch curve",
    density: "Hair count",
    taper: "Tail taper",
    browGray: "Gray hairs",
  },
};
export const jewels = {
  frame: { rectangle: "Dark rectangle", oval: "Fine oval" },
  ear: { hoop: "Mini hoops", crystal: "Crystal drops" },
  chain: { pearl: "Pearls", silver: "Fine silver" },
};
export const jewelFields = {
  frame: {
    size: "Frame width",
    height: "Frame height",
    level: "Frame position",
    depth: "Bridge depth",
  },
  ear: { scale: "Earring size", drop: "Drop length" },
  chain: { length: "Chain length", gauge: "Chain thickness" },
};
export function validPortrait(p, a) {
  const unit = (v) => Number.isFinite(v) && v >= 0 && v <= 1;
  const hex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  const fields = Object.assign({}, ...Object.values(portraitFields), {
    brows: 1,
    browSpacing: 1,
    browLevel: 1,
    browFullness: 1,
  });
  const fit = Object.assign({}, ...Object.values(jewelFields), {
    decorated: 1,
  });
  const valid = (obj, fn) =>
    obj === undefined ||
    (!!obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      Object.entries(obj).every(([k, v]) => fn(k, v)));
  return (
    valid(p, (k, v) =>
      k === "browColor" ? hex(v) : Object.hasOwn(fields, k) && unit(v),
    ) &&
    valid(a, (k, v) =>
      ["purse", "wedding", "manicure"].includes(k)
        ? typeof v === "boolean"
        : k === "purseColor" || k === "color" || k === "metal"
          ? hex(v)
          : Object.hasOwn(jewels, k)
            ? typeof v === "string" && Object.hasOwn(jewels[k], v)
            : Object.hasOwn(fit, k) && unit(v),
    )
  );
}
export function resetPortrait(tab, d) {
  for (const key of Object.keys(portraitFields[tab] ?? {}))
    delete d.portrait[key];
  if (tab === "Brows") {
    delete d.portrait.brows;
    delete d.portrait.browSpacing;
    delete d.portrait.browLevel;
    delete d.portrait.browFullness;
    delete d.portrait.browColor;
  }
  if (tab === "Jewelry") d.adornments = {};
}
export function portraitPanel(
  tab,
  { section, button, control, el, change },
  data,
) {
  const fields = portraitFields[tab];
  if (!fields) return;
  const d = data.portrait;
  const box = section(
    {
      Face: "Expression & silhouette",
      Mouth: "Smile & lips",
      Skin: "Facial tissue",
      Brows: "Individual brow hairs",
    }[tab] ?? "Soft contours",
    tab === "Brows" || tab === "Face" || tab === "Mouth" || tab === "Jaw",
  );
  if (tab === "Mouth")
    button(box, "Upper teeth smile", () =>
      change(() => Object.assign(d, upperSmile)),
    );
  if (tab === "Brows") {
    button(
      box,
      d.brows ? "Use preset brows" : "Use individual hairs",
      () =>
        change(() => {
          d.brows = d.brows ? 0 : 1;
          if (d.brows && data.browShave === "shaved") data.browShave = "none";
        }),
      !!d.brows,
    );
    if (!d.brows) return;
  }
  for (const [k, title] of Object.entries(fields))
    control(
      box,
      d,
      k,
      title,
      {
        featureHeight: 0.5,
        upperTeeth: 0.35,
        lowerTeeth: 0.65,
        cheekLift: 0.5,
        elasticity: 0.5,
        arch: 0.5,
        density: 0.5,
        browGray: 0.1,
        taper: 0.5,
      }[k] ?? 0,
    );
}
export function jewelryFit({ section, button, control, el, change }, data) {
  const d = data.adornments;
  const box = section("Hands & handbag", true);
  const row = el(box, "div", null, "chips");
  for (const [key, label] of [
    ["manicure", "Match nails to lipstick"],
    ["wedding", "Wedding band"],
    ["purse", "Top-handle purse"],
  ])
    button(
      row,
      label,
      () =>
        change(() => {
          d[key] = !d[key];
        }),
      !!d[key],
    );
  if (d.purse) control(box, d, "purseColor", "Purse color", "#68234f", true);
  for (const [slot, items] of Object.entries(jewels)) {
    const box = section(
      { frame: "Eyeglasses", ear: "Fitted earrings", chain: "Necklaces" }[slot],
      true,
    );
    const cards = el(box, "div", null, "gallery jewelCards");
    for (const [id, title] of Object.entries(items)) {
      const card = button(
        cards,
        title,
        () =>
          change(() => {
            if (d[slot] === id) {
              delete d[slot];
              return;
            }
            d[slot] = id;
            if (slot === "ear") data.earrings = "none";
            if (slot === "frame") delete d.color;
          }),
        d[slot] === id,
      );
      card.title = title;
      const img = document.createElement("img");
      img.alt = "";
      img.dataset.fitting = slot;
      img.dataset.item = id;
      card.prepend(img);
    }
    if (!d[slot]) continue;
    for (const [k, title] of Object.entries(jewelFields[slot])) {
      if (k === "drop" && d.ear !== "crystal") continue;
      control(box, d, k, title);
    }
    if (slot === "frame") {
      control(
        box,
        d,
        "color",
        "Frame color",
        d.frame === "rectangle" ? "#271e21" : "#867165",
        true,
      );
      button(
        box,
        "Decorative temples",
        () => change(() => (d.decorated = d.decorated ? 0 : 1)),
        !!d.decorated,
      );
    }
  }
  if (d.ear || d.chain || d.decorated)
    control(section("Metal"), d, "metal", "Metal color", "#dce2eb", true);
}
