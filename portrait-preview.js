import { headshot } from "./gallery-portrait.js";
import { finery } from "./finery.js";
import { feathered } from "./feathered.js";
import { startCut } from "./pixie-cuts.js";
import { scalp } from "./coiffure.js";
import { roundPortrait } from "./round-profile.js";

// Render only visible cards. Hide the previous item just for the synchronous
// render, never while awaiting compression or preparing another character.
export function fittingPreviews(renderer, scene, portrait) {
  let watcher,
    version = 0,
    pending = Promise.resolve();
  const files = new WeakMap();
  function show(img, blob) {
    if (!blob || !img.isConnected) return;
    const url = URL.createObjectURL(blob);
    img.onload = img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }
  function shot(hero, d, slot, id) {
    const draw = () => shotAtRest(hero, d, slot, id);
    return hero.studioPose ? hero.studioPose.portrait(draw) : draw();
  }
  function shotAtRest(hero, d, slot, id) {
    const hair = slot === "hair";
    const temp = [],
      hidden = [];
    if (hair) {
      const item = {};
      startCut(item, id);
      temp.push(
        feathered(scalp(hero.scene), item, item.hairDesign.bangs !== 0),
      );
    } else {
      const adornments = { ...d.adornments, [slot]: id };
      if (slot === "frame" && d.adornments.frame !== id)
        delete adornments.color;
      temp.push(...finery(hero, adornments));
    }
    hero.scene.traverse((o) => {
      if (
        o.visible &&
        o.isMesh &&
        (hair
          ? o === hero.salon || o.material.name === "Hair"
          : hero.finery?.includes(o))
      )
        hidden.push(o);
    });
    try {
      for (const o of hidden) o.visible = false;
      for (const o of temp) hero.scene.add(o);
      return headshot(renderer, scene, hero, slot);
    } finally {
      for (const o of hidden) o.visible = true;
      for (const o of temp) {
        o.removeFromParent();
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    }
  }
  return (hero, data) => {
    const stamp = ++version;
    watcher?.disconnect();
    if (!hero) return;
    const cache = files.get(hero) ?? new Map();
    files.set(hero, cache);
    watcher = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const img = e.target;
        watcher.unobserve(img);
        const { fitting: slot, item: id } = img.dataset;
        const key = JSON.stringify([hero.styleKey, hero.surfaceKey, slot, id]);
        pending = pending
          .then(async () => {
            if (stamp !== version || !img.isConnected || !img.offsetWidth)
              return;
            if (!cache.has(key)) {
              await new Promise((resolve) => setTimeout(resolve, 65));
              if (stamp !== version || !img.isConnected) return;
              const blob = await (slot === "profile"
                ? portrait({ data: roundPortrait(data), title: "Preview" })
                : shot(hero, data, slot, id));
              if (cache.size > 24) cache.clear();
              cache.set(key, blob);
            }
            if (stamp === version) show(img, cache.get(key));
          })
          .catch((e) => console.warn("Portrait preview unavailable", e));
      }
    });
    for (const img of document.querySelectorAll("aside img[data-fitting]"))
      watcher.observe(img);
  };
}
