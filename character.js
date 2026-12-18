import { extensions } from "./lashes.js";
import { customIris } from "./face-color.js";
import { salon } from "./salon.js";
import { dress } from "./wardrobe.js";
import { defaults, beards } from "./shaping.js";
const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
export const ageValue = (y) =>
  y < 25 ? 0.1875 + ((y - 11) / 14) * 0.3125 : 0.5 + (y - 25) / 130;
export const ageYears = (v) =>
  Math.round(
    v < 0.5 ? 11 + ((v - 0.1875) * 14) / 0.3125 : 25 + (v - 0.5) * 130,
  );
export const tints = {
  Original: "#ffffff",
  Blond: "#e3be78",
  Brown: "#502f21",
  Black: "#211d22",
  Auburn: "#973f25",
  Silver: "#aaaaaa",
  White: "#eeeeee",
  Copper: "#bc8a69",
};

// Keep edits in the native range unchanged. Blend extra regional morphs
// beyond the end stops on a copy so fine edits and undo remain independent.
export function buildParams(data, catalog) {
  const {
    heritage,
    tissue,
    surface,
    portraits,
    portrait,
    adornments,
    stance,
    gusset,
    basics,
    hairDesign,
    ...p
  } = structuredClone(data);
  for (const k in defaults) delete p[k];
  // The negative native cleft target also cuts into the underside of
  // the chin. Shape the smooth end in portraitField on the shared mesh.
  if (p.modifiers?.["chin/chin-cleft"] < 0)
    delete p.modifiers["chin/chin-cleft"];
  dress(p);
  if (Object.hasOwn(extensions, p.eyelashes)) p.eyelashes = "eyelashes04";
  if (portrait?.brows) p.eyebrows = "none";
  if (p.eyes === "gray_green" || customIris(p.eyes)) p.eyes = "grey";
  if (Object.hasOwn(salon, p.hair)) p.hair = "none";
  if (p.hairTint && p.hairTint !== "#ffffff") p.hairColor = p.hairTint;
  if (p.breastSize != null) p.breastSize = clamp(p.breastSize);
  const seat = "buttocks/buttocks-volume";
  if (p.modifiers[seat] != null)
    p.modifiers[seat] = clamp(p.modifiers[seat], -1, 1);
  const extra =
    p.weight < 0 ? p.weight / 0.5 : p.weight > 1 ? (p.weight - 1) / 0.8 : 0;
  p.weight = clamp(p.weight);
  if (!extra) return p;
  const adjust = (g, i, factor) => {
    const id = catalog.sliders[g].sliders[i].id;
    p.modifiers[id] = clamp((p.modifiers[id] || 0) + extra * factor, -1, 1);
  };
  for (let [g, i, f] of [
    [1, 1, 0.7],
    [5, 1, 0.42],
    [5, 2, 0.55],
    [19, 0, 0.87],
    [19, 1, 0.65],
    [20, 0, 0.78],
    [20, 1, 0.69],
    [22, 0, 0.55],
    [17, 0, 0.32],
    [18, 0, 0.32],
  ])
    adjust(g, i, f);
  if (extra > 0) {
    adjust(5, 0, 0.8);
    adjust(21, 1, 0.12);
  }
  for (let g of [29, 30, 31, 32]) {
    adjust(g, 3, 0.6);
    adjust(g, 8, 0.86);
    for (let i of g < 31 ? [0, 2, 5, 7] : [1, 2, 5, 6])
      adjust(g, i, i < 5 ? 0.28 : 0.44);
  }
  return p;
}
export function describe(text, current) {
  let s = text.toLowerCase().replace(/-/g, " "),
    patch = {},
    matches = [],
    notes = [];
  const find = (re) => s.match(re);
  const sex = find(/\b(male|man|woman|female)\b/);
  if (sex) {
    patch.gender = +["male", "man"].includes(sex[0]);
    patch.makeup = patch.gender ? 0 : 0.28;
    matches.push(sex[0]);
  }
  const years = find(
    /\b(\d{1,3})\s*(?:years? old|yrs? old|yo\b)|\bage(?:d)?\s*(\d{1,3})\b/,
  );
  const age = years
    ? clamp(Number(years[1] || years[2]), 18, 90)
    : find(/\b(elderly|senior|old)\b/)
      ? 72
      : find(/middle aged/)
        ? 50
        : find(/young adult/)
          ? 25
          : null;
  if (age) {
    patch.age = ageValue(age);
    matches.push(age + " years");
  }
  const tone = find(
    /\b(white|fair|pale|light skinned|dark skinned|dark skin|brown skin|tan|black|asian)\b(?!\s+(?:hair|eyes?|short|long|curly|straight))/,
  );
  if (tone || sex || age) {
    const [oldStage, oldTone] = current.skin.split("_");
    const stage = age
      ? age >= 65
        ? "old"
        : age >= 40
          ? "middleage"
          : "young"
      : oldStage;
    const color = !tone
      ? oldTone
      : tone[0] === "asian"
        ? "asian"
        : /black|dark|brown/.test(tone[0])
          ? "african"
          : "caucasian";
    patch.skin =
      stage +
      "_" +
      color +
      "_" +
      ((patch.gender ?? current.gender) >= 0.5 ? "male" : "female");
    if (tone) {
      patch.skinTint = tone[0] === "tan" ? "#e0ac85" : "#ffffff";
      matches.push(tone[0]);
    }
  }
  const cm = find(/\b(1\d\d|2\d\d)\s*cm\b/),
    feet = find(/\b([4-7])['′](?:\s*(\d{1,2}))?/);
  const stature = find(
    /\b(tall|short|petite|average height)\b(?!\s+(?:(?:blond[e]?|black|brown|red|grey|gray|white|curly|straight)\s+)*hair)/,
  );
  if (cm || feet || stature) {
    const size = cm
      ? +cm[1]
      : feet
        ? (+feet[1] * 12 + Number(feet[2] || 0)) * 2.54
        : null;
    patch.height = size
      ? clamp(0.5 + (size - 170) / 75)
      : stature[0] === "tall"
        ? 0.77
        : stature[0] === "average height"
          ? 0.5
          : 0.24;
    matches.push(size ? "≈ " + Math.round(size) + " cm" : stature[0]);
  }
  const mass = find(/\b(\d{2,3}(?:\.\d+)?)\s*(lbs?|pounds?|kgs?|kilograms?)\b/);
  if (mass) {
    const kg = +mass[1] * (mass[2].startsWith("k") ? 1 : 0.453592);
    const m = 1.7 + ((patch.height ?? current.height) - 0.5) * 0.75;
    const bmi = kg / (m * m);
    patch.weight = clamp(
      bmi < 23 ? 0.48 + (bmi - 23) / 12 : 0.48 + (bmi - 23) / 21,
      -0.5,
      1.8,
    );
    matches.push("≈ " + mass[0]);
    notes.push("Weight estimates build, not measured mass.");
  } else
    for (let [re, w] of [
      [/very skinny|very thin|extremely thin/, -0.48],
      [/\b(lean|skinny|slim|thin)\b/, 0.06],
      [/very heavy|extremely obese|very obese/, 1.8],
      [/\b(obese|plus size)\b/, 1.4],
      [/\b(heavy|stocky|heavyset)\b/, 0.89],
    ]) {
      let word = find(re);
      if (word) {
        patch.weight = w;
        matches.push(word[0]);
        break;
      }
    }
  if (find(/\b(muscular|athletic|toned)\b/)) {
    patch.muscle = 0.89;
    matches.push("athletic");
  }
  let eye = find(/\b(blue|brown|dark brown|green|gr[ae]y|light blue) eyes/);
  if (eye) {
    patch.eyes = eye[1].replace(" ", "").replace("gray", "grey");
    matches.push(eye[0]);
  }
  let hair = find(
    /\b(blonde?|brown|black|red|auburn|ginger|gr[ae]y|white|silver)\s+(?:(?:short|long|curly|straight)\s+)?hair\b/,
  );
  if (hair) {
    let key =
      {
        blonde: "Blond",
        gray: "Silver",
        grey: "Silver",
        red: "Auburn",
        ginger: "Copper",
      }[hair[1]] || hair[1][0].toUpperCase() + hair[1].slice(1);
    patch.hairTint = tints[key];
    matches.push(hair[1] + " hair");
  }
  for (let [re, id] of [
    [/bald|no hair/, "none"],
    [/side part|parted to the side|parted on the side/, "short03"],
    [/ponytail/, "ponytail01"],
    [/braid/, "braid01"],
    [/afro/, "afro01"],
    [/\bbun\b/, "rehmanpolanski_hair_bun_brown"],
    [/\bbob\b/, "bob02"],
    [/short [^,]{0,20}hair/, "short02"],
    [/long [^,]{0,20}hair/, "long01"],
  ]) {
    let word = find(re);
    if (word) {
      patch.hair = id;
      matches.push(word[0]);
      if (id === "short03") notes.push("Closest available cut.");
      break;
    }
  }
  for (const [key, label] of Object.entries(beards).reverse()) {
    if (s.includes(label.toLowerCase())) {
      patch.facialHair = key;
      matches.push(label);
      break;
    }
  }
  if (!patch.facialHair && /\bbeard\b/.test(s)) {
    patch.facialHair = "full_beard";
    matches.push("beard");
  }
  let heritage = text.match(/([A-Za-z]+)\s+(?:heritage|ancestry)\b/i);
  if (heritage) {
    patch.heritage = heritage[1];
    matches.push(heritage[0]);
    notes.push("Heritage saved as a note only.");
  }
  return {
    patch,
    summary: matches.length
      ? "Applied " + matches.join(" · ") + ". " + notes.join(" ")
      : "Try “tall, athletic, brown eyes, short blond hair”.",
  };
}
