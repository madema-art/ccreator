import { MathUtils } from "three";
const ease = MathUtils.smootherstep;
const wave = (t, a, b, r = 1) => ease(t, a, a + r) * (1 - ease(t, b - r, b));
const pi = Math.PI;

// A pass is 16 strides down the deck, 24 counts on the mark, then a
// pivot, return and turn. All dimensions are fractions of standing height.
export function runwayCue(beat, level = 0.4, choice = "Runway show") {
  const b = Math.max(0, beat),
    lap = Math.floor(b / 64),
    t = b % 64;
  const walking = t < 16 || (t >= 44 && t < 60);
  const z = -3.2 + 0.2 * (Math.min(16, t) - MathUtils.clamp(t - 44, 0, 16));
  const turn = pi * (ease(t, 40, 44) + ease(t, 60, 64));
  const pivot = wave(t, 40, 44) + wave(t, 60, 64);
  const walk = walking ? wave(t, t < 16 ? 0 : 44, t < 16 ? 16 : 60, 1) : 0;
  const solo = choice !== "Runway show";
  const middle = solo || (t >= 16 && t < 40);
  const section = Math.floor(t / 8);
  const moves = ["Hip roll", "Wide squat", "Disco reach"];
  const name = solo
    ? choice
    : walking
      ? "Runway walk"
      : middle
        ? moves[(section - 2 + lap) % 3]
        : "Pivot";
  const pulse = Math.cos(2 * pi * b);
  const intensity = 0.68 + 0.49 * level;
  const squat =
    name === "Wide squat"
      ? solo
        ? ease(b, 0, 1.4)
        : wave(t % 8, 0, 8, 1.55)
      : 0;
  const dance = solo ? 1 : wave(t, 15, 41, 2);
  const reach = name === "Disco reach" ? wave(b % 8, 0, 8, 1.4) : 0;
  const spin =
    name === "Hip roll" && !solo && lap % 2 === 1
      ? 2 * pi * ease(t % 8, 4, 8)
      : 0;
  const yaw = (solo ? 0 : turn + spin) + dance * 0.29 * Math.sin((b * pi) / 4);
  return {
    name,
    z: solo ? 0 : z,
    yaw,
    walk: solo ? 0 : walk,
    pivot: solo ? 0 : pivot,
    reach,
    dance,
    squat,
    pulse,
    intensity,
  };
}
export function runwayPose(beat, H, stride, root, level, choice, depth = 1) {
  const cue = runwayCue(beat, level, choice);
  const { walk, pivot, reach, dance, squat, pulse, intensity } = cue;
  const low = squat * depth;
  const a = pi * beat,
    s = Math.sin(a),
    c = Math.cos(a),
    sway = Math.sin(a * 0.5);
  const groove = intensity * (0.25 + 0.75 * dance);
  stride.down = 1;
  stride.squat = squat;
  stride.turnout = 0.18 * dance + 1.24 * squat;
  stride.swing = walk * Math.cos(a - 0.24) + 0.42 * groove * sway;
  stride.reach = reach;
  stride.groove = groove;
  stride.accent = Math.sin(a * 0.5 + 0.4);
  stride.lean = 0.43 * low - 0.035 * walk + 0.084 * groove * Math.cos(a * 0.5);
  stride.pitch = 0.24 * low + 0.09 * groove * Math.sin(a + 0.45);
  stride.roll = -0.14 * s * walk - 0.18 * sway * groove;
  stride.yaw =
    -0.2 * c * walk + 0.26 * groove * Math.cos(a * 0.5) + 0.12 * pivot * s;
  root
    .set(
      0.037 * s * walk + 0.063 * groove * sway * (1 - 0.52 * low),
      -0.025 -
        0.01 * pulse * walk -
        0.014 * groove * (1 + pulse) -
        low * (0.149 + 0.026 * pulse * intensity),
      -0.087 * low + 0.025 * groove * Math.cos(a * 0.5),
    )
    .multiplyScalar(H);
  stride.steps.forEach((foot, i) => {
    const sign = i ? -1 : 1,
      swing = Math.max(0, -sign * s) ** 2;
    const flight = swing * (walk + pivot + 0.28 * reach);
    // Linear stance phase tracks the translating deck. The airborne
    // leg catches up along a curved swing trajectory.
    const phase = (beat + i) % 2;
    const step = phase < 1 ? 0.1 - 0.2 * phase : -0.1 + 0.2 * ease(phase, 1, 2);
    foot
      .set(
        sign *
          ((-0.038 + 0.031 * stride.clearance) * walk +
            0.035 * dance +
            0.063 * squat +
            0.015 * flight),
        0.053 * flight,
        walk * step + 0.042 * pivot * c * sign + 0.029 * reach * sign * sway,
      )
      .multiplyScalar(H);
    stride.tilt[i] = flight * (0.16 - 0.15 * sign * c);
  });
  return cue;
}

// Shots are evaluated from musical time, so seeking never queues camera moves.
export function runwayCamera(beat, cue, aspect, wide = false) {
  const t = beat % 8,
    shot = wide
      ? 0
      : [0, 1, 3, 0, 2, 1, 0, 3, 1, 0, 2, 3, 0, 1, 3, 0][
          Math.floor(beat / 8) % 16
        ];
  const close = shot === 2 && cue.squat < 0.01 && cue.name !== "Wide squat";
  const side = Math.floor(beat / 16) % 2 ? 1 : -1;
  const angle =
    shot === 0
      ? 0.14 * Math.sin(beat * 0.28)
      : shot === 1
        ? side * (0.65 - 0.07 * t)
        : shot === 2
          ? side * (0.32 - 0.08 * t)
          : side * (0.82 + 0.04 * t);
  const size = wide
    ? 1.56
    : close
      ? 0.66
      : shot === 3
        ? 1.46
        : 1.4 - 0.035 * Math.sin(0.4 * t);
  const distance =
    (size * Math.max(1, 0.85 / aspect)) / (2 * Math.tan((15 * pi) / 180));
  const y = (close ? 0.71 : 0.449) - 0.092 * cue.squat;
  return {
    from: [
      distance * Math.sin(angle),
      shot === 3 ? 1.13 : shot === 1 ? 0.32 : y + 0.065,
      cue.z + distance * Math.cos(angle),
    ],
    to: [0, y, cue.z],
    fov: 30,
  };
}
