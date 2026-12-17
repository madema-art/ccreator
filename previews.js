import * as T from "three";
import { previewGloss } from "./skin-detail.js";
import { paintSurface } from "./surface.js";

// One shared target and one in-flight read. Never modify the viewport camera
// or the editable atlas. Drop old work as soon as a gallery is replaced.
export function previewQueue(renderer, scene) {
  let generation = 0,
    running = false,
    observer,
    pending = [],
    target;
  const srgb = Uint8ClampedArray.from({ length: 256 }, (_, i) => {
    const n = i / 255;
    return 255 * (n <= 0.0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - 0.055);
  });
  const size = 256,
    camera = new T.PerspectiveCamera(25, 1, 0.01, 10);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = T.SRGBColorSpace;
  async function render(hero, data) {
    const draw = () => renderAtRest(hero, data);
    return hero.studioPose ? hero.studioPose.portrait(draw) : draw();
  }
  async function renderAtRest(hero, data) {
    target ??= new T.WebGLRenderTarget(size, size, { depthBuffer: true });
    // Keep the display material and the export atlas untouched.
    const original = hero.atlas.material;
    const material = { map: texture, color: original.color.clone() };
    const atlas = { ...hero.atlas, canvas, samples: [], material };
    paintSurface({ atlas }, data);
    const map = original.map,
      roughness = original.roughness,
      color = original.color.clone();
    const oldTarget = renderer.getRenderTarget();
    camera.position.set(0, hero.height + hero.scene.position.y - 0.126, 0.535);
    try {
      previewGloss(original, atlas.gloss);
      original.map = texture;
      original.roughness = material.roughness;
      original.color.copy(material.color);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    } finally {
      previewGloss(original, hero.atlas.gloss ?? 0);
      original.map = map;
      original.roughness = roughness;
      original.color.copy(color);
      renderer.setRenderTarget(oldTarget);
    }
    const pixels = new Uint8Array(size * size * 4);
    await renderer.readRenderTargetPixelsAsync(
      target,
      0,
      0,
      size,
      size,
      pixels,
    );
    // readRenderTargetPixels returns linear RGB. ImageData expects sRGB.
    for (let i = 0; i < pixels.length; i++)
      if (i % 4 !== 3) pixels[i] = srgb[pixels[i]];
    const image = document.createElement("canvas");
    image.width = image.height = size;
    const ctx = image.getContext("2d"),
      frame = ctx.createImageData(size, size);
    for (let i = 0; i < size; i++)
      frame.data.set(
        pixels.subarray(4 * i * size, 4 * (i + 1) * size),
        4 * (size - i - 1) * size,
      );
    ctx.putImageData(frame, 0, 0);
    return image.toDataURL("image/webp", 0.89);
  }
  async function drain() {
    if (running) return;
    running = true;
    try {
      while (pending.length) {
        await new Promise((resolve) => setTimeout(resolve, 90));
        const task = pending.shift();
        if (!task || !task.node.isConnected || task.generation !== generation)
          continue;
        const { hero, node, settings, key } = task;
        let url = hero.cache.get(key);
        if (!url) {
          try {
            url = await render(hero, settings);
          } catch (error) {
            console.warn("Makeup thumbnail unavailable", error);
            continue;
          }
        }
        if (task.generation !== generation) continue;
        if (hero.cache.size >= 48)
          hero.cache.delete(hero.cache.keys().next().value);
        hero.cache.set(key, url);
        node.src = url;
      }
    } catch (e) {
      console.warn("Keeping palette fallback", e);
    } finally {
      running = false;
    }
  }
  return (hero, data) => {
    generation++;
    observer?.disconnect();
    pending = [];
    const nodes = document.querySelectorAll(
      ".makeupGrid img, .currentLook img",
    );
    if (!nodes.length || !hero) return;
    hero.cache ??= new Map();
    const id = generation;
    observer = new IntersectionObserver(
      (entries) => {
        if (id !== generation) return;
        for (const { isIntersecting, target } of entries) {
          const node = target.querySelector("img");
          if (!isIntersecting) {
            pending = pending.filter((t) => t.node !== node);
            continue;
          }
          const settings = {
            ...data,
            makeup: 0,
            surface: { ...data.surface, paint: node.styleData },
          };
          const key = JSON.stringify([
            settings.skinTint,
            settings.hair,
            settings.hairDesign,
            settings.hairTint,
            settings.surface,
          ]);
          if (hero.cache.has(key)) node.src = hero.cache.get(key);
          else pending.push({ hero, node, settings, key, generation: id });
        }
        drain();
      },
      { root: document.querySelector("aside") },
    );
    for (const node of nodes) observer.observe(node.parentElement);
  };
}
