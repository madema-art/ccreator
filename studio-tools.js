import { inkLabels, media } from "./illustration.js";
import { portraitFields, jewelFields, jewels } from "./portrait-panel.js";
import { salon } from "./salon.js";
import {
  LayoutGrid,
  Plus,
  Minus,
  History,
  RotateCw,
  Search,
  CircleHelp,
  X,
  SlidersHorizontal,
} from "lucide";
import { groups, sculptedShapes } from "./features.js";
import { sections } from "./shaping.js";
import { detailGroups } from "./face-controls.js";
import { fineFields } from "./mesh-hair.js";
import { pelvisFields } from "./stance.js";
import { regions } from "./controls.js";
import { details, cosmetics, looks as makeupLooks } from "./surface.js";
import { anatomy } from "./tissue.js";

export const tools = {
  LayoutGrid,
  Plus,
  Minus,
  History,
  RotateCw,
  Search,
  CircleHelp,
  X,
  SlidersHorizontal,
};
const categories = [
  [
    "Face",
    "scan-face",
    [
      "Face",
      "Eyes",
      "Brows",
      "Nose",
      "Mouth",
      "Ears",
      "Cheeks",
      "Jaw",
      "Forehead",
    ],
  ],
  [
    "Body",
    "person-standing",
    [
      "Body",
      "Shoulders",
      "Distribution",
      "Abdomen",
      "Breasts",
      "Glutes",
      "Pelvis",
      "Arms",
      "Legs",
    ],
  ],
  ["Hair", "waves", ["Hair", "Facial hair", "Body hair", "Pubic hair"]],
  ["Skin", "droplet", ["Skin", "Makeup"]],
  ["Clothing", "shirt", ["Outfit", "Wardrobe", "Lingerie", "Shoes"]],
  ["Accessories", "gem", ["Jewelry"]],
];
const label = (k) =>
  ({
    Face: "Shape",
    Body: "Build",
    Glutes: "Backside",
    Hair: "Head hair",
    Skin: "Skin tone",
    Outfit: "Looks",
  })[k] ?? k;
const $ = (s) => document.querySelector(s);

