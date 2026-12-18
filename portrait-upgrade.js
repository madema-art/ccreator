import { upperSmile } from "./portrait.js";
import { roundPortrait } from "./round-profile.js";

// Identify only the requested legacy portrait locally. No file, name,
// photograph or body settings are embedded in the release or sent out.
const signature =
  "79a0597ab4b664c0f7cf023b2c83661e009e8ac40e67f6947bd51c983d73686e";
async function matches(file) {
  if (
    !file?.data?.modifiers ||
    typeof file.title !== "string" ||
    file.data.portrait?.brows
  )
    return false;
  const m = file.data.modifiers;
  const value = JSON.stringify([
    file.title.trim().toLowerCase(),
    file.data.skin,
    m["head/head-round"],
    m["nose/nose-width3"],
  ]);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return (
    Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("") === signature
  );
}
export function backupEntry(file) {
  const title = file.title.slice(0, 23) + " · Original";
  return {
    format: "forma",
    version: 2,
    title,
    id: crypto.randomUUID(),
    saved: Date.now() - 1,
    data: structuredClone(file.data),
  };
}
// Keep divergent gallery and draft copies independent. A quota failure
// must leave the previous gallery or a complete recoverable backup.
function canonical(data) {
  return JSON.stringify(data, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
export async function upgradePortrait(storage, validate) {
  const marker = "forma-round-profile-v1";
  if (storage.getItem(marker)) return false;
  const raw = storage.getItem("formaLibrary"),
    current = storage.getItem("forma");
  const items = JSON.parse(raw || "[]"),
    draft = JSON.parse(current);
  if (!Array.isArray(items)) return false;
  const active = await matches(draft);
  const found = [];
  for (const f of items) if (await matches(f)) found.push(f);
  const entry =
    found.find((f) => f.id === draft?.galleryId) ??
    found.sort((a, b) => b.saved - a.saved)[0];
  if (!entry && !active) return false;
  if (!active && draft?.galleryId && draft.galleryId === entry?.id)
    return false;
  if (active && entry && draft.galleryId && draft.galleryId !== entry.id)
    return false;
  const id = entry?.id ?? draft?.galleryId ?? crypto.randomUUID();
  if (!entry && items.some((i) => i.id === id)) return false;
  const src = active ? draft : entry;
  validate(src);
  const backups = [backupEntry(src)];
  if (active && entry && canonical(entry.data) !== canonical(draft.data)) {
    validate(entry);
    backups.push({
      ...backupEntry(entry),
      title: entry.title.slice(0, 18) + " · Saved original",
    });
  }
  const updated = {
    format: "forma",
    version: 2,
    title: src.title,
    data: roundPortrait(src.data),
  };
  validate(updated);
  if (
    raw !== storage.getItem("formaLibrary") ||
    current !== storage.getItem("forma")
  )
    return false;
  const list = [...backups, ...items];
  storage.setItem("formaLibrary", JSON.stringify(list));
  try {
    storage.setItem(
      "formaLibrary",
      JSON.stringify([
        { ...updated, id, saved: Date.now() },
        ...list.filter((f) => f.id !== id),
      ]),
    );
    if (active)
      storage.setItem("forma", JSON.stringify({ ...updated, galleryId: id }));
    storage.setItem(marker, "1");
  } catch (e) {
    if (active) storage.setItem("forma", current);
    if (raw === null) storage.removeItem("formaLibrary");
    else storage.setItem("formaLibrary", raw);
    throw e;
  }
  return true;
}

// Only apply to the exact requested save. A newer draft, even one with
// the same title, should keep its edits. Retain the pre-edit Gallery copy.
export async function upgradeSmile(storage, validate) {
  const marker = "forma-upper-smile-v1";
  if (storage.getItem(marker)) return false;
  const raw = storage.getItem("formaLibrary"),
    current = storage.getItem("forma");
  const items = JSON.parse(raw || "[]"),
    draft = JSON.parse(current);
  if (!Array.isArray(items)) return false;
  async function exact(file) {
    if (file?.data?.portrait?.upperTeeth != null || !file?.data?.portrait)
      return false;
    const bytes = new TextEncoder().encode(canonical([file.title, file.data]));
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return (
      Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("") ===
      "cff7ef867352d3c439df952025bd74cc5d4fae4336e9a6397f74280d871cdac7"
    );
  }
  const active = await exact(draft);
  let saved;
  for (const f of items)
    if (await exact(f)) {
      saved = f;
      break;
    }
  if (!saved && !active) return false;
  const src = active ? draft : saved;
  validate(src);
  const original = backupEntry(src);
  original.title = src.title.slice(0, 18) + " · Before smile";
  function update(f) {
    const copy = structuredClone(f);
    Object.assign(copy.data.portrait, upperSmile);
    validate(copy);
    return copy;
  }
  if (
    raw !== storage.getItem("formaLibrary") ||
    current !== storage.getItem("forma")
  )
    return false;
  const list = [
    original,
    ...items.map((f) =>
      f === saved ? { ...update(f), saved: Date.now() } : f,
    ),
  ];
  storage.setItem("formaLibrary", JSON.stringify(list));
  try {
    if (active) storage.setItem("forma", JSON.stringify(update(draft)));
    storage.setItem(
      marker,
      JSON.stringify({
        backup: original.id,
        title: src.title,
        id: active ? draft.galleryId : saved.id,
      }),
    );
  } catch (error) {
    if (active) storage.setItem("forma", current);
    if (raw == null) storage.removeItem("formaLibrary");
    else storage.setItem("formaLibrary", raw);
    throw error;
  }
  return true;
}
