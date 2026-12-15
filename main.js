import { addVolume } from "./volume.js";
import { createCharacter } from "ara3d";
import { faces } from "./faces.js";
import {
  ageValue,
  ageYears,
  describe,
  buildParams,
  tints,
} from "./character.js";
const data = {
  heritage: "",
  skinTint: "#ffffff",
  hairTint: "#ffffff",
  gender: 0,
  age: 0.5,
  weight: 0.48,
  muscle: 0.45,
  height: 0.5,
  hair: "ponytail01",
  skin: "young_caucasian_female",
  eyes: "green",
  outfit: "female_casualsuit01",
  shoes: "shoes01",
  makeup: 0.28,
  modifiers: { "head/head-oval": 0.45 },
};
import * as T from "three";
import {
  createIcons,
  MousePointer2,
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
} from "lucide";
const icons = {
  MousePointer2,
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
};
const $ = (s) => document.querySelector(s),
  stage = $("main"),
  status = $("#status");
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(25, 1, 0.01, 50);
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const canvas = renderer.domElement;
stage.append(canvas);
scene.add(new T.HemisphereLight(0xfff5ee, 0xe3cfcb, 1.15));
function lamp(color, power, x, y, z) {
  let l = new T.DirectionalLight(color, power);
  l.position.set(x, y, z);
  scene.add(l);
}
lamp(0xffeee1, 2.05, -3, 4, 4);
lamp(0xffddbc, 3, 3, 3, -3);
lamp(0xc5deff, 0.65, 4, 1, 2);
let hero,
  full = false,
  yaw = -0.12,
  zoom = 1,
  busy = false,
  revision = 0;
function draw() {
  let w = stage.clientWidth,
    h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  let height = hero?.height || 1.7;
  camera.position.set(
    0,
    full ? height / 2 : height - 0.149,
    ((full ? height * 3.14 : 1.04) * Math.max(1, 0.72 / camera.aspect)) / zoom,
  );
  camera.updateProjectionMatrix();
  if (hero) hero.scene.rotation.y = yaw;
  renderer.render(scene, camera);
  $("#full").classList.toggle("active", full);
  $("#face").classList.toggle("active", !full);
}
new ResizeObserver(draw).observe(stage);
function view(body) {
  full = body;
  zoom = 1;
  yaw = 0;
  draw();
}
$("#face").onclick = () => view(false);
$("#full").onclick = () => view(true);
$("#home").onclick = () => view(full);
function magnify(f) {
  zoom = T.MathUtils.clamp(zoom * f, 0.55, 2);
  draw();
}
$("#plus").onclick = () => magnify(1.15);
$("#minus").onclick = () => magnify(1 / 1.15);
canvas.onwheel = (e) => magnify(Math.exp(-e.deltaY * 0.001));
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
async function update() {
  revision++;
  if (busy) return;
  busy = true;
  $("#export").disabled = true;
  status.textContent = hero ? "Updating…" : "Building character…";
  clearTimeout(timer);
  let current;
  do {
    current = revision;
    try {
      const weight = data.weight;
      let next = await createCharacter(buildParams(data, catalog), {
        assetsUrl: "/assets/",
        animations: "none",
        detail: "high",
      });
      addVolume(next, weight);
      if (hero) {
        scene.remove(hero.scene);
        dispose(hero.scene);
      }
      hero = next;
      scene.add(hero.scene);
      draw();
      status.textContent = "";
      $("#export").disabled = current !== revision;
    } catch (e) {
      console.error(e);
      status.textContent = "Could not build character. Undo or reload.";
    }
  } while (current !== revision);
  busy = false;
}
$("#export").onclick = () => {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([hero.glb]));
  a.download = ($("#title").value || "Character") + ".glb";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const catalog = await fetch("/assets/catalog.json").then((r) => r.json());
