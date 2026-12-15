import { defaults as areolaDefaults } from "./areola.js";
import { pieces, textiles, heels } from "./intimates.js";
export const preset = (data, title) => ({
  format: "forma",
  version: 2,
  data,
  title,
});
export function unpack(file, base) {
  if (
    !file?.data ||
    (file.format && file.format !== "forma") ||
    (file.version ?? 1) > 2 ||
    typeof file.title !== "string"
  )
    throw Error("Unsupported Forma file");
  const copy = structuredClone(base);
  for (const [key, value] of Object.entries(file.data)) {
    if (!Object.hasOwn(copy, key)) continue;
    if (
      typeof value !== typeof copy[key] ||
      value === null ||
      Array.isArray(value) !== Array.isArray(copy[key])
    )
      throw Error("Invalid character field");
    copy[key] = value;
  }
  if (!Object.values(copy.modifiers).every(Number.isFinite))
    throw Error("Invalid face settings");
  const record = (v) => v && typeof v === "object" && !Array.isArray(v);
  const hex = (v) => /^#[a-f0-9]{6}$/i.test(v);
  for (const key of ["stance", "gusset"])
    if (key in copy && !(copy[key] >= 0 && copy[key] <= 1))
      throw Error("Invalid fit");
  if (
    copy.hairDesign &&
    (!record(copy.hairDesign) ||
      !Object.values(copy.hairDesign).every(
        (v) => Number.isFinite(v) && v >= 0 && v <= 1,
      ))
  )
    throw Error("Invalid hair design");
  if (copy.portraits) {
    const { a, b, target, amount } = copy.portraits;
    if (
      ![a, b].every((i) => Number.isInteger(i) && i >= 0 && i < 20) ||
      !["a", "b"].includes(target) ||
      !(amount >= 0 && amount <= 1)
    )
      throw Error("Invalid portrait selection");
  }
  if (copy.surface) {
    const { details, paint, tone, lipTone } = copy.surface;
    if (
      (tone != null && !hex(tone)) ||
      (lipTone != null && !hex(lipTone)) ||
      (details != null && !record(details)) ||
      (paint != null && !record(paint))
    )
      throw Error("Invalid surface");
    const { areola } = copy.surface;
    if (
      areola !== undefined &&
      (!record(areola) ||
        Object.entries(areola).some(([key, value]) =>
          key === "color"
            ? !hex(value)
            : !Object.hasOwn(areolaDefaults, key) ||
              !Number.isFinite(value) ||
              value < 0 ||
              value > 1,
        ))
    )
      throw Error("Invalid areola settings");
    if (!Object.values(details || {}).every(Number.isFinite))
      throw Error("Invalid skin details");
    for (const [k, v] of Object.entries(paint || {})) {
      if (
        k === "name"
          ? typeof v !== "string"
          : k.endsWith("Color")
            ? !hex(v)
            : !Number.isFinite(v)
      )
        throw Error("Invalid makeup");
    }
  }
  if (copy.basics) {
    if (!record(copy.basics)) throw Error("Invalid base layers");
    for (const [slot, finish] of Object.entries(copy.basics)) {
      if (!["top", "bottom"].includes(slot) || !record(finish))
        throw Error("Invalid base piece");
      for (const [key, value] of Object.entries(finish)) {
        const valid = ["color", "trim"].includes(key)
          ? typeof value === "string" && hex(value)
          : key === "fabric"
            ? textiles.includes(value)
            : [
                "coverage",
                "opacity",
                ...(slot === "bottom" ? ["rise"] : []),
              ].includes(key) &&
              Number.isFinite(value) &&
              value >= 0 &&
              value <= 1;
        if (!valid) throw Error("Invalid base finish");
      }
    }
  }
  if (
    copy.layers?.topless !== undefined &&
    typeof copy.layers.topless !== "boolean"
  )
    throw Error("Invalid top visibility");
  if (copy.shoeStyle) {
    for (const [id, style] of Object.entries(copy.shoeStyle)) {
      if (
        !/^[a-z0-9_]+$/.test(id) ||
        !record(style) ||
        (style.color != null && !hex(style.color)) ||
        (style.pattern != null &&
          !["nappa", "patent", "leather"].includes(style.pattern)) ||
        (style.type != null &&
          (!Number.isInteger(style.type) || !heels[style.type])) ||
        (style.height != null &&
          (!Number.isInteger(style.height) ||
            style.height < 2 ||
            style.height > 10))
      )
        throw Error("Invalid shoe style");
    }
  }
  if (copy.layers) {
    const { lingerie = {}, finishes = {} } = copy.layers;
    if (!record(lingerie) || !record(finishes)) throw Error("Invalid wardrobe");
    for (const [slot, id] of Object.entries(lingerie))
      if (
        typeof id !== "string" ||
        !Object.hasOwn(pieces, id) ||
        pieces[id].slot !== slot
      )
        throw Error("Invalid lingerie piece");
    for (const [id, style] of Object.entries(finishes)) {
      if (!Object.hasOwn(pieces, id) || !record(style))
        throw Error("Invalid garment finish");
      for (const [key, v] of Object.entries(style)) {
        if (
          !(key === "color" || key === "trim"
            ? hex(v)
            : key === "fabric"
              ? textiles.includes(v)
              : ["opacity", "support"].includes(key) &&
                Number.isFinite(v) &&
                v >= 0 &&
                v <= 1)
        )
          throw Error("Invalid garment setting");
      }
    }
    for (const slot of ["top", "bottom", "jacket", "dress"])
      if (copy.layers[slot] && !/^[a-z0-9_]+$/.test(copy.layers[slot]))
        throw Error("Invalid layer");
    if (
      copy.layers.styles &&
      (!record(copy.layers.styles) ||
        !Object.values(copy.layers.styles).every(record))
    )
      throw Error("Invalid styles");
  }
  if (
    copy.tissue &&
    !Object.values(copy.tissue).every(
      (n) => Number.isFinite(n) && n >= 0 && n <= 1,
    )
  )
    throw Error("Invalid tissue");
  return { data: copy, title: file.title.slice(0, 36) };
}
export function library(read, open) {
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  dialog.innerHTML =
    '<h2>Characters<button aria-label="Close">×</button></h2><p>Save a copy in this browser or download an editable Forma file.</p><div class="files"><button>Save copy</button><button>Download</button><button>Import</button></div><input type=file hidden accept=".json"><p role=status></p><article></article>';
  const [close, save, download, load] = dialog.querySelectorAll("button"),
    input = dialog.querySelector("input"),
    status = dialog.querySelector("[role=status]");
  const entries = () => JSON.parse(localStorage.formaLibrary || "[]");
  function store(list) {
    try {
      localStorage.formaLibrary = JSON.stringify(list);
      draw();
    } catch {
      status.textContent = "Storage full. Download a file instead.";
    }
  }
  function restore(entry) {
    try {
      open(entry);
      dialog.close();
    } catch {
      status.textContent = "Could not read this character.";
    }
  }
  function draw() {
    const box = dialog.querySelector("article");
    box.replaceChildren();
    entries().forEach((entry, i) => {
      const row = document.createElement("div"),
        button = document.createElement("button"),
        remove = document.createElement("button");
      button.textContent =
        (entry.title || "Untitled") +
        " · " +
        new Date(entry.saved).toLocaleString();
      button.onclick = () => restore(entry);
      remove.textContent = "Delete";
      remove.onclick = () => {
        if (confirm("Delete this saved copy?"))
          store(entries().filter((_, j) => j !== i));
      };
      row.append(button, remove);
      box.append(row);
    });
  }
  close.onclick = () => dialog.close();
  save.onclick = () => store([{ ...read(), saved: Date.now() }, ...entries()]);
  download.onclick = () => {
    const a = document.createElement("a"),
      file = read();
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(file)], { type: "application/json" }),
    );
    a.download = (file.title || "Character") + ".forma.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  load.onclick = () => input.click();
  input.onchange = async () => {
    try {
      restore(JSON.parse(await input.files[0].text()));
    } catch {
      status.textContent = "Choose a valid Forma JSON file.";
    }
    input.value = "";
  };
  document.querySelector("#library").onclick = () => {
    status.textContent = "";
    draw();
    dialog.showModal();
  };
}
