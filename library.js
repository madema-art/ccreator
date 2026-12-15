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