const base = structuredClone(data);
const groups = {
  Face: [
    "scan-face",
    ["Face width", 2, 1],
    ["Face length", 2, 2],
    ["Cheekbones", 17, 1, 18],
    ["Chin width", 16, 3],
    ["Fullness", 1, 1],
    ["Forehead height", 3, 1],
    ["Temple fullness", 3, 3],
    ["Chin height", 16, 4],
    ["Chin cleft", 16, 1],
    ["Chin angle", 16, 5],
  ],
  Eyes: [
    "eye",
    ["Eye size", 6, 11, 7],
    ["Spacing", 6, 10, 7],
    ["Outer corner", 6, 12, 7],
    ["Brow height", 4, 2],
    ["Brow angle", 4, 1],
    ["Lid fold", 6, 4, 7],
    ["Under-eye volume", 6, 0, 7],
  ],
  Nose: [
    "triangle",
    ["Width", 8, 4],
    ["Length", 8, 3],
    ["Depth", 8, 5],
    ["Tip height", 10, 6],
    ["Tip width", 9, 1],
    ["Nostril width", 9, 0],
    ["Bridge curve", 10, 1],
    ["Nostril angle", 10, 5],
  ],
  Mouth: [
    "smile",
    ["Width", 11, 0],
    ["Height", 11, 1],
    ["Upper lip", 13, 7],
    ["Lower lip", 13, 5],
    ["Corner height", 13, 3],
    ["Dimples", 13, 0],
    ["Laugh lines", 13, 1],
    ["Cupid’s bow", 12, 4],
  ],
  Ears: [
    "ear",
    ["Size", 14, 1, 15],
    ["Rotation", 14, 5, 15],
    ["Width", 14, 6, 15],
    ["Lobes", 14, 3, 15],
    ["Point", 14, 4, 15],
  ],
  Hair: ["waves"],
  Skin: ["droplet", ["Makeup", "makeup"]],
  Body: [
    "person-standing",
    ["Build · feminine to masculine", "gender"],
    ["Height", "height"],
    ["Muscle", "muscle"],
    ["Body size", "weight"],
    ["Age", "age"],
    ["Torso depth", 19, 0],
    ["Waist depth", 20, 0],
    ["Upper arm fullness", 29, 8, 30],
    ["Thigh fullness", 31, 8, 32],
    ["Torso width", 19, 1],
    ["Hip width", 20, 1],
    ["Neck width", 5, 2],
    ["Hand size", 23, 3, 24],
  ],
  Outfit: ["shirt"],
};
const menus = {
  Hair: {
    hair: ["Hair style", catalog.hair.map((x) => x.id).concat("none")],
    hairTint: ["Hair tint", Object.values(tints)],
  },
  Skin: {
    skin: ["Texture", catalog.skins.map((x) => x.id)],
    skinTint: [
      "Skin tint",
      ["#ffffff", "#ffdaba", "#e0ac85", "#b48162", "#805541"],
    ],
  },
  Eyes: { eyes: ["Iris color", catalog.eyes.map((x) => x.id)] },
  Outfit: {
    outfit: ["Clothes", catalog.outfits.map((x) => x.id)],
    shoes: ["Footwear", catalog.shoes.map((x) => x.id)],
  },
};
let tab = "Face",
  history = [],
  future = [],
  timer;
