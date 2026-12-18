// A single opt-in Gallery link per browser. Do not export drafts, thumbnails,
// unrelated gallery entries or credentials. The native host checks ownership.
const key = "forma-private-link-v1";
async function request(payload) {
  const res = await fetch("/_forma/backup", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forma-Backup": "1" },
    body: JSON.stringify(payload),
  });
  if (res.status === 403 || res.status === 404 || res.status === 405)
    throw Error(
      "Install the latest FORMA Windows launcher to use GitHub backup.",
    );
  const state = await res.json();
  if (!res.ok) throw Error(state.error || "Unable to back up to GitHub.");
  return state;
}
function linked() {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
export function privateBackup(button, message, previous) {
  let queue = Promise.resolve();
  function refresh() {
    const link = linked();
    button.textContent = link ? "Disconnect backup" : "GitHub backup";
    button.title = link
      ? "Backing up " + link.title + " to " + link.login + "/forma-saves"
      : "Back up this character to a private GitHub repository";
  }
  function enqueue(task) {
    queue = queue.then(task).catch((e) => message(e.message));
  }
  async function send(link, file, first = false) {
    const next = await request({
      action: "save",
      login: link.login,
      sha: link.sha,
      file,
    });
    if (!first && linked()?.id !== link.id) return;
    localStorage.setItem(
      key,
      JSON.stringify({ ...link, title: file.title, sha: next.sha }),
    );
    refresh();
    message("Backed up " + file.title + " to " + link.login + "/forma-saves");
  }
  return {
    refresh,
    toggle(file, id) {
      const old = linked();
      if (old) {
        if (
          confirm(
            "Stop backing up " +
              old.title +
              "? Files already on GitHub will stay there.",
          )
        ) {
          localStorage.removeItem(key);
          refresh();
        }
        return;
      }
      button.disabled = true;
      enqueue(async () => {
        try {
          const { login } = await request({ action: "account" });
          const repo = login + "/forma-saves";
          const before = previous(file);
          if (
            !confirm(
              "Back up " +
                file.title +
                " to " +
                repo +
                "? FORMA will create this private repository if needed. " +
                (before
                  ? "Include the pre-smile copy in the initial history. "
                  : "") +
                "Each time you press Save for this character, FORMA will update latest.forma.json.",
            )
          )
            return;
          const link = { ...(await request({ action: "connect", login })), id };
          if (
            link.sha &&
            !confirm(
              "Replace the existing latest.forma.json in " +
                repo +
                "? Previous versions remain in Git history.",
            )
          )
            return;
          message("Backing up to " + repo + "…");
          if (before && !link.sha)
            link.sha = (
              await request({ action: "save", login, sha: "", file: before })
            ).sha;
          await send(link, file, true);
        } finally {
          button.disabled = false;
        }
      });
    },
    save(file, id) {
      if (linked()?.id !== id) return;
      enqueue(async () => {
        const link = linked();
        if (link?.id === id) await send(link, file);
      });
    },
  };
}
