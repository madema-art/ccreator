import { finishingTouches, polish } from "./finishing.js";
import { livingPanel } from "./living-panel.js";
import { fullyDressed, livingMaterials } from "./living-materials.js";
import { studyLook, studyTools } from "./study.js";
import { updateInk } from "./illustration.js";
import { lashOptions } from "./lashes.js";
import { colorPanel } from "./face-color.js";
import { portraitPanel, jewelryFit, resetPortrait } from "./portrait-panel.js";
import { dressPortrait } from "./finery.js";
import { isLayered, startCut } from "./pixie-cuts.js";
import { fittingPreviews } from "./portrait-preview.js";
import {
  upgradeSmile,
  upgradePortrait,
  backupEntry,
} from "./portrait-upgrade.js";
import { roundPortrait } from "./round-profile.js";
import { cutPanel } from "./cut.js";
import { fineHairPanel, fineFields } from "./mesh-hair.js";
import { detailGroups } from "./face-controls.js";
import "@fontsource-variable/manrope";
import "@fontsource-variable/newsreader";
import { library, preset, unpack } from "./library.js";
import { headshot } from "./gallery-portrait.js";
import {
  Music2,
  Disc3,
  Sparkles,
  Maximize,
  Save,
  Images,
  ArrowLeft,
  ArrowRight,
  Check,
  Palette,
  Gem,
} from "lucide";
import { liquidSuit } from "./intimates.js";
import { updateSuit } from "./liquid.js";
import {
  featuredLooks,
  basicPanel,
  boutique,
  shoePanel,
  editPiece,
} from "./boutique.js";
import { salon, salonGroups } from "./salon.js";
import { coiffure } from "./coiffure.js";
import { cuts } from "./garments.js";
import { wardrobePanel, jewelryPanel } from "./closet.js";
import {
  looks,
  footwear,
  equip,
  noClothing,
  restoreOutfit,
} from "./wardrobe.js";
import { groomingPanel } from "./grooming.js";
import { defaults, sections, options, beards } from "./shaping.js";
import { paintSurface } from "./surface.js";
import { skinPanel, makeupPanel, stylizationPanel } from "./palette.js";
import { stanceRig, pelvisPanel, pelvisFields } from "./stance.js";
import { bodyHair, bake } from "./fur.js";
import { fittingSettings, setTopless } from "./basics.js";
import { areolaPanel } from "./areola-panel.js";
import { drape } from "./drape.js";
import { ageLook } from "./aging.js";
import { addVolume } from "./volume.js";
import { createCharacter } from "ara3d";
import { structures, heritagePanel } from "./heritage.js";
import { faces } from "./faces.js";
import {
  ageValue,
  ageYears,
  describe,
  buildParams,
  tints,
} from "./character.js";
const data = {
  ...defaults,
  portrait: {},
  adornments: {},
  portraits: { a: 0, b: 1, target: "a", amount: 0 },
  layers: {},
  basics: { top: {}, bottom: {} },
  shoeStyle: {},
  accessories: [],
  earrings: "none",
  earringMetal: "gold",
  eyelashes: "eyelashes01",
  browShave: "none",
  surface: {},
  stance: 0,
  gusset: 0.5,
  tissue: {},
  eyebrows: "eyebrow001",
  breastSize: 0.5,
  breastFirmness: 0.5,
  facialHair: "none",
  beardColor: "#502f21",
  heritage: "",
  skinTint: "#ffffff",
  hairTint: "#ffffff",
  gender: 0,
  age: 0.5,
  weight: 0.48,
  muscle: 0.45,
  height: 0.5,
  hair: "salonWaves",
  hairDesign: {},
  skin: "young_caucasian_female",
  eyes: "green",
  outfit: "none",
  shoes: "none",
  makeup: 0,
  modifiers: { "head/head-oval": 0.45 },
};
import * as T from "three";
import {
  createIcons,
  MousePointer2,
  Activity,
  Sun,
  Crosshair,
  Play,
  Pause,
  SkipBack,
  Undo2,
  Redo2,
  Pencil,
  Dices,
  Download,
  Scan,
  ScanFace,
  Eye,
  Smile,
  PersonStanding,
  Shirt,
  Waves,
  Droplet,
  RotateCcw,
  Ear,
  Triangle,
  Spline,
  Shield,
} from "lucide";
const icons = {
  ...tools,
  Music2,
  Disc3,
  Sparkles,
  Maximize,
  Save,
  Images,
  ArrowLeft,
  ArrowRight,
  Check,
  Palette,
  Gem,
  MousePointer2,
  Activity,
  Sun,
  Crosshair,
  Play,
  Pause,
  SkipBack,
  Undo2,
  Redo2,
  Pencil,
  Dices,
  Download,
  Scan,
  ScanFace,
  Eye,
  Smile,
  PersonStanding,
  Shirt,
  Waves,
  Droplet,
  RotateCcw,
  Ear,
  Triangle,
  Spline,
  Shield,
};
const $ = (s) => document.querySelector(s),
  stage = $("#modelView"),
  status = $("#status");
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(25, 1, 0.01, 50);
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
import { previewQueue } from "./previews.js";
const palettes = previewQueue(renderer, scene);
const fittings = fittingPreviews(renderer, scene, galleryPortrait);
function previews(hero, data) {
  palettes(hero, data);
  fittings(hero, data);
}
const canvas = renderer.domElement;
stage.append(canvas);
import { studioLights } from "./lighting.js";
const syncLights = studioLights(scene, renderer);
// A soft contact shadow stays on the floor as the camera moves.
const shadowTexture = document.createElement("canvas");
shadowTexture.width = shadowTexture.height = 128;
const floor = shadowTexture.getContext("2d");
const falloff = floor.createRadialGradient(64, 64, 0, 64, 64, 64);
falloff.addColorStop(0, "#0a0604ba");
falloff.addColorStop(0.54, "#0a060449");
falloff.addColorStop(1, "#0a060400");
floor.fillStyle = falloff;
floor.fillRect(0, 0, 128, 128);
const shadow = new T.Mesh(
  new T.PlaneGeometry(1.45, 0.8),
  new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowTexture),
    transparent: true,
    depthWrite: false,
  }),
);
shadow.name = "Studio floor shadow";
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);
import { tools, setupTools, preciseValues } from "./studio-tools.js";
import { restoreSession } from "./session.js";
import { lightingPanel } from "./lighting-panel.js";
import { posePanel } from "./pose-panel.js";
import { motionPanel } from "./motion-panel.js";
import { viewport } from "./viewport.js";
let hero,
  busy = false,
  revision = 0;
