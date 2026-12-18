import { validInk } from "./illustration.js";
import { privateBackup } from "./private-backup.js";
import { validPortrait } from "./portrait-panel.js";
import { validGroom } from "./grooming.js";
import { defaults as areolaDefaults } from "./areola.js";
import {
  pastieShapes,
  pieces,
  textiles,
  heels,
  suitChoices,
} from "./intimates.js";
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
  for (const key of ["aging", "bellySize"])
    if (
      key in copy &&
      !(Number.isFinite(copy[key]) && copy[key] >= 0.01 && copy[key] <= 1)
    )
      throw Error("Invalid appearance slider");
  if (!validPortrait(copy.portrait, copy.adornments))
    throw Error("Invalid portrait");
  if (
    copy.hairDesign &&
    (!record(copy.hairDesign) ||
      !Object.entries(copy.hairDesign).every(([key, v]) =>
        ["rootColor", "highlightColor", "grayColor", "silverColor"].includes(
          key,
        )
          ? typeof v === "string" && hex(v)
          : Number.isFinite(v) && v >= 0 && v <= 1,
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
    const { details, paint, tone, lipTone, pubicHair } = copy.surface;
    const { stylization, illustrated } = copy.surface;
    if (
      !validInk(copy.surface) ||
      (stylization !== undefined &&
        (!Number.isFinite(stylization) ||
          stylization < 0 ||
          stylization > 1)) ||
      (illustrated !== undefined && typeof illustrated !== "boolean")
    )
      throw Error("Invalid skin style");
    if (pubicHair !== undefined && !validGroom(pubicHair))
      throw Error("Invalid pubic hair settings");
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
        (style.boot != null && typeof style.boot !== "boolean") ||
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
          !(key === "color" ||
          key === "trim" ||
          (pieces[id].pantyhose && key === "gussetColor")
            ? hex(v)
            : id === "liquid" && Object.hasOwn(suitChoices, key)
              ? suitChoices[key].includes(v)
              : key === "shape" && id === "pasties"
                ? pastieShapes.includes(v)
                : key === "fabric"
                  ? textiles.includes(v)
                  : (["opacity", "support"].includes(key) ||
                      (pieces[id].fittedCup && key === "cup") ||
                      (pieces[id].pantyhose && key === "gussetOpacity") ||
                      (id === "liquid" &&
                        ["shine", "tension"].includes(key))) &&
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
import { collectionStore, portraitQueue, discardPortrait } from "./gallery.js";
import {
  createIcons,
  X,
  Download,
  Upload,
  CopyPlus,
  Trash2,
  Search,
  Plus,
  Images,
} from "lucide";

export function library({ read, open, portrait, untouched, initialId }) {
  let id = initialId,
    toastTimer,
    removed;
  const store = collectionStore();
  const preview = portraitQueue(portrait);
  const dialog = document.createElement("dialog");
  dialog.id = "creations";
  dialog.setAttribute("aria-labelledby", "galleryTitle");
  const toast = document.createElement("div");
  toast.id = "galleryToast";
  toast.setAttribute("role", "status");
  toast.hidden = true;
  document.body.append(dialog, toast);
  dialog.innerHTML = `
    <div class="galleryHead">
      <div><small>FORMA &nbsp; / &nbsp; CHARACTER STUDIO</small><h2 id="galleryTitle">My creations</h2></div>
      <button aria-label="Close" data-close><i data-gallery-icon="x"></i></button>
    </div>
    <div class="galleryTools">
      <label><i data-gallery-icon="search"></i><input type="search" placeholder="Search by name" aria-label="Search by name"></label>
      <select aria-label="Sort characters"><option value="recent">Recently saved</option><option value="alpha">Name A–Z</option><option value="old">Oldest first</option></select>
      <button data-import><i data-gallery-icon="upload"></i>Import</button>
      <button data-new><i data-gallery-icon="plus"></i>New character</button>
    </div>
    <input type="file" hidden accept=".json">
    <div class="galleryContent"><div class="creationGrid"></div></div>
    <div class="galleryBottom"><div><b data-count></b><small>Saved in this browser</small></div>
      <button data-backup>GitHub backup</button>
      <button data-copy title="Save a separate copy of the current character"><i data-gallery-icon="copy-plus"></i>Save copy</button>
      <button data-download title="Download the current character"><i data-gallery-icon="download"></i>Download</button>
    </div><p role="status"></p>`;
  const find = (q) => dialog.querySelector(q),
    box = find(".creationGrid"),
    search = find("[type=search]"),
    sort = find("select"),
    input = find("[type=file]"),
    status = find("[role=status]");
  const icons = { X, Download, Upload, CopyPlus, Trash2, Search, Plus, Images };
  function message(text) {
    if (dialog.open) {
      status.textContent = text;
      return;
    }
    clearTimeout(toastTimer);
    toast.textContent = text;
    toast.hidden = false;
    toastTimer = setTimeout(() => (toast.hidden = true), 3500);
  }
  const backup = find("[data-backup]");
  const cloud = privateBackup(backup, message, (file) => {
    const marker = JSON.parse(
      localStorage.getItem("forma-upper-smile-v1") || "null",
    );
    if (!marker?.backup || marker.title !== file.title || marker.id !== id)
      return;
    const entry = store.list().find((e) => e.id === marker.backup);
    if (entry) return preset(entry.data, marker.title);
  });
  backup.onclick = () => {
    if (!id && !save(false, true)) return;
    if (!id) return message("Save a character first.");
    cloud.toggle(read(), id);
  };
  function save(copy = false, automatic = false) {
    if (automatic && !id && (untouched() || removed === JSON.stringify(read())))
      return true;
    try {
      const file = read();
      if (copy)
        file.title = (file.title || "Untitled").slice(0, 29) + " · Copy";
      const old = !copy && id && store.list().find((item) => item.id === id);
      const entry = store.save(file, copy ? null : id);
      if (!old || old.saved !== entry.saved) {
        discardPortrait(old);
        preview.capture(entry);
      }
      if (!copy) {
        id = entry.id;
        localStorage.forma = JSON.stringify({ ...file, galleryId: id });
      }
      if (!copy && !automatic) cloud.save(file, id);
      if (!automatic) message(copy ? "Copy saved" : "Saved to Gallery");
      return true;
    } catch {
      message(
        "Couldn’t save in this browser. Download a copy and free up space before switching.",
      );
      return false;
    }
  }
  function restore(entry) {
    if (entry.id && entry.id === id) {
      dialog.close();
      return;
    }
    try {
      if (open(entry)) dialog.close();
    } catch {
      message("Could not read this character. Your draft is still open.");
    }
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries)
        if (isIntersecting) {
          observer.unobserve(target);
          preview(target.entry, target);
        }
    },
    { root: find(".galleryContent"), rootMargin: "120px" },
  );
  function draw() {
    observer.disconnect();
    box.replaceChildren();
    let list;
    try {
      list = store.list();
    } catch {
      message(
        "Couldn’t read your gallery. Your saved data has been left in place.",
      );
      return;
    }
    find("[data-count]").textContent =
      list.length + " character" + (list.length === 1 ? "" : "s");
    const query = search.value.trim().toLocaleLowerCase();
    list = list.filter((item) =>
      (item.title || "Untitled").toLocaleLowerCase().includes(query),
    );
    if (sort.value === "alpha")
      list.sort((a, b) => a.title.localeCompare(b.title));
    else
      list.sort(
        (a, b) =>
          ((b.saved || 0) - (a.saved || 0)) * (sort.value === "old" ? -1 : 1),
      );
    for (const entry of list) {
      const title = entry.title || "Untitled",
        current = id === entry.id;
      const card = document.createElement("div");
      card.className = "portraitCard" + (current ? " current" : "");
      card.innerHTML = `<button class="openPortrait"><div class="portraitArt"><em></em><img alt="">${current ? "<small>In studio</small>" : ""}</div><b></b><time></time></button><button class="removePortrait"><i data-gallery-icon="trash-2"></i></button>`;
      card.querySelector("em").textContent = title
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase();
      card.querySelector("b").textContent = title;
      card.querySelector("time").textContent = entry.saved
        ? new Date(entry.saved).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
        : "Saved character";
      const img = card.querySelector("img");
      img.entry = entry;
      const button = card.querySelector(".openPortrait");
      button.setAttribute("aria-label", "Open " + title);
      button.onclick = () => restore(entry);
      const del = card.querySelector(".removePortrait");
      del.setAttribute("aria-label", "Delete " + title);
      del.onclick = () => {
        if (!confirm("Delete “" + title + "” from your gallery?")) return;
        try {
          store.remove(entry.id);
          discardPortrait(entry);
          if (current) {
            id = null;
            removed = JSON.stringify(read());
            localStorage.forma = removed;
          }
          draw();
        } catch {
          message("Couldn’t delete this character.");
        }
      };
      box.append(card);
      observer.observe(img);
    }
    if (!list.length) {
      box.innerHTML =
        '<div class="galleryEmpty"><i data-gallery-icon="images"></i><h3></h3><p></p><button></button></div>';
      find("h3").textContent = query
        ? "No matching characters"
        : "Start your collection";
      find(".galleryEmpty p").textContent = query
        ? "Try another name."
        : "Save your current character to see their portrait here.";
      const btn = find(".galleryEmpty button");
      btn.textContent = query ? "Clear search" : "Save current character";
      btn.onclick = () => {
        if (query || save()) {
          search.value = "";
          draw();
        }
      };
    }
    createIcons({ icons, root: dialog, nameAttr: "data-gallery-icon" });
    // Keep editor-wide icon passes from replacing gallery SVGs.
    for (const svg of dialog.querySelectorAll("svg[data-gallery-icon]")) {
      svg.removeAttribute("data-lucide");
      svg.removeAttribute("data-gallery-icon");
    }
  }
  function show() {
    cloud.refresh();
    status.textContent = "";
    search.value = "";
    dialog.showModal();
    draw();
    find(".galleryContent").scrollTop = 0;
  }
  find("[data-close]").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    observer.disconnect();
    box.replaceChildren();
  });
  find("[data-copy]").onclick = () => {
    if (save(true)) {
      search.value = "";
      draw();
    }
  };
  find("[data-new]").onclick = () => {
    if (open(null)) dialog.close();
  };
  find("[data-download]").onclick = () => {
    const a = document.createElement("a"),
      file = read();
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(file)], { type: "application/json" }),
    );
    a.download = (file.title || "Character") + ".forma.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  find("[data-import]").onclick = () => input.click();
  input.onchange = async () => {
    try {
      const { title, format, version, data } = JSON.parse(
        await input.files[0].text(),
      );
      restore({ title, format, version, data });
    } catch {
      message("Choose a valid Forma JSON file.");
    }
    input.value = "";
  };
  search.oninput = draw;
  sort.onchange = draw;
  document.querySelector("#library").onclick = show;
  document.querySelector("#save").onclick = () => save();
  return {
    save,
    backup(file) {
      try {
        store.save(file, file.id);
        return true;
      } catch {
        message("Backup failed. Free space before applying the portrait.");
        return false;
      }
    },
    get id() {
      return id;
    },
    select(next) {
      id = next || null;
      removed = null;
    },
    beforeSwitch: () => save(false, true),
  };
}
