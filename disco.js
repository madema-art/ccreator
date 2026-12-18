import { musicLibrary } from "./music-library.js";
import { clips, collections } from "./pole-moves.js";
import { discoRoom } from "./disco-room.js";
import { dancer, danceFrame, floorMoves, poseMoves } from "./disco-dance.js";
import { runwayRoom } from "./runway.js";
import { readRhythm, beatMap } from "./disco-track.js";

const stamp = (s) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
export function disco({
  current,
  data,
  scene,
  camera,
  renderer,
  refresh,
  motion,
  poses,
  lighting,
}) {
  const $ = (id) => document.getElementById(id);
  const stage = $("modelView").parentElement,
    hud = $("nightclub"),
    selector = $("danceSelect"),
    play = $("playDance"),
    picker = $("songFile"),
    bpm = $("songBpm"),
    seek = $("songPosition"),
    status = $("songStatus"),
    power = $("clubPower");
  for (const [label, list] of Object.entries({
    Routines: ["Auto mix", "Floor mix", "Pole mix"],
    Studio: floorMoves,
    "Animated poses": poseMoves,
    ...collections,
  })) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const name of list) group.append(new Option(name, name));
    selector.append(group);
  }
  const discoChoices = [...selector.children];
  let show,
    music,
    url,
    analysis,
    manual,
    taps = [],
    frame,
    timer,
    playing,
    start,
    elapsed,
    offset,
    tempo;
  const position = () =>
    music
      ? music.currentTime
      : elapsed + (playing ? (performance.now() - start) / 1000 : 0);
  function reveal() {
    if (!show) return;
    clearTimeout(timer);
    hud.classList.remove("quiet");
    if (music && playing && !status.textContent)
      timer = setTimeout(() => {
        if (!library.open && !hud.matches(":focus-within"))
          hud.classList.add("quiet");
        else reveal();
      }, 3200);
  }
  function draw() {
    if (!show) return;
    const time = position(),
      beat =
        show.runway && !manual && analysis?.beats
          ? analysis.beats(time)
          : Math.max(0, ((time - offset) * tempo) / 60);
    const level =
      analysis?.levels[Math.floor(time * analysis.rate)] ??
      0.38 + 0.18 * Math.sin(beat * 1.57);
    if (show.runway) {
      const name = show.room.draw(
        beat,
        level,
        power.valueAsNumber / 100,
        camera,
        selector.value,
        show.wide,
        Number.isNaN(show.lastBeat),
      );
      show.lastBeat = beat;
      if ($("currentDance").textContent !== name)
        $("currentDance").textContent = name;
    } else {
      const move = danceFrame(selector.value, beat);
      if ($("currentDance").textContent !== move.name)
        $("currentDance").textContent = move.name;
      const delta = beat - show.lastBeat;
      const blend = playing && delta >= 0 && delta < 1.25 && !music?.seeking;
      show.lastBeat = beat;
      show.performer.pose(move, beat, blend);
      const flag = move.name === "Side flag";
      const elevated =
        clips[move.name]?.group === "Inverts" ||
        clips[move.name]?.group === "Holds";
      const weight = blend ? 1 - Math.exp(-delta * 3.5) : 1;
      show.x += ((flag ? 0.4 : 0) - show.x) * weight;
      const center =
        { "Knees up": 0.27, "All fours": 0.28 }[move.name] ??
        (elevated ? 0.6 : 0.49);
      show.y += (center - show.y) * weight;
      refresh.followDance(show.x, show.y);
      show.room.draw(beat, level, power.valueAsNumber / 100, camera);
    }
    refresh.render();
    if (music && Number.isFinite(music.duration)) {
      seek.disabled = false;
      seek.max = music.duration;
      seek.value = time;
      seek.style.setProperty("--progress", (100 * time) / music.duration + "%");
      const text = stamp(time) + " / " + stamp(music.duration);
      if ($("songTime").textContent !== text) $("songTime").textContent = text;
    }
  }
  function tick() {
    draw();
    if (playing) frame = requestAnimationFrame(tick);
  }
  function playback(on) {
    cancelAnimationFrame(frame);
    if (!on) elapsed = position();
    start = performance.now();
    playing = on;
    play.setAttribute("aria-label", on ? "Pause" : "Play");
    if (music) {
      const track = music;
      if (on) {
        if (track.ended) track.currentTime = 0;
        track.play().catch((e) => {
          if (track !== music || e.name === "AbortError") return;
          playback(false);
          status.textContent =
            e.name === "NotAllowedError"
              ? "Press play to start your song."
              : "Unable to play this file. Try MP3 or WAV.";
        });
      } else track.pause();
    }
    reveal();
    tick();
  }
  function unload() {
    if (!music) return;
    music.onended = music.onerror = null;
    music.pause();
    music.removeAttribute("src");
    music.load();
    URL.revokeObjectURL(url);
    music = analysis = null;
  }
  function resetTrack() {
    unload();
    elapsed = offset = 0;
    taps = [];
    manual = false;
    bpm.value = tempo = 120;
    seek.disabled = true;
    seek.max = 1;
    seek.value = 0;
    seek.style.setProperty("--progress", "0%");
    $("songTime").textContent = "";
    status.textContent = "";
  }
  async function load(file) {
    resetTrack();
    show.lastBeat = NaN;
    const track = (music = new Audio());
    $("songName").textContent = file.name;
    $("pickSong").querySelector("span").textContent = "Change song";
    status.textContent = "Finding the beat…";
    track.onended = () => playback(false);
    track.onerror = () => {
      playback(false);
      status.textContent = "Unable to play this file. Try MP3 or WAV.";
    };
    url = URL.createObjectURL(file);
    track.src = url;
    playback(true);
    const result = await readRhythm(file).catch(() => null);
    if (track !== music || track.error) return;
    analysis = result;
    if (show.runway && result?.bpm) result.beats = beatMap(result);
    if (!manual && result?.bpm) {
      tempo = result.bpm;
      offset = result.offset;
      bpm.value = tempo;
    }
    if (status.textContent === "Finding the beat…")
      status.textContent =
        manual || result?.bpm ? "" : "Tap along to set the beat.";
    reveal();
    draw();
  }
  function tap() {
    const t = position();
    if (!playing) return;
    if (t - taps.at(-1) > 1.25 || t <= taps.at(-1)) taps = [];
    taps.push(t);
    if (taps.length > 8) taps.shift();
    if (taps.length >= 2) {
      const next = Math.round((60 * (taps.length - 1)) / (t - taps[0]));
      if (next < 50 || next > 220) return;
      bpm.value = tempo = next;
    }
    manual = true;
    offset = t - (Math.round((t * tempo) / 60) * 60) / tempo;
    status.textContent = "";
  }
  bpm.onchange = () => {
    const n = bpm.valueAsNumber;
    if (n >= 50 && n <= 220) {
      manual = true;
      tempo = n;
      taps = [];
      status.textContent = "";
      draw();
    }
    bpm.value = tempo;
  };
  $("tapDance").onclick = tap;
  const library = musicLibrary(picker, load);
  picker.onchange = () => {
    const file = picker.files[0];
    picker.value = "";
    $("pickSong").blur();
    if (file && show) {
      library.close();
      load(file);
    }
  };
  play.onclick = () => playback(!playing);
  seek.oninput = () => {
    if (!music) return;
    show.lastBeat = NaN;
    music.currentTime = seek.valueAsNumber;
    draw();
  };
  selector.onchange = () => {
    show.lastBeat = NaN;
    draw();
  };
  power.oninput = draw;
  for (const el of [seek, power, bpm])
    el.addEventListener("change", () => el.blur());
  function cameraLabel() {
    const text = show?.runway
      ? show.wide
        ? "Use director camera"
        : "Use full-body camera"
      : "Frame dancer";
    $("fitDance").title = text;
    $("fitDance").setAttribute("aria-label", text);
  }
  $("fitDance").onclick = () => {
    if (!show?.runway) return refresh.frameDance();
    show.wide = !show.wide;
    cameraLabel();
    draw();
  };
  const full = $("fullDance");
  full.hidden = !stage.requestFullscreen || !document.fullscreenEnabled;
  function fullscreen() {
    if (!full.hidden)
      stage.requestFullscreen().catch(() => {
        /* The stage also fills a browser window. */
      });
  }
  full.onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : fullscreen();
  function open(runway) {
    if (!current() || show) return;
    const selected = motion.selected();
    motion.close();
    poses.suspend();
    lighting.close();
    selector.replaceChildren(
      ...(runway
        ? ["Runway show", "Hip roll", "Wide squat", "Disco reach"].map(
            (name) => new Option(name, name),
          )
        : discoChoices),
    );
    selector.value = runway ? "Runway show" : (selected ?? "Auto mix");
    const label = runway ? "Runway" : "Discothèque";
    hud.querySelector(".clubName").textContent = label;
    hud.querySelector(".clubTop small").textContent =
      "FORMA　 /　 SCENE 0" + (runway ? 2 : 1);
    hud.setAttribute("aria-label", label + " scene");
    resetTrack();
    $("songName").textContent = "Silent preview";
    $("pickSong").querySelector("span").textContent = "Choose music";
    hud.hidden = false;
    stage.classList.add("onStage");
    const background = [...document.body.children].filter(
      (el) => el !== stage && !el.inert && el.matches("nav,div,header,dialog"),
    );
    for (const el of background) el.inert = true;
    fullscreen();
    const room = runway
      ? runwayRoom(scene, current(), data, motion.options)
      : discoRoom(scene, current());
    const performer = runway ? null : dancer(current(), data, motion.options);
    const restore = refresh.dance(runway);
    show = {
      runway,
      wide: false,
      room,
      performer,
      restore,
      background,
      x: 0,
      y: 0.49,
      lastBeat: NaN,
    };
    cameraLabel();
    playback(true);
    stage.tabIndex = -1;
    stage.focus({ preventScroll: true });
  }
  function close() {
    if (!show) return;
    if (document.fullscreenElement === stage)
      document.exitFullscreen().catch(() => {});
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    playing = false;
    library.close();
    unload();
    show.performer?.dispose();
    show.room.dispose();
    for (const el of show.background) el.inert = false;
    stage.classList.remove("onStage");
    stage.removeAttribute("tabindex");
    hud.hidden = true;
    renderer.shadowMap.needsUpdate = true;
    poses.resume();
    show.restore();
    const trigger = show.runway ? "runway" : "disco";
    show = null;
    $(trigger).focus({ preventScroll: true });
  }
  $("disco").onclick = () => open(false);
  $("runway").onclick = () => open(true);
  $("exitDance").onclick = close;
  stage.addEventListener("pointermove", reveal);
  stage.addEventListener("pointerdown", reveal);
  hud.addEventListener("focusin", reveal);
  hud.addEventListener("click", (e) => {
    if (e.target.closest("button")) e.target.closest("button").blur();
  });
  selector.addEventListener("change", () => selector.blur());
  document.addEventListener("keydown", (e) => {
    if (!show) return;
    reveal();
    if (library.open) return;
    if (e.key === "Escape") close();
    if (
      e.target.matches("input,button,select") ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    if (e.code === "Space") {
      e.preventDefault();
      playback(!playing);
    }
    if (e.key.toLowerCase() === "f") full.click();
  });
  return { close };
}
