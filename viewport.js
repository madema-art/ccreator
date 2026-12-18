import { studyRatio } from "./study.js";
import { livingView } from "./living.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function viewport({
  camera,
  renderer,
  stage,
  scene,
  lights,
  current,
  identify,
  select,
}) {
  const canvas = renderer.domElement;
  const orbit = new OrbitControls(camera, canvas);
  orbit.zoomToCursor = true;
  orbit.mouseButtons.MIDDLE = T.MOUSE.PAN;
  orbit.minPolarAngle = 0.12;
  orbit.maxPolarAngle = Math.PI - 0.12;
  orbit.rotateSpeed = 0.72;
  orbit.minDistance = 0.22;
  orbit.maxDistance = 10;
  let dancing = false;
  let studyScale = 0;
  const baseRatio = renderer.getPixelRatio();
  const gl = renderer.getContext();
  const maxSide = Math.min(
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
  );
  const idle = document.querySelector("#idleLife");
  idle.checked = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  try {
    const pref = localStorage.getItem("formaIdleLife");
    if (pref !== null) idle.checked = pref === "on";
  } catch {}
  let last = 0,
    tick;
  const live = livingView({ scene, camera, renderer, stage, orbit, idle });
  const render = () => {
    last = performance.now();
    lights.view(camera);
    const hero = current();
    live.draw(hero, last, dancing, studyScale);
  };
  // Active playback already renders each frame. Only wake a still preview.
  function loop(now) {
    if (studyScale || (!idle.checked && !live.performing) || document.hidden)
      return;
    if (
      current() &&
      now - last >= 1000 / 30 - 1 &&
      (live.performing ||
        !document.querySelector(
          '#poses.playing, #playMotion[data-playing="true"], .onStage #playDance[aria-label="Pause"]',
        ))
    )
      render();
    tick = requestAnimationFrame(loop);
  }
  function schedule() {
    cancelAnimationFrame(tick);
    if (!studyScale && (idle.checked || live.performing) && !document.hidden)
      tick = requestAnimationFrame(loop);
  }
  idle.onchange = () => {
    try {
      localStorage.setItem("formaIdleLife", idle.checked ? "on" : "off");
    } catch {}
    schedule();
    render();
  };
  document.addEventListener("visibilitychange", schedule);
  schedule();
  orbit.addEventListener("change", render);
  function resize() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const ratio = studyRatio(w, h, baseRatio, studyScale, maxSide);
    renderer.setDrawingBufferSize(w, h, ratio);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    if (studyScale)
      document.getElementById("studyPixels").textContent =
        canvas.width + " × " + canvas.height + " px · Idle paused";
    camera.aspect = w / h;
    if (dancing && orbit.enabled)
      camera.fov = Math.max(25, Math.min(78, 26 / camera.aspect));
    camera.updateProjectionMatrix();
    render();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  function frame(target, direction, distance) {
    orbit.target.copy(target);
    camera.position
      .copy(target)
      .addScaledVector(direction.normalize(), distance);
    orbit.update();
    render();
  }
  function fit() {
    if (current()?.studioPose)
      return frame(...current().studioPose.frame(camera));
    if (
      !document.getElementById("motionPanel").hidden &&
      !document.getElementById("poleLibrary").hidden
    )
      return refresh.focus("pole");
    const h = current()?.height || 1.7;
    if (live.performing) {
      // Reserve space for the camera bar and the forward step.
      const usable = Math.max(0.61, 1 - 138 / stage.clientHeight);
      const distance =
        0.24 +
        (0.5 / Math.tan(T.MathUtils.degToRad(camera.fov / 2))) *
          Math.max(1 / usable, 0.79 / camera.aspect);
      return frame(
        new T.Vector3(0, h * 0.454, 0),
        new T.Vector3(0, 0, 1),
        h * distance,
      );
    }
    frame(
      new T.Vector3(0, h * 0.5, 0),
      new T.Vector3(0, 0, 1),
      h * 2.95 * Math.max(1, 0.73 / camera.aspect),
    );
  }
  document.querySelector("#home").onclick = fit;
  for (const [id, sign] of [
    ["turnLeft", -1],
    ["turnRight", 1],
  ])
    document.getElementById(id).onclick = () => {
      const offset = camera.position
        .clone()
        .sub(orbit.target)
        .applyAxisAngle(new T.Vector3(0, 1, 0), (sign * Math.PI) / 6);
      frame(orbit.target, offset, orbit.getDistance());
    };
  for (const [id, factor] of [
    ["plus", 0.8],
    ["minus", 1.25],
  ]) {
    document.getElementById(id).onclick = () =>
      frame(
        orbit.target,
        camera.position.clone().sub(orbit.target),
        orbit.getDistance() * factor,
      );
  }
  const ray = new T.Raycaster();
  function hitAt(e) {
    if (!current()) return;
    let rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.x)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.y)) / rect.height,
      },
      camera,
    );
    return ray.intersectObject(current().scene)[0];
  }
  const tip = document.createElement("div");
  tip.id = "targetHint";
  tip.hidden = true;
  stage.append(tip);
  let start, hover;
  let cleanClicks = 0;
  function hide() {
    clearTimeout(hover);
    tip.hidden = true;
  }
  canvas.addEventListener("pointerleave", hide);
  orbit.addEventListener("change", hide);
  canvas.addEventListener("pointermove", (e) => {
    hide();
    if (
      dancing ||
      e.buttons ||
      e.pointerType !== "mouse" ||
      document.body.classList.contains("guided")
    )
      return;
    hover = setTimeout(() => {
      const hit = hitAt(e),
        key = hit && identify(hit);
      if (!key) return;
      tip.style.left = e.offsetX + "px";
      tip.style.top = e.offsetY + "px";
      tip.textContent = key === "Glutes" ? "Backside" : key;
      tip.hidden = false;
    }, 180);
  });
  canvas.addEventListener("pointerdown", (e) => {
    hide();
    start =
      e.isPrimary && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey
        ? { x: e.clientX, y: e.clientY }
        : null;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4)
      start = null;
  });
  canvas.addEventListener("pointercancel", () => {
    start = null;
    cleanClicks = 0;
  });
  // A drag that ends near its origin can still count toward a native double-click.
  canvas.addEventListener("pointerup", (e) => {
    cleanClicks =
      start &&
      e.button === 0 &&
      Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 4
        ? cleanClicks + 1
        : 0;
    start = null;
  });
  canvas.addEventListener("dblclick", (e) => {
    if (cleanClicks < 2) return;
    cleanClicks = 0;
    if (dancing) return refresh.frameDance();
    const hit = hitAt(e);
    if (!hit) return fit();
    const key = identify(hit);
    if (key) select(key);
    if (current().studioPose) return;
    const dir = camera.position.clone().sub(orbit.target);
    const h = current().height;
    const head = hit.point.y > h + current().scene.position.y - 0.27;
    const target = hit.point.clone();
    // Keep the orbit axis inside the selected region.
    target.addScaledVector(dir.normalize(), head ? -0.065 : -0.11);
    frame(target, dir, head ? 0.47 : 1.6);
  });
  let pending;
  function refresh(oldHeight) {
    const h = current().height;
    if (oldHeight && current().studioPose) return render();
    if (!oldHeight && pending) return refresh.focus(pending);
    if (!oldHeight) {
      frame(
        new T.Vector3(0, h + current().scene.position.y - 0.149, 0),
        new T.Vector3(0.12, 0, 1),
        1.04 * Math.max(1, 0.72 / camera.aspect),
      );
    } else {
      // Keep close-ups anchored to the same part when stature changes.
      const delta =
        (h - oldHeight) *
        T.MathUtils.clamp(orbit.target.y / (oldHeight - 0.15), 0, 1);
      camera.position.y += delta;
      orbit.target.y += delta;
      orbit.update();
      render();
    }
  }

  refresh.focus = (mode) => {
    if (!current()) {
      pending = mode;
      return;
    }
    const h = current().height;
    if (mode === "body") return fit();
    if (mode === "pole") {
      const flag =
        document.getElementById("clipName").textContent === "Side flag";
      const hSpan = Math.max(1.4, (flag ? 1.52 : 1.7) / camera.aspect);
      return frame(
        new T.Vector3((flag ? 0.37 : 0.04) * h, 0.57 * h, 0),
        new T.Vector3(0.31, 0.055, 1),
        h * hSpan * 2.27,
      );
    }
    if (mode === "dance")
      return frame(
        new T.Vector3(0, h * 0.42, 0),
        new T.Vector3(0.84, 0.12, -1),
        h * 2.94 * Math.max(1, 0.76 / camera.aspect),
      );
    const focus = (...args) =>
      frame(...(current().studioPose?.focus(mode, ...args) ?? args));
    if (mode === "mound")
      return focus(
        current().moundTarget?.() ??
          new T.Vector3(0, h * 0.44 + current().scene.position.y, 0.085 * h),
        new T.Vector3(0.13, -2.8, 0.84),
        h * 0.58 * Math.max(1, 1.12 / camera.aspect),
      );
    if (mode === "underside")
      return focus(
        new T.Vector3(0, h * 0.442 + current().scene.position.y, h * 0.026),
        new T.Vector3(0.15, -2.8, 1),
        h * 0.93 * Math.max(1, 0.96 / camera.aspect),
      );
    if (mode === "pelvis")
      return focus(
        new T.Vector3(0, h * 0.46 + current().scene.position.y, 0.04 * h),
        new T.Vector3(0, -0.75, 1),
        h * 1.18 * Math.max(1, 1.11 / camera.aspect),
      );
    if (mode === "chest")
      return focus(
        new T.Vector3(0, h * 0.716 + current().scene.position.y, h * 0.068),
        new T.Vector3(0, 0, 1),
        h * 1.03 * Math.max(1, 0.82 / camera.aspect),
      );
    if (mode === "head")
      return focus(
        new T.Vector3(0, h + current().scene.position.y - 0.149, 0),
        new T.Vector3(0.12, 0, 1),
        1.04 * Math.max(1, 0.72 / camera.aspect),
      );
    focus(
      new T.Vector3(0, h * (mode === "front" ? 0.64 : 0.51), 0),
      new T.Vector3(0.95, 0, mode === "front" ? 1 : -1),
      h * 1.52,
    );
  };
  // Translate the orbit pivot without changing the viewer's chosen angle or zoom.
  refresh.followDance = (x, y) => {
    const shift = new T.Vector3(x, y, 0)
      .multiplyScalar(current().height)
      .sub(orbit.target);
    if (shift.lengthSq() < 1e-10) return;
    camera.position.add(shift);
    orbit.target.add(shift);
    camera.lookAt(orbit.target);
  };
  refresh.frameDance = () => {
    const h = current().height;
    frame(orbit.target.clone(), new T.Vector3(0.12, 0.095, 1), h * 3.39);
  };
  refresh.dance = (directed = false) => {
    hide();
    const restore = refresh.bookmark();
    const settings = {};
    for (const key of [
      "enabled",
      "enablePan",
      "minPolarAngle",
      "maxPolarAngle",
      "maxDistance",
      "minDistance",
      "zoomToCursor",
    ])
      settings[key] = orbit[key];
    const fov = camera.fov;
    dancing = true;
    Object.assign(orbit, {
      enabled: !directed,
      enablePan: false,
      minPolarAngle: 0.64,
      maxPolarAngle: 1.64,
      maxDistance: 4.8 * current().height,
      minDistance: 1.28 * current().height,
      zoomToCursor: false,
    });
    resize();
    orbit.target.set(0, 0.49 * current().height, 0);
    refresh.frameDance();
    return () => {
      dancing = false;
      Object.assign(orbit, settings);
      camera.fov = fov;
      resize();
      restore();
    };
  };
  refresh.study = (scale) => {
    studyScale = scale;
    schedule();
    resize();
  };
  refresh.live = live;
  refresh.schedule = schedule;
  let spin;
  refresh.turn = () => {
    cancelAnimationFrame(spin);
    let previous = performance.now();
    function rotate(now) {
      if (!live.lab.turn || dancing || studyScale) return;
      const offset = camera.position.clone().sub(orbit.target);
      offset.applyAxisAngle(
        new T.Vector3(0, 1, 0),
        Math.min(0.1, (now - previous) * 0.00035),
      );
      previous = now;
      camera.position.copy(orbit.target).add(offset);
      orbit.update();
      spin = requestAnimationFrame(rotate);
    }
    if (live.lab.turn) spin = requestAnimationFrame(rotate);
  };
  refresh.faceDetail = () => {
    refresh.focus("head");
    frame(
      orbit.target.clone(),
      camera.position.clone().sub(orbit.target),
      0.56,
    );
  };
  refresh.render = render;
  refresh.bookmark = () => {
    const eye = camera.position.clone(),
      target = orbit.target.clone();
    return () => frame(target, eye.clone().sub(target), eye.distanceTo(target));
  };
  return refresh;
}