export function toolIndex() {
  const items = [];
  for (const [category, , tabs] of categories)
    for (const tab of tabs) {
      const path = category + " / " + label(tab);
      const fields = groups[tab]?.slice(1) || [];
      const base = sections[tab] || fields;
      const add = (title, action, aliases = "") =>
        items.push({
          tab,
          title,
          path,
          action,
          words: (title + " " + path + " " + aliases).toLowerCase(),
        });
      add(
        label(tab),
        "page",
        {
          Glutes: "butt buttocks glutes seat",
          Abdomen: "belly stomach",
          Pelvis: "gusset",
          Distribution:
            "fat thighs legs arms back rolls flanks waist bra line love handles",
          Nose: "nostrils",
          Mouth: "lips",
          Hair: "haircut hairstyle fringe",
          Outfit: "outfit clothing clothes",
          Jewelry: "accessories eyeglasses frames necklaces earrings",
          Lingerie: "stockings bras underwear blush nightie babydolls",
          Jaw: "chin neck",
          "Facial hair": "beard mustache",
          Makeup: "cosmetics lashes lipstick",
          Breasts: "chest",
        }[tab],
      );
      if (tab === "Lingerie") {
        add("Classic cone cup", "bras", "bullet bra white beige");
        add("White tights", "stockings", "pantyhose hosiery");
        add("Classic polyester panties", "briefs", "underwear");
        add("Bras", "bras", "push up supportive strapless string balconette");
        add("Cup size", "bras", "bra size coverage");
        add("Pasties", "bras", "shape size");
        add("Crotchless panties", "briefs", "open gusset");
      }
      if (tab === "Abdomen") {
        add("Belly size", "focus", "stomach size overall belly volume");
        add(
          "Fold definition",
          "focus",
          "crease depth roll definition belly fat rolls",
        );
      }
      if (tab === "Body")
        add(
          "Aging intensity",
          "focus",
          "age slider age level wrinkles grey gray hairs spots skin tightness",
        );
      const names = [
        ...Object.values(portraitFields[tab] ?? {}),
        ...(tab === "Jewelry"
          ? [
              ...Object.values(jewelFields).flatMap(Object.values),
              ...Object.values(jewels).flatMap(Object.values),
              "Match nails to lipstick",
              "Wedding band",
              "Top-handle purse",
              "Ladies’ gold watch",
              "Decorative temples",
              "Frame color",
              "Metal color",
            ]
          : []),
        ...base.map((d) => d[0]),
        ...Object.values(detailGroups(tab, fields))
          .flat()
          .map((d) => d[0]),
        ...regions(tab).flatMap((k) => Object.keys(anatomy[k])),
        ...(fineFields[tab] || []),
        ...({
          Pelvis: [
            ...pelvisFields,
            "Stance width",
            "Gusset width",
            "Edit mound",
            "Rounded mound",
            "Inspect fit",
          ],
          Hair: [
            "Bangs",
            "Bangs length",
            "Bangs width",
            "Bangs sweep",
            "Part opening",
            "Overall length",
            "Crown length",
            "Left side length",
            "Right side length",
            "Back length",
            "Volume",
            "Wave depth",
            "Wave frequency",
            "Highlights",
            "Flyaways",
            "Root depth",
            "Root color",
            "Gray strands",
            "Silver strands",
            "Silver color",
            "Gray color",
            "Highlight color",
            "Hair density",
            "Feathering",
            "Spike height",
            "Hair tint",
            "Custom color",
          ],
          "Pubic hair": [
            "Position",
            "Density",
            "Perineum coverage",
            "Hair color",
          ],
          Skin: [
            "Pencil Study",
            "Stylization",
            ...Object.values(inkLabels),
            "Skin color",
            "Hue",
            "Texture",
            ...Object.values(details).flat(),
          ],
          Eyes: ["Eye color", "False eyelashes"],
          Brows: [
            "Eyebrow hair height",
            "Eyebrow hair fullness",
            "Eyebrow spacing",
            "Eyebrow color",
            "Brow grooming",
          ],
          Makeup: [
            ...Object.keys(makeupLooks),
            "Lash style",
            "Overall intensity",
            "Tone Cool",
            "Tone Warm",
            "Finish Matte",
            "Finish Glow",
            "Save look",
            ...Object.values(cosmetics).flatMap((o) => Object.keys(o)),
          ],
          Outfit: [
            "Easter Sunday",
            "Liquid Gloss bodysuit",
            "Vintage pantyhose",
            "Bare Minimum",
            "Topless",
            "No clothing",
            "Restore outfit",
          ],
          Shoes: ["Barefoot", "Thigh-high stiletto boots"],
          Breasts: [
            "Focus chest",
            "Areolas",
            "Areola size",
            "Areola color",
            "Shape · wide to tall",
            "Angle",
            "Size balance · left to right",
            "Pigment strength",
            "Edge softness",
            "Both · inward to outward",
            "Both · lower to higher",
          ],
        }[tab] || []),
      ];
      if (tab === "Pelvis") add("Mons pubis", "focus", "pubic mound fat pad");
      for (const n of new Set(names)) {
        // Distribution mirrors these fields. Send searches to the dedicated panel.
        if (
          (tab === "Distribution" || tab === "Abdomen") &&
          (n.startsWith("Mons ") || n === "Fold definition")
        )
          continue;
        let aliases =
          n === "Facial feature height"
            ? "move face up down vertical position eyes nose mouth"
            : "";
        if (
          tab === "Breasts" &&
          n !== "Focus chest" &&
          /areola|Pigment strength|Edge softness|Shape ·|Angle|Size balance|Both ·/i.test(
            n,
          )
        )
          aliases =
            "areola areala areolas nipple " +
            (n.startsWith("Both") ? "position" : "");
        if (/back roll|Back waist|Bra-line|Lumbar pads/.test(n))
          aliases = "back backside fat rolls bra line waist back fat";
        if (n === "Mouth height")
          aliases =
            "move mouth up down vertical position lip height placement raise lower";
        if (n === "Eye color")
          aliases = "eyes iris color colour hue custom eye picker";
        if (n === "Eyebrow hair height")
          aliases = "eyebrow height raise lower hair position";
        if (n === "Eyebrow hair fullness")
          aliases = "eyebrow fullness thickness density";
        if (n === "False eyelashes")
          aliases = "fake lashes exaggerated extensions false eyelashes";
        if (n === "Eyebrow spacing")
          aliases = "brows eyebrows spacing distance gap separation apart";
        if (n === "Eyebrow color")
          aliases = "brows eyebrows color colour tint custom dye";
        if (n.startsWith("Jowl "))
          aliases = "jowls jowel jowels lower cheeks jawline";
        if (n === "Chin height" && tab === "Face") continue;
        if (n.startsWith("Jowl ") && tab === "Distribution") continue;
        if (n === "Bare Minimum")
          aliases =
            "base layers micro set bikini top bottom transparency minimal";
        if (n === "Stylization")
          aliases =
            "stylized skin mode stylised stylisation matte soft paint graphic ink all outfits cel shading";
        if (n === "Stylization") aliases += " " + Object.keys(media).join(" ");
        if (Object.values(inkLabels).includes(n))
          aliases += " stylized skin finish detail";
        if (n === "Pencil Study")
          aliases =
            "high resolution hi-res high res nude mode no clothing drawing graphite inspect sculpt";
        if (n === "No clothing") aliases = "bare remove clothes unclothed nude";
        if (n === "Vintage pantyhose")
          aliases =
            "old fashioned high waist tights hosiery stockings gusset nylon";
        if (/^Clitor(is|al) /.test(n)) aliases = "clitoris clitorus clitoral";
        if (n === "Vaginal opening")
          aliases = "vagina opening width labia separation";
        if (n === "Clitoral glans size") aliases += " visibility";
        if (n === "Glans definition") aliases = "clitoral glans detail outline";
        if (n.startsWith("Inner labia ")) aliases = "labia minora inner folds";
        if (n.startsWith("Mons "))
          aliases = "mons pubis pubic mound upper mound";
        if (n === "Upper mound size")
          aliases = "pubic mound mons pubis reduce prominence overall";
        add(n, "focus", aliases);
      }
      if (sculptedShapes[tab])
        add(sculptedShapes[tab].name, "presets", "shape contour");
      if (tab === "Face") {
        add("Soft round · Mature", "presets", "mature portrait");
        add("Starting faces", "presets", "templates presets");
        add("Describe your character", "describe", "text description");
        add("Facial heritage", "blend", "blend");
      }
      if (tab === "Hair") {
        add("Starting cut", "presets", "styles");
        for (const title of Object.values(salon))
          add(title, "cut", "hairstyle");
      }
    }
  return items;
}
export function setupTools(openTab, focus) {
  const picker = $("#finder"),
    search = $("#finder input"),
    results = $("#finder .results");
  const all = toolIndex();
  all.push({
    title: "Lighting",
    path: "Studio · Lights and shadows",
    words:
      "lighting lights studio room main key fill rim shadow intensity color angle direction camera brightness",
    action: "lighting",
  });
  all.push({
    title: "Discothèque",
    path: "Scene · Dance to your music",
    words: "disco fullscreen stage dance music song rhythm bpm",
    action: "disco",
  });
  all.push({
    title: "Poses",
    path: "Preview · Studio poses",
    words:
      "stance poses examination inspection knees up lying on back all fours hip pop standing wide arms up",
    action: "poses",
  });
  all.push({
    title: "Motion",
    path: "Preview · Jiggle physics",
    words:
      "motion animation bounce jiggle physics sway hop deep twerk dance squat clap contact soft body fat speed settling",
    action: "motion",
  });
  const trigger = $("#areaChooser"),
    menu = $("#areaMenu");
  function showCategories(on) {
    menu.hidden = !on;
    trigger.setAttribute("aria-expanded", String(on));
    if (on) menu.querySelector(".active")?.focus();
  }
  trigger.onclick = () => showCategories(menu.hidden);
  document.addEventListener("pointerdown", (e) => {
    if (!menu.hidden && !menu.contains(e.target) && !trigger.contains(e.target))
      showCategories(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      showCategories(false);
      trigger.focus();
    }
  });
  for (const [category, icon, [first]] of categories) {
    const b = document.createElement("button");
    b.innerHTML = '<i data-lucide="' + icon + '"></i>' + category;
    b.onclick = () => {
      openTab(first);
      trigger.focus({ preventScroll: true });
    };
    $("nav").append(b);
  }
  let current,
    characterTab = "Body";
  const spaces = [...document.querySelectorAll("#workspaces button")];
  for (const b of spaces) {
    b.onclick = () =>
      openTab(
        { Character: characterTab, Clothing: "Outfit", Accessories: "Jewelry" }[
          b.dataset.space
        ],
      );
  }
  function navigation(tab) {
    showCategories(false);
    const [cat, , tabs] = categories.find(([, , keys]) => keys.includes(tab));
    const space =
      cat === "Clothing" || cat === "Accessories" ? cat : "Character";
    if (space === "Character") characterTab = tab;
    for (const b of spaces)
      b.setAttribute("aria-pressed", b.dataset.space === space);
    if (current !== cat) {
      current = cat;
      $("#areaChooser span").textContent = cat;
      const region = $("#regions");
      region.replaceChildren();
      region.dataset.category = cat;
      region.hidden = tabs.length === 1;
      for (const key of tabs) {
        const b = document.createElement("button");
        b.dataset.tab = key;
        b.textContent = label(key);
        b.onclick = () => openTab(key);
        region.append(b);
      }
      for (const b of document.querySelectorAll("nav button")) {
        const active = b.textContent === cat;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", active);
      }
    }
    for (const b of document.querySelectorAll("#regions button"))
      b.setAttribute("aria-pressed", b.dataset.tab === tab);
  }
  const backdrop = (tone) => {
    const buttons = [...document.querySelectorAll("[data-tone]")];
    if (!buttons.some((b) => b.dataset.tone === tone)) tone = "slate";
    $("main").dataset.studio = tone;
    for (const b of buttons)
      b.setAttribute("aria-pressed", b.dataset.tone === tone);
  };
  try {
    backdrop(localStorage.formaBackdrop);
  } catch {
    backdrop();
  }
  for (const b of document.querySelectorAll("[data-tone]"))
    b.onclick = () => {
      backdrop(b.dataset.tone);
      try {
        localStorage.formaBackdrop = b.dataset.tone;
      } catch {}
    };
  $("#portrait").onclick = () => focus("head");
  $("#help").onclick = () => $("#helpBox").showModal();
  for (const d of [picker, $("#helpBox")]) {
    d.querySelector("[data-close]").onclick = () => d.close();
    d.addEventListener("click", (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        d.close();
    });
  }
  function go({ tab, title, action }) {
    picker.close();
    if (action === "lighting") {
      if ($("#lightPanel").hidden) $("#lighting").click();
      return;
    }
    if (action === "poses") {
      if (!$("#motionPanel").hidden) $("#motion").click();
      if ($("#posePanel").hidden) $("#poses").click();
      return;
    }
    if (action === "disco") return $("#disco").click();
    if (action === "motion") {
      if (!$("#lightPanel").hidden) $("#lighting").click();
      if ($("#motionPanel").hidden) $("#motion").click();
      return;
    }
    openTab(tab, action === "cut" ? "presets" : action);
    const panel = $("aside");
    if (action === "page" || (action === "presets" && tab === "Hair")) return;
    const find = (selector, check) =>
      [...panel.querySelectorAll(selector)].find(check);
    const eq = (s) => s?.trim().toLowerCase() === title.toLowerCase();
    let target =
      find("[aria-label]", (e) => eq(e.getAttribute("aria-label"))) ||
      find("label", (e) => eq(e.firstChild?.textContent))?.querySelector(
        "select,input",
      ) ||
      find(
        "summary,button,h3[tabindex]",
        (e) =>
          eq(e.getAttribute("title")) ||
          eq(e.textContent) ||
          (e.matches("summary,h3[tabindex]") &&
            e.textContent.toLowerCase().includes(title.toLowerCase())),
      );
    if (action === "describe") target = $("#brief");
    if (target?.hidden && target.closest(".makeupGrid"))
      target.dispatchEvent(new Event("showlook", { bubbles: true }));
    if (!target || target.closest("[hidden]")) {
      if (
        tab === "Hair" &&
        panel.querySelector(".bangs") &&
        /Bangs|Part opening/.test(title)
      )
        panel.querySelector(".bangs input").focus();
      const hint = document.createElement("p");
      hint.className = "findHint";
      hint.textContent =
        tab === "Hair" && /Bangs|Part opening/.test(title)
          ? "Select a cut and turn on Bangs to see these controls."
          : "Choose a compatible style to see this option.";
      panel.prepend(hint);
      return;
    }
    for (let e = target; e && e !== panel; e = e.parentElement)
      if (e.matches("details")) e.open = true;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center" });
    target.classList.add("found");
    setTimeout(() => target.classList.remove("found"), 1600);
  }
  function draw() {
    const q = search.value.toLowerCase().trim(),
      tokens = q.split(/\s+/);
    const score = (i) =>
      Number(i.title.toLowerCase() === q) * 20 +
      Number(i.title.toLowerCase().startsWith(q)) * 6 +
      Number(i.action === "page") * 2 +
      tokens.filter((t) => i.title.toLowerCase().split(" ").includes(t)).length;
    const matches = q
      ? all
          .filter((i) => tokens.every((t) => i.words.includes(t)))
          .sort((a, b) => score(b) - score(a))
      : all.filter((i) => i.action === "page");
    results.replaceChildren();
    for (const item of matches) {
      const b = document.createElement("button");
      b.textContent = item.title;
      const path = document.createElement("small");
      path.textContent = item.path;
      b.append(path);
      b.onclick = () => go(item);
      results.append(b);
    }
    if (!matches.length)
      results.textContent =
        "No matching controls. Try a feature like eyes or hair.";
    results.scrollTop = 0;
  }
  search.oninput = draw;
  picker.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      picker.close();
      return;
    }
    if (e.key === "Enter" && e.target === search) {
      e.preventDefault();
      results.firstElementChild?.click();
    }
    if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    if (e.target === search) results.firstElementChild?.focus();
    else if (results.contains(e.target))
      (e.key === "ArrowUp"
        ? e.target.previousElementSibling || search
        : e.target.nextElementSibling
      )?.focus();
  };
  $("#find").onclick = () => {
    search.value = "";
    draw();
    picker.showModal();
    search.focus();
  };
  document.addEventListener("keydown", (e) => {
    if (
      !$("#nightclub").hidden ||
      $("dialog[open]") ||
      e.altKey ||
      (e.target.matches("textarea,select,input:not([type=range])") &&
        !((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"))
    )
      return;
    const key = e.key.toLowerCase(),
      mod = e.metaKey || e.ctrlKey;
    if (
      !document.body.classList.contains("guided") &&
      (key === "/" || (mod && key === "k"))
    ) {
      e.preventDefault();
      $("#find").click();
    } else if (mod && ["z", "y", "s"].includes(key)) {
      e.preventDefault();
      $(
        key === "s" ? "#save" : key === "y" || e.shiftKey ? "#redo" : "#undo",
      ).click();
    }
  });
  return navigation;
}

// Editing the readout takes the same path as dragging the slider. Commit
// once, so one undo restores the starting value even after several keystrokes.
export function preciseValues(panel) {
  for (const out of panel.querySelectorAll("label > output")) {
    const range = out.parentElement.nextElementSibling;
    if (
      out.parentElement.querySelector("input") ||
      !range?.matches("input[type=range]")
    )
      continue;
    const title = range.getAttribute("aria-label");
    out.tabIndex = 0;
    out.setAttribute("role", "button");
    out.setAttribute("aria-label", "Set " + title + " value");
    out.title = "Type a value";
    out.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        out.click();
      }
    };
    out.onclick = (e) => {
      e.preventDefault();
      const n = document.createElement("input");
      n.type = "number";
      n.min = range.min || 0;
      n.max = range.max || 100;
      n.value = range.value;
      n.setAttribute("aria-label", title + " value");
      n.className = "precise";
      let cancel = false;
      n.onkeydown = (key) => {
        if (["Escape", "Enter"].includes(key.key)) {
          key.preventDefault();
          cancel = key.key === "Escape";
          n.blur();
          out.focus();
        }
      };
      n.onblur = () => {
        n.replaceWith(out);
        if (cancel || !Number.isFinite(n.valueAsNumber)) return;
        const old = range.value;
        range.value = n.value;
        if (old === range.value) return;
        for (const name of ["input", "change"])
          range.dispatchEvent(new Event(name, { bubbles: true }));
      };
      out.replaceWith(n);
      n.focus();
      n.select();
    };
  }
}
