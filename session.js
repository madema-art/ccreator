// Character files stay in the local profile. Never replace a newer working
// draft with its gallery thumbnail's older snapshot during an update.
export function restoreSession(base, steps, unpack, storage) {
  const load = (key) => {
    try {
      return JSON.parse((storage ?? window.localStorage).getItem(key));
    } catch {
      return null;
    }
  };
  const decode = (raw) => {
    try {
      return { ...unpack(raw, base), galleryId: raw.galleryId || raw.id };
    } catch {
      return null;
    }
  };
  const guide = load("formaGuide");
  const previous = decode(guide?.previous);
  const file = decode(load("forma"));
  const latest = (name = "") => {
    const list = load("formaLibrary");
    const matches = (x) =>
      x &&
      (!name || x.title.trim().toLowerCase() === name.trim().toLowerCase());
    if (Array.isArray(list))
      for (const item of list.sort(
        (a, b) => (b?.saved || 0) - (a?.saved || 0),
      )) {
        const entry = decode(item);
        if (matches(entry)) return entry;
      }
    return matches(previous) ? previous : null;
  };
  if (file)
    return {
      file,
      step:
        Number.isInteger(guide?.step) && steps[guide.step] ? guide.step : -1,
      previous,
      latest,
    };
  return { file: latest(), step: -1, previous: null, recovered: true, latest };
}
