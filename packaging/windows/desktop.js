// Keep the local server alive while a studio tab is open.
const heartbeat = () => fetch("/_forma", { cache: "no-store" }).catch(() => {});
setInterval(heartbeat, 25000);
const build = document.currentScript.dataset.build;
const box = document.createElement("div");
box.setAttribute("role", "status");
box.style.cssText = "position:fixed;bottom:18px;left:18px;border:1px solid #695d4e;border-radius:11px;background:#1e1e23;color:#fff6e5;max-width:min(365px,85vw);font:500 13px/1.55 system-ui;box-shadow:0 4px 28px #0005;z-index:9999;padding:13px 16px";
function show(text) {
  box.textContent = text;
  document.body.append(box);
}

// Avoid interrupting a draft, file import or camera adjustment.
let busy = false;
const editing = () => { busy = true; };
const events = ["pointerdown", "keydown", "input", "drop", "wheel", "paste"];
for (const type of events) addEventListener(type, editing, true);
async function check() {
  const wait = setTimeout(() => show("Checking for studio updates…"), 1200);
  const slow = setTimeout(() => show("Updating FORMA in the background…"), 9000);
  let result;
  try {
    const res = await fetch("/_forma/check", {
      headers: { "X-Forma-Launch": "1" },
      cache: "no-store",
    });
    if (res.ok) result = await res.json();
  } catch {
    // Offline use always starts with the last verified studio.
  } finally {
    clearTimeout(wait);
    clearTimeout(slow);
    for (const type of events) removeEventListener(type, editing, true);
  }
  if (result?.status === "ready" || (result?.build && result.build !== build)) {
    if (!busy) {
      location.reload();
      return;
    }
    show("Update ready. Save your work and refresh when you’re ready.");
  } else if (result?.status === "failed") {
    show("Update incomplete. Your current version is safe. Refresh to retry.");
  } else if (result?.status !== "current") {
    show("Couldn’t check for updates. Using your installed version.");
  } else {
    box.remove();
    return;
  }
  setTimeout(() => box.remove(), 8000);
}
check();
