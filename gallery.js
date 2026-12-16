// Entries stay in the existing library. Portraits are replaceable and stored
// separately so an image cannot consume the quota needed for character data.
export function collectionStore(storage) {
  function list() {
    const items = JSON.parse(
      (storage ?? localStorage).getItem("formaLibrary") || "[]",
    );
    if (!Array.isArray(items)) throw Error("Invalid gallery");
    if (items.some((item) => !item.id)) {
      for (const item of items) item.id ||= crypto.randomUUID();
      write(items);
    }
    return items;
  }
  function write(items) {
    (storage ?? localStorage).setItem("formaLibrary", JSON.stringify(items));
  }
  return {
    list,
    save(file, id) {
      const items = list();
      const current = items.find((item) => item.id === id);
      if (
        current &&
        current.title === file.title &&
        JSON.stringify(current.data) === JSON.stringify(file.data)
      )
        return current;
      const entry = {
        ...file,
        id: id || crypto.randomUUID(),
        saved: Date.now(),
      };
      write([entry, ...items.filter((item) => item.id !== entry.id)]);
      return entry;
    },
    remove(id) {
      write(list().filter((item) => item.id !== id));
    },
  };
}

const cacheKey = (entry) =>
  "/forma-portraits/hair-2/" + encodeURIComponent(entry.id) + "-" + entry.saved;
async function cached(entry, blob) {
  try {
    const db = await caches.open("forma-portraits-v1");
    const key = cacheKey(entry);
    if (blob) await db.put(key, new Response(blob));
    else return await (await db.match(key))?.blob();
  } catch {}
}
export function portraitQueue(render) {
  let pending = Promise.resolve();
  const captures = new Map();
  async function preview(entry, img) {
    await captures.get(cacheKey(entry));
    let blob = await cached(entry);
    if (!blob) {
      pending = pending
        .then(async () => {
          if (!img.isConnected || !img.closest("dialog[open]")) return;
          blob = await render(entry);
          if (blob) await cached(entry, blob);
        })
        .catch(() => {
          /* Initials remain available if the renderer is busy. */
        });
      await pending;
    }
    if (!blob || !img.isConnected) return;
    const url = URL.createObjectURL(blob);
    img.onload = img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }
  // Capture the actual editor model before a switch. If it is still
  // rebuilding, leave the job to the lazy portrait queue.
  preview.capture = (entry) => {
    const key = cacheKey(entry);
    const task = render(entry, true)
      .then((blob) => blob && cached(entry, blob))
      .catch(() => {})
      .finally(() => captures.delete(key));
    captures.set(key, task);
  };
  return preview;
}
export function discardPortrait(entry) {
  if (entry && "caches" in window)
    caches
      .open("forma-portraits-v1")
      .then((db) => db.delete(cacheKey(entry)))
      .catch(() => {});
}