const snapshot = () => structuredClone(data);
function remember() {
  history.push(snapshot());
  future = [];
}
function sync() {
  $("#undo").disabled = !history.length;
  $("#redo").disabled = !future.length;
  try {
    localStorage.forma = JSON.stringify({ data, title: $("#title").value });
  } catch {}
  clearTimeout(timer);
  $("#export").disabled = true;
  if (busy) revision++;
  else timer = setTimeout(update, 140);
}
try {
  let saved = JSON.parse(localStorage.forma);
  Object.assign(data, saved.data);
  data.age = Math.max(ageValue(18), data.age);
  $("#title").value = saved.title;
} catch {}
$("#title").onchange = sync;
$("header").onclick = (e) => {
  if (e.target.closest("header>svg")) $("#title").select();
};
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
function field([name, g, i, pair]) {
  if (typeof g === "string")
    return {
      name,
      value: data[g],
      set: (v) => (data[g] = v),
      reset: () => (data[g] = base[g]),
    };
  let { id, bipolar } = catalog.sliders[g].sliders[i],
    keys = [id];
  if (pair) keys.push(catalog.sliders[pair].sliders[i].id);
  return {
    name,
    value: ((data.modifiers[id] || 0) + (bipolar ? 1 : 0)) / (bipolar ? 2 : 1),
    set: (v) =>
      keys.forEach((k) => (data.modifiers[k] = bipolar ? 2 * v - 1 : v)),
    reset: () => keys.forEach((k) => delete data.modifiers[k]),
  };
}
const shapes = ["Oval", "Round", "Square", "Diamond"];
function shape(index) {
  shapes.forEach(
    (s, i) =>
      (data.modifiers["head/head-" + s.toLowerCase()] = index === i ? 0.45 : 0),
  );
}
$("#random").onclick = () =>
  change(() => {
    shape(Math.floor(Math.random() * 4));
    for (let key of ["Face", "Eyes", "Nose", "Mouth", "Body"])
      for (let item of groups[key].slice(1, 5))
        field(item).set(0.2 + Math.random() * 0.6);
    for (let k of ["Hair", "Eyes", "Skin"]) {
      let [key, [, choices]] = Object.entries(menus[k])[0];
      data[key] = choices[Math.floor(Math.random() * choices.length)];
    }
  });