const refresh = viewport({
  camera,
  renderer,
  stage,
  scene,
  current: () => hero,
  lights: syncLights,
  identify: pickFeature,
  select: (key) => openTab(key, "focus"),
});
const study = studyTools(refresh, toggleStudy);
function toggleStudy(active) {
  study.set(active);
  updateStyleNote();
  sync();
}
const lighting = lightingPanel(syncLights, camera, refresh.render);
const poses = posePanel({
  current: () => hero,
  data,
  refresh,
  renderer,
  lighting,
});
const motion = motionPanel({
  poses,
  current: () => hero,
  data,
  refresh,
  renderer,
});
import { disco } from "./disco.js";
const club = disco({
  current: () => hero,
  data,
  scene,
  camera,
  renderer,
  refresh,
  motion,
  poses,
  lighting,
});
livingPanel({
  poses,
  motion,
  data,
  refresh,
  current: () => hero,
  lighting,
  study,
  toggleStudy,
  update,
  bake,
});
function dispose(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    o.skeleton?.dispose();
    for (let m of [o.material].flat()) {
      for (let v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
}
function previewSettings(source) {
  if (refresh.live.lab.weight != null)
    source = { ...source, weight: refresh.live.lab.weight };
  return ageLook(fittingSettings(study.active ? studyLook(source) : source));
}
function shapeKey(settings = previewSettings(data), inStudy = study.active) {
  const { surface, skinTint, portraits, stance, hairDesign, ...shape } =
    settings;
  shape.illustrated = !!surface?.illustrated;
  shape.pencilStudy = inStudy;
  if (Object.hasOwn(salon, shape.hair)) {
    shape.hair = "none";
    shape.hairTint = "#ffffff";
  }
  const finish = shape.layers?.finishes?.liquid;
  if (finish) {
    // Dye and polish change the material only. Tension reshapes the seam.
    const { color, shine, opacity, ...rest } = finish;
    shape.layers = {
      ...shape.layers,
      finishes: {
        ...shape.layers.finishes,
        liquid: { ...rest, sheer: opacity < 1 },
      },
    };
  }
  return JSON.stringify(shape);
}
function styleHair(model, settings) {
  const key = JSON.stringify([
    settings.hair,
    settings.hairTint,
    settings.hairDesign,
  ]);
  if (model.styleKey === key) return;
  if (model.salon) {
    model.salon.removeFromParent();
    dispose(model.salon);
    delete model.salon;
  }
  coiffure(model, settings);
  model.styleKey = key;
}
// Pose and Salon edits don't invalidate the high-resolution skin atlas.
function finishSkin(model, settings) {
  // The style dial changes lighting only. Reuse the atlas while dragging it.
  const { stylization, inkStyle, inkDetails, ...surface } = settings.surface;
  if (model.atlas.ink) updateInk(model.atlas.ink, settings.surface);
  const key = JSON.stringify([surface, settings.skinTint]);
  if (model.surfaceKey === key) return;
  model.atlas.nipples?.update(settings.surface.areola);
  model.updateCups?.();
  paintSurface(model, settings);
  polish(model, settings);
  model.surfaceKey = key;
}
// The study is a temporary render. Build exports from the actual character,
// including any outfit changes made while inspecting the body.
async function buildModel(settings, inStudy = false, stale = () => false) {
  const model = await createCharacter(buildParams(settings, catalog), {
    assetsUrl: "/assets/",
    animations: "none",
    detail: "high",
  });
  if (stale()) {
    dispose(model.scene);
    return;
  }
  try {
    await bodyHair(model, settings);
    if (inStudy) model.atlas.ink.study = study.uniforms;
    addVolume(model, settings.weight, settings);
    model.atlas.refit?.();
    delete model.atlas.refit;
    if (settings.outfit !== noClothing) drape(model, settings);
    dressPortrait(model, settings);
    finishingTouches(model, settings);
    styleHair(model, settings);
    model.pose = stanceRig(model);
    model.pose(settings.stance);
    finishSkin(model, settings);
    model.bodyMass = Math.min(1, settings.weight / 1.8);
    model.liveDressed = fullyDressed(model);
    model.liveMaterials = livingMaterials(model);
    return model;
  } catch (e) {
    model.atlas?.bitmap?.close();
    dispose(model.scene);
    throw e;
  }
}
async function update() {
  refresh.stopShow?.();
  revision++;
  if (busy) return;
  busy = true;
  club.close();
  motion.close();
  $("#poses").disabled =
    $("#runway").disabled =
    $("#disco").disabled =
    $("#motion").disabled =
      true;
  $("#export").disabled = true;
  status.textContent = hero ? "Updating…" : "Building character…";
  clearTimeout(timer);
  let current;
  do {
    current = revision;
    try {
      const inStudy = study.active;
      const portraitKey =
        inStudy || refresh.live.lab.weight != null
          ? null
          : JSON.stringify(data);
      const settings = previewSettings(snapshot());
      const { stance } = settings;
      const key = shapeKey(settings, inStudy);
      if (hero?.key === key) {
        poses.suspend();
        updateSuit(hero, liquidSuit(settings));
        styleHair(hero, settings);
        hero.pose(stance);
        syncLights(hero, stance);
        finishSkin(hero, settings);
        hero.portraitKey = portraitKey;
        poses.resume();
        refresh(hero.height);
        status.textContent = "";
        $("#export").disabled = current !== revision;
        continue;
      }
      const next = await buildModel(
        settings,
        inStudy,
        () => current !== revision && key !== shapeKey(),
      );
      if (!next) continue;
      next.key = key;
      if (hero) {
        poses.suspend();
        scene.remove(hero.scene);
        hero.atlas.bitmap.close();
        dispose(hero.scene);
      }
      const oldHeight = hero?.height;
      hero = next;
      hero.portraitKey = portraitKey;
      scene.add(hero.scene);
      syncLights(hero, stance);
      lighting.refresh();
      poses.resume();
      refresh(oldHeight);
      status.textContent = "";
      $("#export").disabled = current !== revision;
    } catch (e) {
      console.error(e);
      status.textContent = "Could not build character. Undo or reload.";
    }
  } while (current !== revision);
  busy = false;
  poses.resume();
  $("#poses").disabled =
    $("#runway").disabled =
    $("#disco").disabled =
    $("#motion").disabled =
      $("#export").disabled;
  previews(hero, data);
  updateStyleNote();
}
function updateStyleNote() {
  const toggle = $("aside .studyToggle");
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(study.active));
    toggle.textContent = study.active
      ? "Exit Pencil Study"
      : "Pencil Study · no clothing";
    toggle.onclick = () => toggleStudy(!study.active);
  }
  const note = $("aside .styleNote");
  if (note && study.active) {
    note.textContent =
      "Adjust the drawing under Pencil Study in the viewport. These finishes apply when you exit.";
    return;
  }
  if (note)
    note.textContent = data.surface.illustrated
      ? "Stylized skin stays on when you change outfits."
      : hero?.atlas?.illustrated
        ? "Stylized skin is active for this look."
        : hero?.atlas?.fit.matte
          ? "Plain matte torso. Choose All outfits to apply a stylized finish."
          : "Choose All outfits to preview these finishes with this look.";
}
$("#export").onclick = async () => {
  let a = document.createElement("a");
  const title = $("#title").value;
  const original =
    study.active || refresh.live.lab.weight != null
      ? await buildModel(ageLook(fittingSettings(snapshot())))
      : null;
  let bytes;
  try {
    bytes = await bake(original ?? hero);
  } finally {
    if (original) {
      original.atlas.bitmap.close();
      dispose(original.scene);
    }
  }
  a.href = URL.createObjectURL(new Blob([bytes]));
  a.download = (title || "Character") + ".glb";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const catalog = await fetch("/assets/catalog.json").then((r) => r.json());
const base = structuredClone(data);
import {
  groups,
  recipes,
  choices,
  featureField,
  applyFeature,
  selectedFeature,
} from "./features.js";
const menus = {
  "Facial hair": { beardColor: ["Beard color", Object.values(tints).slice(1)] },
  "Body hair": { bodyTint: ["Hair color", Object.values(tints).slice(1)] },
  Hair: {
    hair: [
      "Hair style",
      [
        ...Object.keys(salon),
        "none",
        ...catalog.hair
          .map((x) => x.id)
          .filter((id) => !Object.hasOwn(salon, id)),
        ...cuts,
      ],
    ],
    hairTint: ["Hair tint", Object.values(tints)],
  },
  Brows: {
    browShave: ["Brow grooming", ["none", "slit", "double-slit", "shaved"]],
  },
  Makeup: { eyelashes: ["Lash style", Object.keys(lashOptions)] },
  Skin: {
    skin: ["Texture", catalog.skins.map((x) => x.id)],
  },
  Outfit: {
    outfit: [
      "Clothes",
      [...Object.keys(looks), ...catalog.outfits.map((x) => x.id)],
    ],
  },
  Shoes: {
    shoes: ["Footwear", [...footwear, ...catalog.shoes.map((x) => x.id)]],
  },
};
let step = 0;
let tab = "Face",
  history = [],
  future = [],
  timer;
const snapshot = () => structuredClone(data);
function remember() {
  history.push(snapshot());
  future = [];
}
function draft() {
  return { ...preset(snapshot(), $("#title").value), galleryId: creations.id };
}
function sync() {
  $("#undo").disabled = !history.length;
  $("#redo").disabled = !future.length;
  try {
    localStorage.forma = JSON.stringify(draft());
    $("#draftStatus").textContent = "Draft saved";
  } catch {
    $("#draftStatus").textContent = "Draft not saved";
  }
  clearTimeout(timer);
  club.close();
  motion.close();
  $("#poses").disabled =
    $("#runway").disabled =
    $("#disco").disabled =
    $("#motion").disabled =
      true;
  $("#export").disabled = true;
  if (busy) revision++;
  else timer = setTimeout(update, hero?.key === shapeKey() ? 40 : 140);
}
try {
  await upgradePortrait(localStorage, (file) => unpack(file, base));
  await upgradeSmile(localStorage, (file) => unpack(file, base));
} catch (e) {
  console.warn("Left existing portrait unchanged", e);
}
const session = restoreSession(base, steps, unpack);
let initialId = session.file?.galleryId;
if (session.file) {
  step = session.step;
  Object.assign(data, session.file.data);
  data.age = Math.max(ageValue(18), data.age);
  $("#title").value = session.file.title;
}
$("#title").oninput = sync;
$("#title").onkeydown = (e) => {
  if (e.key === "Enter") e.target.blur();
};
$("#rename").onclick = () => $("#title").select();
function change(fn) {
  remember();
  fn();
  panel();
  sync();
}
function restore(from, to) {
  if (from.length) {
    to.push(snapshot());
    description.feedback = "";
    Object.assign(data, from.pop());
    panel();
    sync();
  }
}
$("#undo").onclick = () => restore(history, future);
$("#redo").onclick = () => restore(future, history);
const field = (desc) => featureField(desc, data, catalog, base);
const shapes = [
  "Oval",
  "Round",
  "Square",
  "Diamond",
  "Oblong",
  "Triangle",
  "Heart",
  "Natural",
];
const shapeKeys = [
  "oval",
  "round",
  "square",
  "diamond",
  "rectangular",
  "triangular",
  "invertedtriangular",
];

function shape(index) {
  shapeKeys.forEach(
    (s, i) => (data.modifiers["head/head-" + s] = index === i ? 0.45 : 0),
  );
}
$("#random").onclick = () =>
  change(() => {
    shape(Math.floor(Math.random() * shapes.length));
    for (let key of ["Face", "Eyes", "Nose", "Mouth", "Body"])
      for (let item of groups[key].slice(1, 5))
        field(item).set(0.2 + Math.random() * 0.6);
    for (let k of ["Hair", "Eyes", "Skin"]) {
      let [key, [, choices]] = Object.entries(menus[k])[0];
      equip(data, key, choices[Math.floor(Math.random() * choices.length)]);
    }
  });
const navigate = setupTools(openTab, refresh.focus);
let mode, areaTool;
function openTab(k, action) {
  if (action === "stockings") return editPiece("hose", openTab);
  if (action === "bras" || action === "briefs")
    return editPiece(action === "bras" ? "bra" : "brief", openTab);
  areaTool = null;
  mode =
    action === "presets" || action === "describe" || action === "blend"
      ? "presets"
      : action === "focus"
        ? "adjust"
        : null;
  tab = k;
  panel();
  $("aside").scrollTop = 0;
  $("#inspector").scrollTop = 0;
}
const starts = faces(catalog);
const portraits = structures(catalog);
let collection = null;
function gallery(parent, items, selected, pick) {
  const grid = document.createElement("div");
  grid.className = "gallery";
  for (let { id, name } of items) {
    const b = document.createElement("button");
    b.title = name;
    b.setAttribute("aria-pressed", String(selected === id));
    if (id === noClothing)
      b.innerHTML = '<i data-lucide="person-standing"></i>';
    else if (id !== "none" || name === "Bald") {
      const img = document.createElement("img");
      img.src = "/thumbs/" + id + ".webp";
      img.alt = "";
      if (isLayered(id)) {
        img.dataset.fitting = "hair";
        img.dataset.item = id;
      }
      b.append(img);
    }
    b.append(document.createTextNode(name));
    b.onclick = () => pick(id);
    grid.append(b);
  }
  parent.append(grid);
}
function pickCut(id) {
  mode = "adjust";
  change(() => equip(data, "hair", id));
  $("aside").scrollTop = 0;
  $("#inspector").scrollTop = 0;
}
function salonPicker(parent, selected, pick) {
  for (const [label, group] of Object.entries(salonGroups)) {
    const heading = document.createElement("h3");
    heading.textContent = label;
    parent.append(heading);
    gallery(
      parent,
      Object.entries(group).map(([id, name]) => ({ id, name })),
      selected,
      pick,
    );
  }
}
function presets(parent) {
  collection ??= data.gender >= 0.5 ? 1 : 0;
  const d = document.createElement("details");
  d.open = presets.open ?? true;
  d.innerHTML =
    '<summary>Starting faces <small>20 presets</small></summary><div class="tabs"><button>Female</button><button>Male</button></div><p>Sets face, skin and body frame. Keeps your hair, clothes and size.</p>';
  d.ontoggle = () => {
    if (d.isConnected) presets.open = d.open;
  };
  d.querySelectorAll("button").forEach((b, i) => {
    b.classList.toggle("active", collection === i);
    b.onclick = () => {
      collection = i;
      presets.open = true;
      panel();
    };
  });
  const active = starts.find(({ params: p }) =>
    Object.entries(p).every(([k, v]) =>
      k === "modifiers"
        ? Object.entries(v).every(([id, w]) => data.modifiers[id] === w)
        : data[k] === v,
    ),
  );
  gallery(
    d,
    starts.filter((f) => f.params.gender === collection),
    active?.id,
    (id) =>
      change(() => {
        const p = structuredClone(starts.find((f) => f.id === id).params);
        for (let [i, g] of catalog.sliders.entries())
          if ((i > 0 && i < 19 && i !== 5) || g.group === "Individual sides")
            for (let s of g.sliders) delete data.modifiers[s.id];
        Object.assign(data, {
          ...p,
          modifiers: { ...data.modifiers, ...p.modifiers },
        });
      }),
  );
  parent.append(d);
}
function description(parent) {
  const box = document.createElement("div");
  box.className = "prompt";
  box.innerHTML =
    '<textarea aria-label="Describe your character" id="brief" rows="3" placeholder="Try “52 years old, tall, short blond hair, green eyes”"></textarea><button>Apply description</button><p role="status"></p>';
  const area = box.querySelector("textarea");
  area.value = description.text || "";
  area.oninput = () => (description.text = area.value);
  box.querySelector("p").textContent =
    description.feedback ||
    "Use plain keywords for build, age, skin, eyes and hair. Only matched traits change.";
  box.querySelector("button").onclick = () => {
    const { patch, summary } = describe(area.value, data);
    description.feedback = summary;
    if (!Object.keys(patch).length) {
      box.querySelector("p").textContent = summary;
      return;
    }
    collection = (patch.gender ?? data.gender) >= 0.5 ? 1 : 0;
    presets.open = false;
    change(() => {
      Object.assign(data, patch);
      if (patch.skinTint) delete data.surface.tone;
    });
  };
  if (data.heritage) {
    const note = document.createElement("input");
    note.value = data.heritage;
    note.setAttribute("aria-label", "Heritage");
    note.onchange = () => change(() => (data.heritage = note.value));
    box.append("Heritage ", note);
  }
  parent.append(box);
}
function itemName(id) {
  if (Object.hasOwn(salon, id)) return salon[id];
  if (Object.hasOwn(looks, id)) return looks[id][2];
  if (footwear.includes(id))
    return id === "flipflops"
      ? "Flip-flops"
      : id[0].toUpperCase() + id.slice(1).replaceAll("_", " ");

  const special = {
    none: "Bald",
    [noClothing]: "No clothing",
    buzz: "Buzz cut",
    mohawk: "Mohawk",
    cornrows: "Cornrows",
    box_braids: "Box braids",
    short03: "Side part",
    short04: "Slick back",
    short01: "Crop",
    short02: "Short fringe",
    rehmanpolanski_hair_bun_brown: "Bun",
  };
  return (
    special[id] ||
    id
      .replace(/^(toigo|elvs|culturalibre|aethelraed|wdg)_/, "")
      .replaceAll("_", " ")
      .replace("casualsuit", "casual")
      .replace(/0(\d)$/, " $1")
      .replace(/^./, (x) => x.toUpperCase())
  );
}

function featurePicker(aside, fields) {
  const options = choices(tab);
  const wrap = document.createElement("details");
  wrap.open = true;
  wrap.className = "picker";
  wrap.innerHTML =
    "<summary>" +
    (tab === "Body" ? "Starting build" : "Starting shape") +
    "<small>" +
    options.length +
    " options</small></summary>";
  wrap.dataset.feature = tab;
  if (tab === "Eyes")
    wrap.insertAdjacentHTML(
      "beforeend",
      "<p>Changes the corners and lids. Your size, spacing and color stay the same.</p>",
    );
  gallery(wrap, options, selectedFeature(options, fields, data), (id) => {
    const option = options.find((o) => o.id === id);
    change(() => applyFeature(tab, option, data, catalog));
  });
  aside.append(wrap);
}
function extraPanel(aside, fields) {
  if (tab === "Facial hair") {
    gallery(
      aside,
      Object.entries(beards).map(([key, name]) => ({
        name,
        id: "beard-" + key,
      })),
      "beard-" + data.facialHair,
      (id) => change(() => (data.facialHair = id.slice(6))),
    );
  }
  if (tab === "Abdomen")
    aside.insertAdjacentHTML(
      "beforeend",
      "<p>50 keeps your original size. Shape the curve and fold below.</p>",
    );
  if (options[tab]) {
    const box = document.createElement("div");
    box.className = "builds";
    for (const [name, values] of Object.entries(options[tab])) {
      const b = document.createElement("button");
      b.textContent = name;
      if (tab !== "Body hair") {
        const image = document.createElement("img");
        image.src = "/thumbs/pick-" + tab + box.children.length + ".webp";
        image.alt = "";
        b.prepend(image);
      }
      b.setAttribute(
        "aria-pressed",
        String(values.every((v, i) => Math.round(fields[i].value * 100) === v)),
      );
      b.onclick = () =>
        change(() => values.forEach((v, i) => fields[i].set(v / 100)));
      box.append(b);
    }
    aside.append(box);
  }
}

import { anatomy } from "./tissue.js";
import { ui, regions, anatomyPanel } from "./controls.js";
function panel() {
  lighting.close();
  club.close();
  motion.close();
  document.body.classList.toggle("guided", step >= 0);
  $("#recover").hidden = !previous;
  if (step >= 0) {
    previews(null, data);
    return guided();
  }

  $(".tracker").replaceChildren();
  const openFolds = new Map(
    [...document.querySelectorAll("aside .fold")].map((e) => [
      e.firstChild.textContent,
      e.open,
    ]),
  );
  const prevTab = $("aside").dataset.tab;
  $("aside").dataset.tab = tab;
  navigate(tab);
  const fineOpen = prevTab === tab && $("aside details.fine")?.open;
  let aside = $("aside"),
    fields = (sections[tab] || groups[tab]?.slice(1) || []).map(field),
    menu = menus[tab] || {};
  const advanced = detailGroups(tab, groups[tab]?.slice(1) ?? []);
  const extra = Object.values(advanced).flat().map(field);
  const visibleCount =
    tab === "Glutes"
      ? fields.length
      : ["Body", "Breasts", "Jaw"].includes(tab)
        ? 5
        : 4;
  aside.innerHTML =
    "<h2>" +
    ({
      Face: "Face shape",
      Glutes: "Backside",
      Jaw: "Chin & jowls",
      Hair: "Head hair",
      Skin: "Skin tone",
      Body: "Build",
      Outfit: "Base layers",
      Jewelry: "Glasses & jewelry",
    }[tab] ?? tab) +
    '<button title="Reset ' +
    tab +
    '"><i data-lucide="rotate-ccw"></i></button></h2>';
  $("aside button").onclick = () =>
    change(() => {
      if (tab === "Abdomen") {
        data.bellySize = 0.5;
        delete data.tissue["Fold definition"];
      }
      if (["Face", "Body", "Skin"].includes(tab)) data.aging = 0.5;
      if (tab === "Jewelry") {
        data.earrings = "none";
        data.earringMetal = "gold";
        data.accessories = [];
      }
      if (tab === "Lingerie") {
        delete data.layers.lingerie;
        delete data.layers.finishes;
      }
      resetPortrait(tab, data);
      if (tab === "Hair") startCut(data, data.hair);
      for (const k of fineFields[tab] ?? []) delete data.tissue[k];
      if (tab === "Pubic hair") delete data.surface.pubicHair;
      if (tab === "Shoes") data.shoeStyle = {};
      if (tab === "Wardrobe" || tab === "Outfit") {
        data.layers = {};
        data.basics = { top: {}, bottom: {} };
        data.gusset = 0.5;
        data.outfit = "none";
      }
      if (tab === "Pelvis") {
        data.stance = 0;
        data.gusset = 0.5;
        for (const k of pelvisFields) delete data.tissue[k];
      }
      if (tab === "Breasts") delete data.surface.areola;
      if (tab === "Skin") {
        delete data.surface.inkStyle;
        delete data.surface.inkDetails;
        delete data.surface.stylization;
        delete data.surface.illustrated;
        delete data.surface.tone;
        delete data.surface.lipTone;
        delete data.surface.details;
        data.skinTint = base.skinTint;
      }
      if (tab === "Makeup") {
        delete data.surface.paint;
        data.makeup = 0;
      }
      [...fields, ...extra].forEach((f) => f.reset());
      for (const region of regions(tab))
        for (const k in anatomy[region]) delete data.tissue[k];
      for (let k in menu) data[k] = base[k] ?? "#ffffff";
      if (tab === "Face") shape(0);
      if (tab === "Brows") data.eyebrows = base.eyebrows;
      if (tab === "Eyes") {
        data.eyes = base.eyes;
        data.eyelashes = base.eyelashes;
      }
      if (tab === "Facial hair") data.facialHair = "none";
    });
  const mouth =
    tab === "Mouth" ? fields.findIndex((f) => f.name === "Mouth height") : -1;
  if (mouth >= 0) {
    slider(fields[mouth], mouth, aside);
    aside.insertAdjacentHTML(
      "beforeend",
      '<div class="ends">Lower mouth<span>Raise mouth</span></div>',
    );
  }
  if (tab === "Abdomen")
    slider(field(["Belly size", "bellySize"]), "Belly", aside);
  if (["Face", "Body", "Skin"].includes(tab)) {
    slider(field(["Aging intensity", "aging"]), "Aging", aside);
    aside.insertAdjacentHTML(
      "beforeend",
      "<p>50 keeps your original look. Adjust lines, skin firmness, age spots and gray hair together. Age in years stays fixed.</p>",
    );
  }
  extraPanel(aside, fields);
  const kit = ui(aside, { change, remember, sync });
  if (tab === "Outfit") {
    function inspectChest() {
      openTab("Breasts");
      refresh.focus("chest");
      const fold = $("aside .areola");
      fold.open = true;
      fold.scrollIntoView({ block: "start" });
    }
    basicPanel(kit, data, inspectChest);
    if (data.outfit === noClothing) {
      const previous = history.findLast((entry) => entry.outfit !== noClothing);
      const note = kit.el(aside, "div", null, "outfitNote");
      kit.button(note, "Edit areolas", inspectChest);
      if (previous)
        kit.button(note, "Restore outfit", () =>
          change(() => restoreOutfit(data, previous)),
        );
    }
    kit.el(aside, "h3", "Featured");
    featuredLooks(kit, data, (...args) => {
      if (!hero?.studioPose) refresh.focus(...args);
    });
    stylizationPanel(kit, data);
  }
  if (tab === "Breasts" && data.outfit !== noClothing) {
    const row = kit.el(aside, "div", null, "baseActions");
    const on = !!data.layers.topless;
    kit.button(
      row,
      on ? "Restore top" : "Topless",
      () => {
        change(() => setTopless(data, !on));
        if (!on) {
          refresh.focus("chest");
          $("aside .areola").open = true;
        }
      },
      on,
    );
    kit.button(row, "Focus chest", () => refresh.focus("chest"));
  }
  if (tab === "Lingerie") boutique(kit, data, panel);
  if (tab === "Shoes") shoePanel(kit, data);
  if (tab === "Face") {
    const start = kit.el(aside, "div", null, "faceStarts");
    const starter = ui(start, { change, remember, sync });
    const apply = starter.button(start, "Soft round · Mature", () => {
      if (!creations.backup(backupEntry(draft()))) return;
      mode = "adjust";
      change(() => Object.assign(data, roundPortrait(data)));
      creations.save();
      refresh.focus("head");
    });
    apply.className = "currentCut";
    apply.setAttribute("aria-label", "Soft round · Mature");
    const image = starter.el(apply, "img");
    image.dataset.fitting = "profile";
    image.alt = "";
    apply.prepend(image);
    starter.el(apply, "small", "Apply");
    starter.el(
      start,
      "p",
      "Smile, layered pixie and silver jewelry. Saves a backup in Gallery before applying.",
    );
    description(starter.section("Describe your character"));
    heritagePanel(starter, data, portraits);
    presets(start);
  }
  if (tab === "Face") {
    aside.insertAdjacentHTML(
      "beforeend",
      '<section class="faceShapes"></section><h3>Proportions</h3>',
    );
    shapes.forEach((s, i) => {
      let b = document.createElement("button");
      let path = [
        "M5 20 C5 -2 35 -2 35 20 C35 36 26 46 20 46 S5 36 5 20Z",
        "M2 23 C2 -3 38 -3 38 23 S2 49 2 23Z",
        "M3 17 Q3 3 20 3 T37 17 L36 36 Q34 45 20 45 T4 36Z",
        "M3 24 L8 9 Q20 -2 32 9 L37 24 Q33 38 20 46 Q7 38 3 24Z",
        "M6 11 Q6 2 20 2 T34 11 V35 Q34 46 20 46 T6 35Z",
        "M9 11 Q11 3 20 3 T31 11 L37 34 Q35 44 20 44 T3 34Z",
        "M3 16 Q3 3 20 4 T37 16 Q36 32 20 46 Q4 32 3 16Z",
        "M4 18 Q4 3 20 3 T36 18 L33 33 Q28 45 20 45 T7 33Z",
      ][i];
      b.innerHTML =
        '<svg class="shape" viewBox="0 0 40 49" stroke="currentColor" stroke-width="1.35" fill="none"><path d="' +
        path +
        '"/><path opacity=".55" d="M10 21l6 1m8 0 6-1M20 23l-2 7h4m-7 5q5 2 10 0"/></svg>' +
        s;
      if (
        (shapeKeys.findIndex((k) => data.modifiers["head/head-" + k]) +
          shapes.length) %
          shapes.length ===
        i
      )
        b.className = "chosen";
      b.onclick = () => change(() => shape(i));
      aside.querySelector(".faceShapes").append(b);
    });
  }
  if (tab === "Glutes" || tab === "Abdomen")
    kit.button(aside, "Back & waist distribution", () =>
      openTab("Distribution", "focus"),
    ).className = "coordinate";
  if (tab === "Breasts" || tab === "Glutes")
    aside.insertAdjacentHTML(
      "beforeend",
      "<p>Above 100, exaggerated proportions can distort clothing and poses.</p>",
    );
  if (recipes[tab]) {
    featurePicker(aside, fields);
  }
  if (tab === "Brows") {
    kit.control(aside, data.portrait, "browLevel", "Eyebrow hair height");
    kit.control(aside, data.portrait, "browSpacing", "Eyebrow spacing");
    kit.control(aside, data.portrait, "browFullness", "Eyebrow hair fullness");
  }
  if (tab === "Eyes") {
    const label = kit.el(aside, "label", "False eyelashes");
    const select = kit.el(label, "select");
    select.setAttribute("aria-label", "False eyelashes");
    for (const [id, name] of Object.entries(lashOptions))
      select.add(new Option(name, id));
    select.value = data.eyelashes;
    select.onchange = () => change(() => (data.eyelashes = select.value));
  }
  if (tab === "Eyes" || tab === "Brows") colorPanel(kit, data, tab === "Eyes");
  const chin =
    tab === "Jaw" ? fields.findIndex((f) => f.name === "Chin height") : -1;
  if (chin >= 0) {
    slider(fields[chin], chin, aside);
    kit.control(aside, data.tissue, "Jowl fullness", "Jowl fullness");
    kit.control(aside, data.tissue, "Jowl sag", "Jowl sag");
  }
  for (let [k, [name, options]] of Object.entries(menu)) {
    if (["hair", "outfit", "shoes"].includes(k)) {
      if (k === "hair") {
        const styles = kit.el(aside, "details", null, "picker cutPicker");
        const header = kit.el(styles, "summary", "Starting cut");
        kit.el(header, "small", itemName(data.hair));
        styles.open = true;
        salonPicker(styles, data.hair, pickCut);
        kit.el(styles, "h3", "Classic cuts");
        gallery(
          styles,
          options
            .filter((id) => !Object.hasOwn(salon, id))
            .map((id) => ({ id, name: itemName(id) })),
          data.hair,
          pickCut,
        );
        cutPanel(kit, data);
        continue;
      }
      aside.insertAdjacentHTML("beforeend", "<h3>" + name + "</h3>");
      if (k === "outfit" || k === "shoes") {
        const b = document.createElement("button");
        b.textContent = k === "outfit" ? "Bikini & bare feet" : "Barefoot";
        b.className = "basepick";
        b.classList.toggle(
          "active",
          data[k] === "none" &&
            (k !== "outfit" ||
              (data.shoes === "none" &&
                !data.layers.lingerie &&
                !data.layers.topless &&
                data.layers.top === "bikini_top" &&
                data.layers.bottom === "bikini_bottom" &&
                !data.layers.dress &&
                !data.layers.jacket)),
        );
        b.onclick = () =>
          change(() => {
            equip(data, k, "none");
            if (k === "outfit") {
              data.shoes = "none";
              data.layers = { top: "bikini_top", bottom: "bikini_bottom" };
            }
          });
        aside.append(b);
      }
      gallery(
        aside,
        options.map((id) => ({ id, name: itemName(id) })),
        data[k],
        (id) => change(() => equip(data, k, id)),
      );
      continue;
    }
    let label = document.createElement("label"),
      select = document.createElement("select");
    label.textContent = name;
    label.append(select);
    if (k === "hairTint") aside.querySelector(".cutPicker").after(label);
    else aside.append(label);
    for (let v of options)
      select.add(
        new Option(
          ["hairTint", "bodyTint", "beardColor"].includes(k)
            ? Object.keys(tints).find((key) => tints[key] === v)
            : k === "eyelashes"
              ? lashOptions[v]
              : v.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase()),
          v,
        ),
      );
    if (k === "hairTint" || k === "beardColor" || k === "bodyTint") {
      if (!options.includes(data[k])) select.add(new Option("Custom", data[k]));
    }
    select.setAttribute("aria-label", name);
    select.value = data[k] ?? "#ffffff";
    select.onchange = () => change(() => (data[k] = select.value));
  }
  let details = document.createElement("details");
  details.className = "fine";
  details.open = !!fineOpen;
  details.innerHTML = "<summary>Fine details</summary>";
  function slider(f, i, container) {
    let label = document.createElement("label"),
      range = document.createElement("input"),
      out = document.createElement("output");
    range.type = "range";
    range.id = "slider" + i;
    range.setAttribute("aria-label", f.name);
    label.htmlFor = range.id;
    label.textContent = f.name;
    label.append(out);
    container.append(label, range);
    const mass = f.name === "Body size",
      age = f.name === "Age";
    if (["Breast size", "Butt size"].includes(f.name)) {
      range.max = 300;
      container.insertAdjacentHTML(
        "beforeend",
        '<div class="ends">Minimal<span>100 · Natural limit</span>Extreme</div>',
      );
    }
    if (f.name === "Belly size" || f.name === "Aging intensity") range.min = 1;
    if (mass) {
      range.min = -50;
      range.max = 180;
      container.insertAdjacentHTML(
        "beforeend",
        '<div class="ends">Very thin <span>Very heavy</span></div>',
      );
    }
    if (age) {
      range.min = 18;
      range.max = 90;
    }
    range.value = age
      ? Math.max(18, ageYears(f.value))
      : Math.round(f.value * 100);
    function paint() {
      out.value = range.value;
      range.style.setProperty(
        "--x",
        ((range.value - Number(range.min)) /
          (Number(range.max || 100) - Number(range.min))) *
          100 +
          "%",
      );
    }
    paint();
    let editing = false;
    range.oninput = () => {
      if (!editing) remember();
      editing = true;
      if (i !== mouth && (tab !== "Eyes" || (i >= 2 && i <= 5)))
        document
          .querySelectorAll(
            ".picker [aria-pressed=true],.builds [aria-pressed=true]",
          )
          .forEach((b) => b.setAttribute("aria-pressed", "false"));
      f.set(age ? ageValue(+range.value) : range.value / 100);
      paint();
      sync();
    };
    range.onchange = () => (editing = false);
    range.ondblclick = () => change(f.reset);
  }
  portraitPanel(tab, kit, data);
  fields.forEach((f, i) => {
    if (i === chin || i === mouth) return;
    slider(f, i, i < visibleCount ? aside : details);
  });
  if (fields.length > visibleCount) aside.append(details);
  let next = fields.length;
  for (const [label, rows] of Object.entries(advanced)) {
    const box = kit.section(label);
    if (label.endsWith("side only"))
      kit.el(
        box,
        "p",
        "Adjust this side relative to the paired sliders. 50 leaves it unchanged.",
      );
    for (let i = 0; i < rows.length; i++) {
      slider(extra[next - fields.length], next, box);
      next++;
    }
  }
  if (tab === "Breasts")
    areolaPanel(
      kit,
      data,
      history.findLast((item) => item.outfit !== noClothing),
      () => refresh.focus("chest"),
    );
  if (tab === "Pubic hair")
    groomingPanel(kit, data, refresh.focus, () => {
      openTab("Pelvis");
      $("#pubic-mound").scrollIntoView({ block: "start" });
    });
  if (tab === "Pelvis")
    pelvisPanel(kit, data, refresh.focus, () => openTab("Pubic hair"));
  if (tab !== "Brows" || !data.portrait.brows) fineHairPanel(tab, kit, data);
  if (tab === "Abdomen")
    kit.control(aside, data.tissue, "Fold definition", "Fold definition");
  anatomyPanel(tab, kit, data);
  if (tab === "Jewelry") {
    jewelryFit(kit, data);
    jewelryPanel(kit, data);
  }
  if (tab === "Wardrobe")
    wardrobePanel(kit, data, gallery, (slot) =>
      slot === "Shoes" ? openTab("Shoes") : editPiece(slot, openTab),
    );
  if (tab === "Hair" || tab === "Body hair" || tab === "Facial hair") {
    const key =
      tab === "Hair"
        ? "hairTint"
        : tab === "Body hair"
          ? "bodyTint"
          : "beardColor";
    const input = kit.control(
      aside,
      data,
      key,
      "Custom color",
      base[key],
      true,
    );
    aside.querySelector("select").parentElement.after(input.parentElement);
  }
  if (tab === "Skin") skinPanel(kit, data);
  if (tab === "Makeup") makeupPanel(kit, data);
  // Keep browsing and adjustment in the same editor. Hidden panes retain
  // their live controls, so switching panes never modifies the character.
  const start = aside.querySelector(".faceStarts,.picker");
  if (start) {
    mode ??=
      ["Face", "Eyes", "Jaw", "Brows", "Mouth"].includes(tab) ||
      (tab === "Hair" && data.hair !== "none")
        ? "adjust"
        : "presets";
    const toggle = kit.el(aside, "div", null, "modes");
    const heading = aside.querySelector("h2");
    heading.after(toggle);
    if (start.matches("details")) {
      start.open = true;
      start.querySelector("summary").hidden = true;
    }
    const applyMode = (next) => {
      mode = next;
      for (const node of aside.children) {
        if (
          node === heading ||
          node === toggle ||
          node.matches(".areaTools,.areaEditor")
        )
          continue;
        node.hidden = node === start ? next !== "presets" : next === "presets";
      }
      for (const b of toggle.children)
        b.setAttribute("aria-pressed", b.dataset.mode === next);
    };
    for (const [id, name, icon] of [
      ["presets", tab === "Hair" ? "Styles" : "Presets", "layout-grid"],
      ["adjust", "Adjust", "sliders-horizontal"],
    ]) {
      const b = kit.button(toggle, name, () => {
        applyMode(id);
        aside.scrollTop = 0;
        $("#inspector").scrollTop = 0;
      });
      b.dataset.mode = id;
      b.insertAdjacentHTML("afterbegin", '<i data-lucide="' + icon + '"></i>');
    }
    if (tab === "Hair") {
      const current = kit.button(aside, itemName(data.hair), () =>
        toggle.firstElementChild.click(),
      );
      current.className = "currentCut";
      const thumb = document.createElement("img");
      thumb.alt = "";
      thumb.src = "/thumbs/" + data.hair + ".webp";
      current.prepend(thumb);
      kit.el(current, "small", "Change");
      start.after(current);
    }
    applyMode(mode);
  }
  areaOptions(tab, kit);
  updateStyleNote();
  if (prevTab === tab)
    for (const e of aside.querySelectorAll(".fold"))
      e.open = openFolds.get(e.firstChild.textContent) ?? e.open;
  preciseValues(aside);
  createIcons({ icons });
  previews(hero, data);
}
// Keep the anatomical selection while opening related tools in place.
// Build only the requested group (the garment galleries are fairly large).
function areaOptions(key, kit) {
  const face = [
    "Face",
    "Eyes",
    "Brows",
    "Nose",
    "Mouth",
    "Ears",
    "Cheeks",
    "Jaw",
    "Forehead",
    "Hair",
    "Facial hair",
  ].includes(key);
  const body = [
    "Body",
    "Abdomen",
    "Shoulders",
    "Arms",
    "Legs",
    "Glutes",
    "Pelvis",
    "Breasts",
    "Distribution",
    "Body hair",
    "Pubic hair",
  ].includes(key);
  if (!face && !body) return;
  const { root, el, button } = kit;
  const tools = el(root, "div", null, "areaTools");
  const heading = root.querySelector("h2");
  heading.after(tools);
  const choices = face ? ["Makeup", "Skin"] : ["Skin"];
  if (!choices.includes(areaTool)) areaTool = null;
  const show = (tool) => {
    areaTool = tool;
    panel();
    $("aside").scrollTop = 0;
  };
  for (const name of choices) {
    const b = button(
      tools,
      name,
      () => show(areaTool === name ? null : name),
      areaTool === name,
    );
    b.setAttribute("aria-expanded", String(areaTool === name));
  }
  if (!areaTool) return;
  const box = el(root, "div", null, "areaEditor");
  tools.after(box);
  const local = ui(box, { change, remember, sync });
  const bar = el(box, "div", null, "areaBar");
  el(bar, "b", areaTool);
  button(bar, "Done", () => show(null));
  if (areaTool === "Skin") {
    el(box, "p", "Skin tone and aging affect the whole character.");
    if (!["Body", "Face"].includes(key)) {
      const input = local.control(box, data, "aging", "Aging intensity", 0.5);
      input.min = 1;
      input.ondblclick = () => change(() => (data.aging = 0.5));
    }
    if (body && key !== "Distribution") {
      const soft = local.section("Soft tissue · whole body");
      anatomyPanel("Soft tissue", ui(soft, { change, remember, sync }), data);
    }
    if (body && key !== "Body hair") {
      const hair = local.section("Body hair");
      for (const [title, field] of sections["Body hair"])
        local.control(hair, data, field, title, base[field]);
      local.control(hair, data, "bodyTint", "Hair color", base.bodyTint, true);
    }
    skinPanel(local, data);
    portraitPanel("Skin", local, data);
  } else if (areaTool === "Makeup") {
    makeupPanel(local, data);
  }
}
function pickFeature(hit) {
  if (step >= 0) return;
  const point = hero.scene.worldToLocal(hit.point.clone());
  if (hit.object.isSkinnedMesh && hit.face)
    point.fromBufferAttribute(
      hit.object.geometry.attributes.position,
      hit.face.a,
    );
  const x = Math.abs(point.x),
    d = hero.height - point.y;
  let key = "Face";
  const material = hit.object.material.name;
  if (material === "Thigh-high stiletto boots") return "Shoes";
  if (hero.extras?.includes(hit.object) || hero.finery?.includes(hit.object))
    return "Jewelry";

  if (hit.object === hero.cups) return "Breasts";
  if (hit.object === hero.brief) return "Pelvis";
  if (/brow/i.test(material)) return "Brows";
  if (/eyelash/i.test(material)) return "Makeup";
  if (/eyes/i.test(material)) return "Eyes";
  if (/mouth|teeth|tongue/i.test(material)) return "Mouth";
  if (
    /gold|silver|earring|bangle|watch|necklace|bead|pendant|aviator|glasses|cuff|pearl|headphone|bracelet|goggle|beret|headband|belt|scarf/i.test(
      material,
    )
  )
    return "Jewelry";
  if (
    /shoe|boot|sneaker|sole|heel|sandal|loafer|oxford|flip.flop|laces/i.test(
      material,
    )
  )
    return "Shoes";
  if (/beard|mustache/i.test(material)) key = "Facial hair";
  else if (/hair/i.test(hit.object.name + hit.object.material.name))
    key = "Hair";
  else if (d > 0.27) {
    const t = point.y / hero.height;
    if (
      t > 0.44 &&
      t < 0.67 &&
      point.z > hero.height * 0.13 &&
      x < hero.height * 0.165
    )
      return "Abdomen";
    const { skinIndex, skinWeight } = hit.object.geometry.attributes;
    if (skinIndex && skinWeight && hit.face) {
      const i = hit.face.a;
      let best = 0,
        bone = "";
      for (let j = 0; j < skinWeight.itemSize; j++) {
        const weight = skinWeight.getComponent(i, j);
        if (weight > best) {
          best = weight;
          bone =
            hit.object.skeleton.bones[skinIndex.getComponent(i, j)]?.name || "";
        }
      }
      if (/Shoulder/.test(bone) || (/Arm/.test(bone) && t > 0.755))
        return "Shoulders";
      if (t > 0.35 && t < 0.52 && x < hero.height * 0.09 && point.z >= 0)
        return "Pelvis";
      if (/Foot|Toe/.test(bone)) return "Shoes";
      if (/Hand|ForeArm|Arm/.test(bone)) return "Arms";
      if (
        /Leg/.test(bone) &&
        !(t > 0.413 && point.z < 0 && x < hero.height * 0.127)
      )
        return "Legs";
      if (/Neck/.test(bone)) return "Jaw";
    }
    if (
      t > 0.555 &&
      t < 0.78 &&
      (point.z < 0 || (x > hero.height * 0.1 && point.z < hero.height * 0.03))
    )
      return "Distribution";
    key =
      t > 0.695 && t < 0.785 && point.z > 0 && x < hero.height * 0.11
        ? "Breasts"
        : x < hero.height * 0.14 && t > 0.405 && t < 0.59 && point.z < 0
          ? "Glutes"
          : x < hero.height * 0.14 && t > 0.49 && t < 0.695 && point.z > 0
            ? "Abdomen"
            : "Body";
  } else if (
    hit.uv &&
    hit.uv.x > 0.74 &&
    Math.abs(hit.uv.y - 1058 / 2048) < 0.092
  ) {
    const side = Math.abs(hit.uv.y * 2048 - 1058),
      y = hit.uv.x * 2048 - 1510;
    if (side > 147) return "Ears";
    if (y < 150) return "Forehead";
    if (y < 187 && side > 27) return "Brows";
    if (y < 237 && side > 34) return "Eyes";
    if (y < 311 && side < 42) return "Nose";
    if (y >= 311 && y < 388 && side < 57) return "Mouth";
    return y > 363 ? "Jaw" : "Cheeks";
  } else if (d < 0.045) key = "Hair";
  else if (d < 0.085) key = "Forehead";
  else if (x > 0.066 && d < 0.183) key = "Ears";
  else if (d < 0.104) key = "Brows";
  else if (d < 0.134) key = "Eyes";
  else if (d < 0.17 && x < 0.028) key = "Nose";
  else if (d < 0.205 && x < 0.039) key = "Mouth";
  else if (d > 0.195) key = "Jaw";
  else key = "Cheeks";
  return key;
}
import { steps, chapters, measurements } from "./journey.js";
let previous = null;
function saveGuide() {
  try {
    localStorage.formaGuide = JSON.stringify({ step, previous });
  } catch {}
}
function move(index) {
  step = index;
  saveGuide();
  panel();
  $("aside").scrollTop = 0;
  const mode = steps[step][3];
  refresh.focus(mode);
}
function finish() {
  step = -1;
  saveGuide();
  tab = "Face";
  mode = null;
  panel();
  $("aside").scrollTop = 0;
  refresh.focus("head");
}
async function galleryPortrait(entry, liveOnly) {
  if (hero && hero.portraitKey === JSON.stringify(entry.data))
    return headshot(renderer, scene, hero);
  if (liveOnly) return;
  // Earlier saves have no thumbnail. Render them on demand without
  // replacing the active character or touching their draft.
  const settings = ageLook(fittingSettings(unpack(entry, base).data));
  settings.age = Math.max(ageValue(18), settings.age);
  const model = await createCharacter(
    buildParams(fittingSettings(settings), catalog),
    {
      assetsUrl: "/assets/",
      animations: "none",
      detail: "high",
    },
  );
  const studio = new T.Scene();
  try {
    await bodyHair(model, settings);
    addVolume(model, settings.weight, settings);
    model.atlas.refit?.();
    dressPortrait(model, settings);
    styleHair(model, settings);
    finishSkin(model, settings);
    studio.add(model.scene);
    studio.add(new T.HemisphereLight(0xfff6ee, 0xe5d7d0, 1.25));
    for (const [color, intensity, x, z] of [
      [0xffeee1, 2.05, -3, 4],
      [0xffddbc, 2.25, 3, -3],
      [0xc5deff, 0.65, 4, 2],
    ]) {
      const light = new T.DirectionalLight(color, intensity);
      light.position.set(x, 4, z);
      studio.add(light);
    }
    return await headshot(renderer, studio, model);
  } finally {
    model.atlas.bitmap.close();
    dispose(model.scene);
  }
}
function switchCharacter(file, restoring = false) {
  const entry = file && unpack(file, base);
  if (!creations.beforeSwitch()) return false;
  if (study.active) study.set(false);
  poses.clear();
  previous = restoring ? null : draft();

  creations.select(file?.id ?? file?.galleryId);
  Object.assign(data, entry ? entry.data : structuredClone(base));
  data.age = Math.min(1, Math.max(ageValue(18), data.age));
  $("#title").value = entry ? entry.title : "New character";
  history = [];
  future = [];
  collection = null;
  description.text = "";
  description.feedback = "";
  if (entry) finish();
  else move(0);
  sync();
  return true;
}
function begin() {
  switchCharacter(null);
}
function recover() {
  if (previous) switchCharacter(previous, true);
}
const creations = library({
  read: () => preset(snapshot(), $("#title").value),
  open: switchCharacter,
  initialId,
  portrait: galleryPortrait,
  untouched: () =>
    step === 0 &&
    ["New character", "Avery Morgan"].includes($("#title").value) &&
    JSON.stringify(data) === JSON.stringify(base),
});
$("#new").onclick = begin;
$("#recover").onclick = recover;
function guided() {
  const [level, key, question] = steps[step],
    last = step === steps.length - 1;
  const aside = $("aside");
  $("#recover").hidden = !previous;
  const hint =
    {
      Frame: "Pick a starting point. Every feature and outfit stays available.",
      Body: "Start with a silhouette. You can shape individual regions in the editor.",
      Height: "Set the overall scale. The camera follows your character.",
      Age: "Choose an adult age. Fine-tune skin and aging in the editor.",
      Muscle: "Adjust muscle definition without changing the frame.",
      Hair: "Choose a cut. Color and grooming are available in the editor.",
      Name: "Review your choices and give your character a name.",
    }[key] || "";
  $(".tracker").replaceChildren();
  aside.innerHTML = `<div class="quest"><div class="chapter"><small>${chapters[level]}</small><span>Step ${step + 1} of ${steps.length}</span></div>
    <progress aria-label="Creation progress" max="${steps.length}" value="${step + 1}"></progress>
    <h2>${question}</h2>${hint ? `<p class="hint">${hint}</p>` : ""}<div id="pick"></div></div>
    <div class="journeyActions"><button id="roll"><i data-lucide="dices"></i>Surprise me</button><div><button id="back"><i data-lucide="arrow-left"></i>Back</button><button id="next">${last ? 'Finish character <i data-lucide="check"></i>' : 'Continue <i data-lucide="arrow-right"></i>'}</button></div><button id="free">Open full editor</button></div>`;
  chapters.forEach((name, i) => {
    const badge = document.createElement("button");
    badge.innerHTML = `<em>${i < level ? "✓" : i + 1}</em>${name}`;
    if (i === level) badge.setAttribute("aria-current", "step");
    badge.title = name;
    badge.setAttribute("aria-label", name);
    badge.className = i === level ? "now" : i < level ? "earned" : "";
    badge.disabled = i > level;
    badge.onclick = () => move(steps.findIndex((s) => s[0] === i));
    $(".tracker").append(badge);
  });
  const pick = $("#pick");

  $("#back").disabled = !step;

  $("#back").onclick = () => move(step - 1);
  $("#next").onclick = () => (last ? finish() : move(step + 1));
  $("#free").onclick = finish;
  const dice = $("#roll");
  if (last) {
    const input = document.createElement("input");
    input.maxLength = 36;
    input.placeholder = "Character name";
    input.setAttribute("aria-label", "Character name");
    input.value =
      $("#title").value === "New character" ? "" : $("#title").value;
    input.oninput = () => {
      $("#title").value = input.value;
      try {
        localStorage.forma = JSON.stringify(draft());
      } catch {}
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") finish();
    };
    pick.append(input);
    pick.insertAdjacentHTML(
      "beforeend",
      "<p>All five chapters complete. Finish to keep editing or export your character.</p>",
    );
    for (const [label, value, index] of [
      [
        "Frame",
        ["Feminine", "Balanced", "Masculine"][Math.round(data.gender * 2)],
        0,
      ],
      ["Age", ageYears(data.age) + " years", 3],
      ["Hair", itemName(data.hair), 14],
      [
        "Outfit",
        data.outfit === "none" ? "Micro set" : itemName(data.outfit),
        16,
      ],
    ]) {
      const link = document.createElement("button");
      link.className = "review";
      link.textContent = label;
      const detail = document.createElement("span");
      detail.textContent = value + "  ↗";
      link.append(detail);
      link.onclick = () => move(index);
      pick.append(link);
    }
    dice.onclick = () => {
      input.value = [
        "Morgan Vale",
        "Tess Arden",
        "Rae Quinn",
        "Alex Moss",
        "Sam Beck",
        "Eden Park",
      ][Math.floor(Math.random() * 6)];
      input.oninput();
    };
  } else if (measurements[key]) {
    const [prop, min, max, left, right] = measurements[key];
    const f = field([key, prop, 0]);
    const range = document.createElement("input");
    range.type = "range";
    range.min = min;
    range.max = max;
    range.setAttribute("aria-label", key);
    range.value = key === "Age" ? ageYears(f.value) : Math.round(f.value * 100);
    const out = document.createElement("output");
    const paint = () => {
      out.textContent = range.value + (key === "Age" ? " years" : "");
      range.style.setProperty(
        "--x",
        (100 * (range.value - min)) / (max - min) + "%",
      );
    };
    pick.append(out, range);
    pick.insertAdjacentHTML(
      "beforeend",
      '<div class="ends">' +
        left +
        (max === 300 ? "<span>100 · Natural limit</span>" : "") +
        "<span>" +
        right +
        "</span></div>",
    );
    if (max === 300)
      pick.insertAdjacentHTML(
        "beforeend",
        "<p>Try values above 100 for exaggerated proportions. Clothing may stretch.</p>",
      );
    let active = false;
    range.oninput = () => {
      if (!active) remember();
      active = true;
      f.set(key === "Age" ? ageValue(+range.value) : range.value / 100);
      paint();
      sync();
    };
    range.onchange = () => (active = false);
    dice.onclick = () => {
      range.value =
        min + Math.floor(Math.random() * (Math.min(100, max) - min + 1));
      range.oninput();
      active = false;
    };
    paint();
  } else {
    let list, selected, apply;
    if (key === "Frame") {
      list = ["Feminine", "Balanced", "Masculine"].map((name, i) => ({
        id: String(i),
        name,
      }));
      selected = String(Math.round(data.gender * 2));
      apply = (id) => {
        data.gender = +id / 2;
        data.skin =
          "young_caucasian_" + (data.gender >= 0.5 ? "male" : "female");
        data.makeup = 0;
      };
    } else if (recipes[key]) {
      list = choices(key);
      const fields = groups[key].slice(1).map(field);
      selected = selectedFeature(list, fields, data);
      apply = (id) =>
        applyFeature(
          key,
          list.find((o) => o.id === id),
          data,
          catalog,
        );
    } else if (key === "Face") {
      list = starts;
      selected = list.find(
        (o) =>
          o.params.skin === data.skin &&
          Object.entries(o.params.modifiers).every(
            ([k, v]) => data.modifiers[k] === v,
          ),
      )?.id;
      apply = (id) => {
        const p = list.find((o) => o.id === id).params;
        // Keep frame and any detail choices made in later steps.
        const ids = new Set(
          [1, 2, 17, 18].flatMap((g) =>
            catalog.sliders[g].sliders.map((s) => s.id),
          ),
        );
        for (const k of ids) delete data.modifiers[k];
        for (const [k, v] of Object.entries(p.modifiers))
          if (ids.has(k)) data.modifiers[k] = v;
        data.skin = p.skin;
        data.eyes = p.eyes;
      };
      pick.insertAdjacentHTML(
        "beforeend",
        "<p>Sets complexion, face shape and eye color. Your frame and individual feature choices stay in place.</p>",
      );
    } else if (key === "Facial hair") {
      list = Object.entries(beards).map(([k, name]) => ({
        id: "beard-" + k,
        name,
      }));
      selected = "beard-" + data.facialHair;
      apply = (id) => (data.facialHair = id.slice(6));
    } else {
      const prop = key.toLowerCase();
      list = menus[key][prop][1].map((id) => ({ id, name: itemName(id) }));
      if (key !== "Hair")
        list.unshift({
          id: "none",
          name: key === "Outfit" ? "Micro set" : "Barefoot",
        });
      if (key === "Outfit")
        list.unshift({ id: noClothing, name: itemName(noClothing) });
      selected = data[prop];
      apply = (id) => equip(data, prop, id);
    }
    const choose = (id) => {
      const y = $(".quest").scrollTop;
      change(() => apply(id));
      $(".quest").scrollTop = y;
    };
    if (key === "Frame") {
      for (const { name, id } of list) {
        const b = document.createElement("button");
        b.textContent = name;
        b.className = "frameChoice";
        b.innerHTML = `<img alt="" src="/thumbs/frame${id}.webp"><span>${name}</span><em><i data-lucide="check"></i></em>`;
        b.setAttribute("aria-pressed", String(id === selected));
        b.onclick = () => choose(id);
        pick.append(b);
      }
    } else if (key === "Hair") {
      salonPicker(pick, selected, choose);
      pick.insertAdjacentHTML("beforeend", "<h3>Classic cuts</h3>");
      gallery(
        pick,
        list.filter(({ id }) => !Object.hasOwn(salon, id)),
        selected,
        choose,
      );
    } else gallery(pick, list, selected, choose);
    dice.onclick = () => {
      const rest = list.filter((o) => o.id !== selected);
      choose(rest[Math.floor(Math.random() * rest.length)].id);
    };
  }
  createIcons({ icons });
}

previous = session.previous;
// A private, local bookmark can request an existing creation by name.
// Use the gallery switch path so any other open draft is saved first.
function openBookmark() {
  const requested = new URLSearchParams(location.hash.slice(1))
    .get("open")
    ?.trim();
  if (requested) {
    window.history.replaceState(null, "", location.pathname + location.search);
    if ($("#title").value.trim().toLowerCase() === requested.toLowerCase())
      finish();
    else {
      const match = session.latest(requested);
      if (match) switchCharacter(match);
      else $("#library").click();
    }
  }
}
window.addEventListener("hashchange", openBookmark);
openBookmark();
if (session.recovered) saveGuide();
panel();
if (step >= 0) refresh.focus(steps[step][3]);
sync();
