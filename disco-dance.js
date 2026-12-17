import { MathUtils, Vector3 } from "three";
import { clips } from "./pole-moves.js";
import { motionRig } from "./motion-rig.js";
import { simulation } from "./motion-physics.js";
import { motionSurface } from "./motion-surface.js";
import { poleStage } from "./pole-rig.js";

// Two eight-counts per phrase. Alternate travelling moves and holds.
export const routine = [
  "Step around",
  "Body wave",
  "Fan kick",
  "Chair spin",
  "Pivot turn",
  "Fireman spin",
  "Basic climb",
  "Pole sit",
  "Figure four",
  "Jasmine",
  "Outside leg hang",
  "Extended butterfly",
  "Inverted V",
  "Bow and arrow",
  "Inverted stag",
  "Inverted crucifix",
  "Side flag",
  "Pencil spin",
  "Sunwheel",
  "Carousel",
  "Stag spin",
  "Split sit",
  "Arabesque",
  "Side lunge",
];
export const floorMoves = ["Sway", "Bounce", "Hop", "Deep twerk"];
export function danceFrame(choice, beats) {
  const floor = choice === "Floor mix";
  const mix = floor ? floorMoves : routine;
  const change = floor ? 8 : 16;
  const count = Math.max(0, beats);
  const mixed = floor || choice === "Auto mix";
  const index = Math.floor(count / change);
  const name = mixed ? mix[index % mix.length] : choice;
  const clip = clips[name];
  const period =
    clip?.duration ??
    { Sway: 2.45, Bounce: 2.18, Hop: 1.95, "Deep twerk": 480 / 112 }[name];
  const cycle = clip || name === "Deep twerk" ? 8 : 4;
  const phase = (count % cycle) / cycle;
  const elapsed = mixed ? count % change : count;
  return { name, phase, seconds: (elapsed * period) / cycle };
}

export function dancer(hero, data, options) {
  const root = hero.scene;
  let undoBlend;
  let rig,
    surface,
    removePole,
    active,
    mode,
    last = 0,
    transition;
  const joints = [root];
  root.traverse((o) => {
    if (o.isBone) joints.push(o);
  });
  function reset() {
    rig?.reset();
    removePole?.();
    removePole = null;
  }
  function change(name) {
    reset();
    const pole = !!clips[name];
    const stance = pole
      ? 0
      : name === "Deep twerk"
        ? Math.max(0.42, data.stance ?? 0)
        : (data.stance ?? 0);
    hero.pose(stance);
    rig = motionRig(hero, pole);
    if (pole) removePole = poleStage(hero);
    mode = name;
    active = simulation(
      {
        ...data,
        stance,
        height: hero.height,
        freeChest: !!hero.suit,
        chestSupport: hero.chestSupport,
      },
      { ...options, speed: 100 },
      name,
    );
    surface ??= motionSurface(hero, active.offsets);
    last = 0;
  }
  return {
    pose(frame, beat, blend) {
      // Restore the unblended local pose first. Some studio moves leave
      // upper-body joints untouched, so a halfway pose mustn't become rest.
      undoBlend?.();
      undoBlend = null;
      if (!blend) transition = null;
      const { name, seconds, phase } = frame;
      if (mode !== name) {
        transition = mode &&
          blend && {
            start: beat,
            origin: root.position.clone(),
            sample: active.sample,
            hip: rig.bones?.[0].getWorldPosition(new Vector3()),
            rotations: joints.map((o) => o.quaternion.clone()),
          };
        change(name);
      }
      // Use the track clock, including seeks and dropped frames. Limit the
      // physics warm-up to one cycle when resuming after a long interruption.
      const delta = seconds - last;
      if (delta < 0 || delta > 0.6) {
        if (clips[name]) active.seek(phase);
        else {
          change(name);
          const span = danceFrame(name, name === "Deep twerk" ? 8 : 4).seconds;
          active.advance(
            seconds > 2 * span ? span + (seconds % span) : seconds,
          );
        }
      } else active.advance(delta);
      last = seconds;
      rig.apply(clips[name] ? active.sample : active);
      if (transition) {
        const t = MathUtils.smootherstep(beat - transition.start, 0, 1.3);
        if (t >= 1 || beat < transition.start) transition = null;
        else {
          const pos = root.position.clone();
          const hip = rig.bones?.[0].getWorldPosition(new Vector3());
          const rotations = joints.map((o) => o.quaternion.clone());
          undoBlend = () => {
            root.position.copy(pos);
            joints.forEach((o, i) => o.quaternion.copy(rotations[i]));
          };
          root.position.lerp(transition.origin, 1 - t);
          joints.forEach((o, i) =>
            o.quaternion.slerp(transition.rotations[i], 1 - t),
          );
          rig.anchorBlend?.(
            transition.hip,
            hip,
            transition.sample,
            active.sample,
            t,
          );
        }
      }
      surface.setMotion(active);
    },
    dispose() {
      undoBlend?.();
      reset();
      surface?.dispose();
      hero.pose(data.stance ?? 0);
    },
  };
}
