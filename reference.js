import "./reference.css";
import {
  createElement,
  ImagePlus,
  X,
  ScanFace,
  Minus,
  Plus,
  RotateCcw,
  EyeOff,
  Image as Photo,
} from "lucide";

// A local comparison layer. Nothing here is part of the Three.js scene or draft.
export function faceReference(main, focusFace) {
  const picker = document.createElement("button");
  picker.id = "referencePicker";
  picker.innerHTML =
    "<span><b></b><small>Choose or drop a photo · This session only</small></span>";
  picker.prepend(createElement(ImagePlus));
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp,image/avif";
  input.hidden = true;
  picker.onclick = () => input.click();

  const view = document.createElement("article");
  view.id = "reference";
  view.setAttribute("aria-label", "Face reference");
  view.innerHTML = `
    <span class="photoSurface" tabindex="0" aria-label="Reference photo. Drag or use arrow keys to move. Scroll to zoom."></span>
    <span class="refBar">
      <button id="split">Side by side</button>
      <button id="overlay">Overlay</button>
    </span>
    <span class="refAdjust">
      <label>Opacity <input type="range" min="0" max="100" value="50"></label>
      <button id="refMove"></button>
    </span>
    <span class="refZoom"></span>`;
  const find = (selector) => view.querySelector(selector);
  const surface = find(".photoSurface");
  const adjust = find(".refAdjust");
  const opacity = find("input");
  const move = find("#refMove");
  const error = document.createElement("div");
  error.id = "refError";
  error.setAttribute("role", "alert");
  const show = document.createElement("button");
  show.id = "showReference";
  show.append(createElement(Photo), "Show reference");
  main.append(input, view, show, error);

  let photo,
    pending,
    errorTimer,
    overlay = false,
    locked = false,
    reframe = false,
    drag;
  let x = 0,
    y = 0,
    scale = 1;
  function position() {
    // Store the offset in photo units so the same landmarks stay aligned across modes.
    x = Math.max(-scale / 2, Math.min(scale / 2, x));
    y = Math.max(-scale / 2, Math.min(scale / 2, y));
    photo.style.transform = `translate(${100 * x - 50}%, ${100 * y - 50}%) scale(${scale})`;
  }
  function reset() {
    x = y = 0;
    scale = 1;
    position();
  }
  function zoom(factor, px = 0, py = 0) {
    const next = Math.max(0.25, Math.min(12, scale * factor));
    x = px + ((x - px) * next) / scale;
    y = py + ((y - py) * next) / scale;
    scale = next;
    position();
  }
  surface.title = "Drag to move the photo · Scroll to zoom";
  surface.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    surface.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  surface.onlostpointercapture = () => (drag = null);
  surface.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    x += (e.clientX - drag.x) / photo.clientWidth;
    y += (e.clientY - drag.y) / photo.clientHeight;
    drag.x = e.clientX;
    drag.y = e.clientY;
    position();
  };
  surface.onwheel = (e) => {
    e.preventDefault();
    zoom(
      e.deltaY < 0 ? 1.12 : 1 / 1.12,
      (e.offsetX - surface.clientWidth / 2) / photo.clientWidth,
      (e.offsetY - surface.clientHeight / 2) / photo.clientHeight,
    );
  };
  surface.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    x +=
      (e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0) /
      photo.clientWidth;
    y +=
      (e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0) /
      photo.clientHeight;
    position();
  };
  function iconButton(parent, icon, title, action) {
    const button = document.createElement("button");
    button.title = title;
    button.setAttribute("aria-label", title);
    button.append(createElement(icon));
    button.onclick = action;
    find(parent).append(button);
  }
  iconButton(".refBar", ScanFace, "Center character face", focusFace);
  iconButton(".refBar", EyeOff, "Hide reference", () => hide());
  iconButton(".refBar", X, "Remove reference", clear);
  iconButton(".refZoom", Minus, "Zoom photo out", () => zoom(0.8));
  iconButton(".refZoom", RotateCcw, "Reset photo", reset);
  iconButton(".refZoom", Plus, "Zoom photo in", () => zoom(1.25));
  function render(visible) {
    view.hidden = !visible;
    show.hidden = !photo || visible;
    main.classList.toggle("comparing", visible);
    main.classList.toggle("splitView", visible && !overlay);
    picker.querySelector("b").textContent = photo
      ? "Replace face reference"
      : "Add face reference";
    find("#split").setAttribute("aria-pressed", String(!overlay));
    find("#overlay").setAttribute("aria-pressed", String(overlay));
    adjust.hidden = !overlay;
    move.textContent = locked ? "Move photo" : "Move model";
    surface.inert = locked;
    opacity.style.setProperty("--x", opacity.value + "%");
    surface.style.opacity = overlay ? opacity.value / 100 : 1;
  }
  function mode(over) {
    overlay = over;
    locked = false;
    render(true);
  }
  find("#split").onclick = () => mode(false);
  find("#overlay").onclick = () => mode(true);
  move.onclick = () => {
    locked = !locked;
    render(true);
  };
  opacity.oninput = () => render(true);
  function hide(cameraChanged = false) {
    reframe = cameraChanged;
    render(false);
  }
  show.onclick = () => {
    render(true);
    if (reframe) focusFace();
  };
  function clear() {
    pending = null;
    clearTimeout(errorTimer);
    error.textContent = "";
    if (photo) URL.revokeObjectURL(photo.src);
    photo = null;
    surface.replaceChildren();
    hide();
  }
  async function load(file) {
    if (!file) return;
    const candidate = new Image();
    pending = candidate;
    clearTimeout(errorTimer);
    error.textContent = "";
    try {
      if (!input.accept.split(",").includes(file.type)) throw Error();
      candidate.src = URL.createObjectURL(file);
      candidate.alt = "Face reference";
      await candidate.decode();
      if (pending !== candidate) return;
      clear();
      photo = candidate;
      photo.style.setProperty(
        "--ratio",
        photo.naturalWidth / photo.naturalHeight,
      );
      surface.append(photo);
      reset();
      opacity.value = 50;
      mode(false);
      focusFace();
    } catch {
      if (pending === candidate) {
        error.textContent =
          "Can't open photo. Choose a JPG, PNG, WebP or AVIF image.";
        errorTimer = setTimeout(() => (error.textContent = ""), 5500);
      }
    } finally {
      if (pending === candidate) pending = null;
      if (candidate !== photo && candidate.src)
        URL.revokeObjectURL(candidate.src);
    }
  }
  input.onchange = () => {
    load(input.files[0]);
    input.value = "";
  };
  picker.ondragover = (e) => {
    e.preventDefault();
    picker.classList.add("dragging");
  };
  picker.ondragleave = () => picker.classList.remove("dragging");
  picker.ondrop = (e) => {
    e.preventDefault();
    picker.classList.remove("dragging");
    load(e.dataTransfer.files[0]);
  };
  clear();
  return {
    picker,
    clear,
    hide,
    get visible() {
      return !view.hidden;
    },
  };
}
