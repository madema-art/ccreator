import { choices, settings, sliders } from "./living.js";
import { rooms } from "./optics.js";
import { cyclesKit } from "./render-kit.js";

export function livingPanel({
  poses,
  motion,
  data,
  refresh,
  current,
  lighting,
  study,
  toggleStudy,
  update,
  bake,
}) {
  const { s, lab, save } = refresh.live;
  const $ = (q) => document.querySelector(q);
  const toggle = $("#livingToggle"),
    panel = $("#livingPanel"),
    idle = $("#idleLife");
  const create = (root, tag, content, klass) => {
    const e = document.createElement(tag);
    if (klass) e.className = klass;
    if (content) e.textContent = content;
    root.append(e);
    return e;
  };
  function button(root, label, fn, selected) {
    const b = create(root, "button", label);
    b.onclick = fn;
    if (selected != null) b.setAttribute("aria-pressed", selected);
    return b;
  }
  let page = "Presence",
    restore;
  function begin() {
    if (!current() || $("#motion").disabled || restore) return;
    motion.close();
    restore = refresh.bookmark();
    poses.suspend();
    refresh.live.begin(current(), data);
    show();
    refresh.focus("body");
    refresh.schedule();
  }
  function stop() {
    if (!restore) return;
    const camera = restore;
    restore = null;
    refresh.live.end();
    poses.resume();
    camera();
    refresh.schedule();
    if (!panel.hidden) show();
  }
  refresh.stopShow = stop;
  for (const id of [
    "save",
    "export",
    "poses",
    "motion",
    "playPose",
    "disco",
    "library",
    "new",
  ])
    $("#" + id)?.addEventListener("click", stop, true);
  $("#modelView").addEventListener("dblclick", stop, true);

  const heading = create(panel, "div", null, "liveHeading");
  create(heading, "h1", "Living");
  const fps = create(heading, "span", "Ready");
  fps.id = "liveFPS";
  const close = button(heading, "×", () => {
    hide();
    toggle.focus();
  });
  close.setAttribute("aria-label", "Close Living studio");
  const quality = create(panel, "div", null, "liveRow modes");
  const nav = create(panel, "div", null, "liveNav");
  const body = create(panel, "div", null, "liveBody");
  const footer = create(panel, "div", null, "liveFoot");
  create(footer, "span", "Local preview · all characters");
  button(footer, "Reset studio", () => {
    stop();
    Object.assign(s, settings());
    clearLab();
    redraw();
    show();
  });
  const redraw = () => {
    save();
    refresh.render();
  };
  const note = (text, r = body) => create(r, "p", text);
  const group = (text, r = body) => create(r, "h3", text);
  const row = (r = body, extra = "") =>
    create(r, "div", null, "liveRow " + extra);
  function details(title) {
    const d = create(body, "details");
    create(d, "summary", title);
    return d;
  }
  function select(k, title, r = body) {
    const label = create(r, "label", title, "liveSelect"),
      list = create(label, "select");
    list.id = "live-" + k;
    for (const name of choices[k])
      list.add(new Option(name, name, false, s[k] === name));
    list.onchange = () => {
      s[k] = list.value;
      if (restore && (k === "routine" || k === "personality")) {
        refresh.live.end();
        refresh.live.begin(current(), data);
      }
      if (k === "routine") updateFitNote();
      if (k === "delivery") refresh.live.replay();
      redraw();
    };
  }
  function options(k, title, classes = "") {
    if (title) group(title);
    const r = row(body, classes);
    for (const name of choices[k]) {
      const b = button(
        r,
        name,
        () => {
          s[k] = name;
          if (k === "expression") refresh.live.replay();
          for (const n of r.children) n.setAttribute("aria-pressed", n === b);
          redraw();
        },
        s[k] === name,
      );
      if (k === "room") {
        const [a, c, d] = rooms[name];
        b.style.setProperty(
          "--preview",
          "radial-gradient(ellipse at 27% 14%," +
            d +
            "," +
            a +
            " 31%," +
            c +
            ")",
        );
      }
    }
  }
  function slider(r, k, store = s, definition = sliders[k]) {
    const [title, value, min = 0, max = 100] = definition;
    const label = create(r, "label", title, "liveDial"),
      number = create(label, "output");
    const input = create(label, "input");
    input.type = "range";
    input.id = "live-" + k;
    input.min = min;
    input.max = max;
    input.value = store[k];
    input.setAttribute("aria-label", title);
    const sync = () => {
      number.value = input.value;
      input.style.setProperty(
        "--amount",
        (100 * (input.value - min)) / (max - min) + "%",
      );
    };
    input.oninput = () => {
      store[k] = +input.value;
      sync();
      redraw();
    };
    input.ondblclick = () => {
      input.value = value;
      input.oninput();
    };
    sync();
  }
  const dials = (keys, r = body) =>
    keys.split(" ").forEach((k) => slider(r, k));
  function check(text, checked, fn) {
    const label = create(body, "label", text, "liveCheck");
    const item = create(label, "input");
    item.type = "checkbox";
    item.checked = checked;
    item.onchange = () => {
      fn(item.checked);
      redraw();
    };
    return item;
  }
  function chooseMode(name) {
    if (study.active) toggleStudy(false);
    s.quality = name;
    if (name === "Edit") {
      stop();
      clearLab();
    }
    redraw();
    show();
  }
  function updateFitNote() {
    const hint = $("#liveFitNote");
    if (hint)
      hint.hidden = !!current()?.liveDressed || s.routine !== "Fabric caress";
  }
  function show() {
    const top = body.scrollTop;
    nav.replaceChildren();
    quality.replaceChildren();
    body.replaceChildren();
    for (const name of choices.quality)
      button(
        quality,
        name,
        () => chooseMode(name),
        !study.active && s.quality === name,
      );
    for (const name of ["Presence", "Surface", "Camera", "Lab"])
      button(
        nav,
        name,
        () => {
          if (name === "Lab") stop();
          page = name;
          show();
          body.scrollTop = 0;
        },
        page === name,
      );
    if (study.active || s.quality === "Edit") {
      group(study.active ? "Pencil Study" : "Edit mode");
      note(
        study.active
          ? "Finish the study to return to the live preview."
          : "Original viewport with your usual animation settings. Choose Live to try expressions and material effects.",
      );
      button(row(), "Switch to Live", () => chooseMode("Live"));
      return;
    }
    if (page === "Presence" || restore) {
      const control = row(body, "liveTransport");
      const play = button(
        control,
        restore ? "Stop live" : "Go Live",
        restore ? stop : begin,
        !!restore,
      );
      play.id = "livePerform";
      const status = create(
        control,
        "span",
        restore ? "Starting…" : "Full body preview",
      );
      status.id = "liveCue";
    }
    if (page === "Presence") {
      select("personality", "Personality");
      select("routine", "Routine");
      note(
        "Choose a complete outfit such as Tank & shorts for this gesture. Otherwise hands rest on hips.",
      ).id = "liveFitNote";
      updateFitNote();
      dials("pace hips gesture", details("Movement controls"));
      group("Everyday idle");
      check("Idle animation", idle.checked, (on) => {
        idle.checked = on;
        idle.dispatchEvent(new Event("change"));
      });

      dials("vitality attention");
      options("expression", "Expression", "pair");
      note(
        "Rest lets the personality choose. Select a look to replay it, or hold the peak. Turn on Idle animation or Go Live for movement.",
      );
      select("delivery", "Expression playback");
      dials("intensity expressionSpeed");
      group("Speech & mouth shapes");
      select("speech", "Mouth");
      note(
        "Conversation silently strings sounds together. Choose a vowel or consonant to hold its shape.",
      );
      dials("articulation speechSpeed");

      dials(
        "asymmetry browInnerUp eyeSquintLeft eyeSquintRight mouthSmile mouthPress jawOpen mouthPucker mouthStretch mouthUpperUp eyeWideLeft eyeWideRight browOuterUpLeft browOuterUpRight",
        details("Fine expression controls"),
      );
      dials("wet depth pupil", details("Eyes & pupils"));
    }
    if (page === "Surface") {
      const msg = note(
        "Skin and textile previews use full outfits such as Tank & shorts. Your saved wardrobe stays unchanged.",
      );
      msg.hidden = !!current()?.liveDressed;
      group("Skin response");
      dials("micro wrap oil lines");
      dials("fuzz veins spots stretch flush", details("Fine skin detail"));
      group("Hair");
      dials("sway shine roots");
      group("Wardrobe");
      select("fabric", "Textile");
      dials("ease flutter");
      note(
        "Ease adds room to separate clothing meshes. Choose a textile to see weave and movement.",
      );
      group("Soft tissue");
      note("Use Poses or Motion to see the response to gravity and contact.");
      dials("density firmness damping gravity");
    }
    if (page === "Camera") {
      const enabled = s.quality !== "Live";
      if (!enabled) {
        note(
          "Studio adds reflected light and lens controls. Cinematic also adds depth of field and motion trails.",
        );
        button(row(), "Switch to Studio", () => chooseMode("Studio"));
      } else {
        options("room", "Light environment", "roomTiles");
        check("Show room colors", s.backdrop, (value) => {
          s.backdrop = value;
        });
        dials("bounce lens exposure");
        select("grade", "Color grade");
        if (s.quality === "Cinematic") {
          group("Focus & movement");
          note(
            "Focus follows the orbit center. Double-click a feature to bring it into focus.",
          );
          dials("aperture focus shutter");
        } else
          button(row(), "Enable cinematic focus", () =>
            chooseMode("Cinematic"),
          );
      }
      group("Offline render");
      note(
        "Download a clothed character and a local Blender Cycles render script. Uses the saved rig stance and portrait framing. Requires Blender 4.3 or later.",
      );
      const status = note("");
      const b = button(row(), "Download Cycles kit", async () => {
        const hero = current();
        if (
          !hero?.liveDressed ||
          study.active ||
          $("#export").disabled ||
          lab.weight != null
        ) {
          status.textContent =
            "Use your original build with a complete outfit and wait for the preview to finish.";
          return;
        }
        stop();
        b.disabled = true;
        status.textContent = "Preparing local files…";
        try {
          await cyclesKit(await bake(hero), s);
          status.textContent =
            "Kit ready. Extract the ZIP and read the instructions inside.";
        } catch (err) {
          console.error(err);
          status.textContent =
            "Could not create the kit. Try again when the model is ready.";
        } finally {
          b.disabled = false;
        }
      });
    }
    if (page === "Lab") {
      group("Realism Lab");
      if (!$("#motionPanel").hidden) {
        const play = $("#playMotion");
        const playback = button(row(), playLabel(), () => play.click());
        playback.id = "livePlayback";
      }
      check("Compare with Edit", lab.compare, (v) => {
        lab.compare = v;
        show();
      });
      if (lab.compare) {
        slider(body, "split", lab, ["Wipe position", 50, 1, 99]);
        note(
          "Left shows the original. Both views share the same camera and pose.",
        );
      }
      check("Standard studio lights", lab.reference, (on) => {
        lab.reference = on;
        lighting.reference(on);
      });
      const r = row();
      button(r, "Full body", () => refresh.focus("body"));
      button(r, "Portrait", () => refresh.focus("head"));
      button(r, "Skin detail", refresh.faceDetail);
      check("Turntable", lab.turn, (on) => {
        lab.turn = on;
        refresh.turn();
      });
      check("Contact heat map", lab.heat, (v) => (lab.heat = v));
      note(
        "In a pose or motion, teal to orange marks increasing displacement from contact corrections.",
      );
      group("Playback speed");
      const speeds = row();
      for (const rate of [0.25, 0.5, 1])
        button(
          speeds,
          rate + "×",
          () => {
            lab.rate = rate;
            show();
          },
          lab.rate === rate,
        );
      group("Gravity test");
      const poses = row();
      for (const [id, label] of [
        ["rest", "Stand"],
        ["back", "Recline"],
        ["four", "Kneel"],
      ])
        button(poses, label, () => {
          if (!$("#motionPanel").hidden) $("#motion").click();
          document.querySelector('[data-pose="' + id + '"]').click();
        });
      dials("gravity firmness");
      group("Test build");
      const sizes = row();
      for (const [val, label] of [
        [null, "Original"],
        [0.25, "Lean"],
        [0.92, "Full"],
        [1.65, "Heavy"],
      ])
        button(
          sizes,
          label,
          () => {
            lab.weight = val;
            update();
            show();
          },
          lab.weight === val,
        );
      note(
        "Test builds are temporary. Closing Living restores the original build. Save and GLB keep your actual character.",
      );
      group("Drawing");
      button(row(), "Open Pencil Study", () => {
        hide();
        toggleStudy(true);
      });
    }
    body.scrollTop = top;
  }
  function clearLab() {
    const restore = lab.weight != null;
    if (lab.reference) lighting.reference(false);
    Object.assign(lab, {
      heat: false,
      compare: false,
      reference: false,
      rate: 1,
      weight: null,
      turn: false,
      split: 50,
    });
    refresh.turn();
    if (restore) update();
  }
  function hide() {
    if (panel.hidden) return;
    panel.hidden = true;
    stop();
    toggle.setAttribute("aria-expanded", "false");
    clearLab();
    refresh.render();
  }
  toggle.onclick = () => {
    if (!panel.hidden) return hide();
    lighting.close();
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    show();
  };
  function playLabel() {
    return $("#playMotion").dataset.playing === "true"
      ? "Pause motion"
      : "Play motion";
  }
  new MutationObserver(() => {
    const playback = $("#livePlayback");
    if (playback) playback.textContent = playLabel();
  }).observe($("#playMotion"), {
    attributes: true,
    attributeFilter: ["data-playing"],
  });
  new MutationObserver(() => {
    if (!panel.hidden && page === "Lab") show();
  }).observe($("#motionPanel"), {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  $("#lighting").addEventListener("click", hide);
  $("#modelView").addEventListener(
    "dblclick",
    () => {
      if (page !== "Lab" && page !== "Camera") hide();
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (panel.hidden || $("dialog[open]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        hide();
        toggle.focus();
      } else if (event.key === "/" || (event.ctrlKey && event.key === "k"))
        hide();
    },
    true,
  );
  for (const id of ["library", "new", "disco"])
    $("#" + id)?.addEventListener("click", hide, true);
  return { hide };
}