function openTab(k) {
  $("aside").scrollTop = 0;
  tab = k;
  panel();
  view(["Body", "Outfit"].includes(k));
}
for (let [key, [icon]] of Object.entries(groups)) {
  let b = document.createElement("button");
  b.innerHTML = '<i data-lucide="' + icon + '"></i>' + key;
  b.onclick = () => openTab(key);
  $("nav").append(b);
}
const starts = faces(catalog);
let collection = null;
function gallery(parent, items, selected, pick) {
  const grid = document.createElement("div");
  grid.className = "gallery";
  for (let { id, name } of items) {
    const b = document.createElement("button"),
      img = document.createElement("img");
    img.src = "/thumbs/" + id + ".webp";
    img.alt = "";
    b.title = name;
    b.setAttribute("aria-pressed", String(selected === id));
    b.append(img, document.createTextNode(name));
    b.onclick = () => pick(id);
    grid.append(b);
  }
  parent.append(grid);
}
function presets(parent) {
  collection ??= data.gender >= 0.5 ? 1 : 0;
  const d = document.createElement("details");
  d.open = presets.open || false;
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
          if (i > 0 && i < 19 && i !== 5)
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
    '<label for="brief">Describe your character</label><textarea id="brief" rows="3" placeholder="Tall white male, 260 lbs, short blond hair parted to the side, 52 years old, Dutch heritage"></textarea><button>Apply description</button><p role="status"></p>';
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
    change(() => Object.assign(data, patch));
    view(false);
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
  const special = {
    none: "Bald",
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

function panel() {
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("active", b.textContent === tab));
  let aside = $("aside"),
    fields = groups[tab].slice(1).map(field),
    menu = menus[tab] || {};
  aside.innerHTML =
    "<h2>" +
    tab +
    '<button title="Reset ' +
    tab +
    '"><i data-lucide="rotate-ccw"></i></button></h2>';
  $("aside button").onclick = () =>
    change(() => {
      fields.forEach((f) => f.reset());
      for (let k in menu) data[k] = base[k] ?? "#ffffff";
      if (tab === "Face") shape(0);
    });
  if (tab === "Face") {
    description(aside);
    presets(aside);
  }
  if (tab === "Face") {
    aside.insertAdjacentHTML(
      "beforeend",
      "<h3>Face shape</h3><section></section><h3>Proportions</h3>",
    );
    shapes.forEach((s, i) => {
      let b = document.createElement("button");
      let path = [
        "M5 20 C5 -2 35 -2 35 20 C35 36 26 46 20 46 S5 36 5 20Z",
        "M2 23 C2 -3 38 -3 38 23 S2 49 2 23Z",
        "M3 17 Q3 3 20 3 T37 17 L36 36 Q34 45 20 45 T4 36Z",
        "M3 24 L8 9 Q20 -2 32 9 L37 24 Q33 38 20 46 Q7 38 3 24Z",
      ][i];
      b.innerHTML =
        '<svg class="shape" viewBox="0 0 40 49" stroke="currentColor" stroke-width="1.35" fill="none"><path d="' +
        path +
        '"/><path opacity=".55" d="M10 21l6 1m8 0 6-1M20 23l-2 7h4m-7 5q5 2 10 0"/></svg>' +
        s;
      if (data.modifiers["head/head-" + s.toLowerCase()])
        b.className = "chosen";
      b.onclick = () => change(() => shape(i));
      $("section").append(b);
    });
  }
  for (let [k, [name, options]] of Object.entries(menu)) {
    if (["hair", "outfit", "shoes"].includes(k)) {
      aside.insertAdjacentHTML("beforeend", "<h3>" + name + "</h3>");
      gallery(
        aside,
        options.map((id) => ({ id, name: itemName(id) })),
        data[k],
        (id) => change(() => (data[k] = id)),
      );
      continue;
    }
    let label = document.createElement("label"),
      select = document.createElement("select");
    label.textContent = name;
    label.append(select);
    if (k === "hairTint") aside.querySelector("h2").after(label);
    else aside.append(label);
    for (let v of options)
      select.add(
        new Option(
          k === "hairTint"
            ? Object.keys(tints).find((key) => tints[key] === v)
            : v.replaceAll("_", " "),
          v,
        ),
      );
    select.value = data[k] ?? "#ffffff";
    select.onchange = () => change(() => (data[k] = select.value));
  }
  let details = document.createElement("details");
  details.innerHTML = "<summary>Fine details</summary>";
  fields.forEach((f, i) => {
    let container = i < (tab === "Body" ? 5 : 4) ? aside : details,
      label = document.createElement("label"),
      range = document.createElement("input"),
      out = document.createElement("output");
    range.type = "range";
    range.id = "slider" + i;
    label.htmlFor = range.id;
    label.textContent = f.name;
    label.append(out);
    container.append(label, range);
    const mass = f.name === "Body size",
      age = f.name === "Age";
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
      f.set(age ? ageValue(+range.value) : range.value / 100);
      paint();
      sync();
    };
    range.onchange = () => (editing = false);
    range.ondblclick = () => change(f.reset);
  });
  if (fields.length > (tab === "Body" ? 5 : 4)) aside.append(details);
  createIcons({ icons });
}
let start;
canvas.onpointerdown = (e) => {
  start = [e.clientX, e.clientY, yaw];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (start) {
    yaw = start[2] + (e.clientX - start[0]) * 0.009;
    draw();
  }
};
canvas.onpointercancel = () => (start = null);
canvas.onpointerup = (e) => {
  if (!start) return;
  let moved = Math.hypot(e.clientX - start[0], e.clientY - start[1]);
  start = null;
  if (moved > 5 || !hero) return;
  let rect = canvas.getBoundingClientRect(),
    ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: (2 * (e.clientX - rect.x)) / rect.width - 1,
      y: 1 - (2 * (e.clientY - rect.y)) / rect.height,
    },
    camera,
  );
  let hit = ray.intersectObject(hero.scene)[0];
  if (!hit) return view(true);
  let point = hero.scene.worldToLocal(hit.point),
    x = Math.abs(point.x),
    d = hero.height - point.y;
  openTab(
    /hair/i.test(hit.object.name + hit.object.material.name) || d < 0.056
      ? "Hair"
      : d > 0.27
        ? "Body"
        : x > 0.066
          ? "Ears"
          : d < 0.086
            ? "Face"
            : d < 0.134
              ? "Eyes"
              : d < 0.17 && x < 0.028
                ? "Nose"
                : d < 0.205 && x < 0.039
                  ? "Mouth"
                  : "Face",
  );
};
panel();
sync();
