// A directory handle is an origin-bound browser grant. Keep the handle in
// IndexedDB and rebuild the file list locally each time the dialog opens.
export async function scanMusic(root, cancelled = () => false) {
  const tracks = [];
  let skipped = 0;
  async function visit(dir, path) {
    for await (const item of dir.values()) {
      if (cancelled()) return;
      if (item.kind === "directory") {
        try {
          await visit(item, path + item.name + "/");
        } catch {
          skipped++;
        }
      } else if (
        /\.(mp3|m4a|wav|flac|ogg|oga|opus|aac|weba)$/i.test(item.name)
      ) {
        tracks.push({ name: item.name, path, handle: item });
      }
    }
  }
  await visit(root, "");
  const { compare } = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  });
  tracks.sort((a, b) => compare(a.path, b.path) || compare(a.name, b.name));
  return { tracks, skipped };
}

function folderStore(action, directory) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("forma-music", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("settings");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction(
          "settings",
          action === "get" ? "readonly" : "readwrite",
        );
        const store = tx.objectStore("settings");
        const result =
          action === "put"
            ? store.put(directory, "folder")
            : store[action]("folder");
        tx.oncomplete = () => resolve(result.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

export function musicLibrary(picker, play) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("musicLibrary"),
    connect = $("connectMusic"),
    forget = $("forgetMusic"),
    allow = $("allowMusic"),
    info = $("folderInfo"),
    search = $("songFilter"),
    list = $("songList"),
    more = $("moreSongs");
  let directory,
    tracks = [],
    generation = 0,
    limit = 60,
    skipped = 0,
    temporary = false;

  function draw() {
    const filter = search.value.trim().toLowerCase();
    const matches = tracks.filter((t) =>
      (t.path + t.name).toLowerCase().includes(filter),
    );
    info.textContent =
      (matches.length === 0
        ? tracks.length
          ? "No matches."
          : "No supported audio files found."
        : matches.length + (matches.length === 1 ? " track" : " tracks")) +
      (skipped ? " · Some folders were unavailable." : "") +
      (temporary ? " · Folder available for this session only." : "");
    list.replaceChildren();
    for (const track of matches.slice(0, limit)) {
      const row = document.createElement("button");
      const title = document.createElement("span");
      title.textContent = track.name;
      row.append(title);
      if (track.path) {
        const subtitle = document.createElement("small");
        subtitle.textContent = track.path.slice(0, -1);
        row.append(subtitle);
      }
      row.title = track.path + track.name;
      row.onclick = async () => {
        const token = generation;
        try {
          const file = await track.handle.getFile();
          if (token !== generation || !dialog.open) return;
          dialog.close();
          play(file);
        } catch {
          info.textContent =
            "Song unavailable. Check your drive and reopen the library.";
        }
      };
      list.append(row);
    }
    more.hidden = matches.length <= limit;
  }

  async function refresh() {
    const token = ++generation;
    tracks = [];
    list.replaceChildren();
    search.value = "";
    more.hidden = allow.hidden = search.hidden = true;
    forget.hidden = !directory;
    connect.textContent = directory ? "Change folder" : "Connect folder";
    $("folderName").textContent = directory?.name ?? "Local music";
    if (!directory) {
      info.textContent =
        "Connect your music folder once. FORMA remembers it in this browser and looks for songs in its subfolders.";
      return;
    }
    info.textContent = "Looking for songs…";
    try {
      const permission = await directory.queryPermission({ mode: "read" });
      if (token !== generation) return;
      if (permission !== "granted") {
        info.textContent = "Allow read access to reopen your music folder.";
        allow.hidden = false;
        return;
      }
      const result = await scanMusic(directory, () => token !== generation);
      if (token !== generation) return;
      tracks = result.tracks;
      skipped = result.skipped;
      limit = 60;
      search.hidden = !tracks.length;
      draw();
    } catch {
      if (token === generation)
        info.textContent =
          "Folder unavailable. Reconnect your drive or choose a file.";
    }
  }
  connect.onclick = async () => {
    try {
      const chosen = await window.showDirectoryPicker({
        id: "forma-disco",
        mode: "read",
        startIn: directory ?? "music",
      });
      directory = chosen;
      temporary = false;
      try {
        await folderStore("put", directory);
      } catch {
        temporary = true;
      }
      if (dialog.open) refresh();
    } catch (e) {
      if (e.name !== "AbortError")
        info.textContent =
          "Couldn’t open that folder. Try another folder or choose a file.";
    }
  };
  allow.onclick = async () => {
    try {
      await directory.requestPermission({ mode: "read" });
      if (dialog.open) refresh();
    } catch {
      info.textContent =
        "Access unavailable. Reconnect the folder or choose a file.";
    }
  };
  forget.onclick = async () => {
    try {
      await folderStore("delete");
    } catch {
      if (!temporary) {
        info.textContent =
          "Couldn’t forget this folder. Check browser storage.";
        return;
      }
    }
    directory = null;
    temporary = false;
    refresh();
  };
  $("chooseSingle").onclick = () => picker.click();
  $("closeMusic").onclick = () => dialog.close();
  more.onclick = () => {
    limit += 60;
    draw();
  };
  search.oninput = () => {
    limit = 60;
    list.scrollTop = 0;
    draw();
  };
  dialog.onclose = () => {
    generation++;
    tracks = [];
    list.replaceChildren();
    $("pickSong").blur();
  };
  $("pickSong").onclick = async () => {
    if (!window.showDirectoryPicker) return picker.click();
    const token = ++generation;
    dialog.showModal();
    connect.disabled = true;
    if (!temporary) directory = await folderStore("get").catch(() => directory);
    connect.disabled = false;
    if (token === generation && dialog.open) refresh();
  };
  return dialog;
}
