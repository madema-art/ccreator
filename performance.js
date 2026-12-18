import { MathUtils } from "three";
import { phonemes, speechKeys, syllables } from "./speech.js";
// Profiles scale tempo, eye travel, breath, weight transfer, warmth and tilt.
export const temperaments = {
  Friendly: [1.02, 1.08, 1.04, 1.07, 1.38, 1.09],
  Seductress: [0.88, 0.69, 1.11, 1.18, 0.82, 1.37],
  "Friendly + flirty": [1, 0.95, 1.08, 1.14, 1.2, 1.24],
  Relaxed: [0.9, 0.82, 1.14, 1, 0.6, 0.6],
  Confident: [1, 0.54, 0.93, 0.77, 0.86, 0.38],
  Reserved: [0.88, 0.62, 0.74, 0.53, 0.32, 0.44],
  Playful: [1.14, 1.33, 1.04, 1.28, 1.63, 1.5],
  Sophisticated: [0.81, 0.72, 0.91, 0.58, 0.73, 0.9],
  Shy: [1.12, 1.21, 0.76, 0.65, 0.54, 1.23],
  Dramatic: [0.97, 1.5, 1.31, 1.35, 1.41, 1.81],
  Energetic: [1.31, 1.24, 1.39, 1.57, 1.17, 0.87],
};
export const expressions = {
  Rest: {},
  Wink: {
    eyeBlinkRight: 1,
    eyeSquintLeft: 0.12,
    browOuterUpLeft: 0.47,
    mouthSmile: 0.5,
  },
  "Half smile": {
    mouthSmile: 0.46,
    mouthPress: 0.16,
    eyeSquintLeft: 0.26,
    eyeSquintRight: 0.12,
    browOuterUpRight: 0.25,
  },
  "Air kiss": {
    mouthPucker: 0.88,
    mouthPress: 0.12,
    eyeSquintLeft: 0.22,
    eyeSquintRight: 0.22,
  },
  Smile: {
    mouthSmile: 0.72,
    jawOpen: 0.18,
    eyeSquintLeft: 0.22,
    eyeSquintRight: 0.24,
    mouthUpperUp: 0.14,
  },
  Laugh: {
    mouthSmile: 0.91,
    jawOpen: 0.34,
    mouthUpperUp: 0.35,
    eyeSquintLeft: 0.61,
    eyeSquintRight: 0.56,
    browInnerUp: 0.18,
  },
  Surprise: {
    jawOpen: 0.29,
    eyeWideLeft: 0.66,
    eyeWideRight: 0.67,
    browInnerUp: 0.7,
    browOuterUpLeft: 0.64,
    browOuterUpRight: 0.62,
    mouthPucker: 0.17,
  },
  Skeptical: {
    browDownLeft: 0.45,
    browOuterUpRight: 0.78,
    eyeSquintLeft: 0.35,
    mouthPress: 0.32,
  },
  Concern: {
    browInnerUp: 0.77,
    browDownLeft: 0.26,
    browDownRight: 0.34,
    mouthFrown: 0.37,
    mouthPress: 0.16,
  },
  Determined: {
    browDownLeft: 0.58,
    browDownRight: 0.48,
    eyeSquintRight: 0.26,
    eyeSquintLeft: 0.21,
    mouthPress: 0.48,
    noseSneerLeft: 0.14,
  },
  Pensive: {
    mouthPucker: 0.31,
    browInnerUp: 0.24,
    eyeSquintRight: 0.19,
    eyeSquintLeft: 0.19,
  },
};
export const actions = {
  browInnerUp: "Inner brow",
  eyeSquintLeft: "Left cheek lift",
  eyeSquintRight: "Right cheek lift",
  mouthSmile: "Lip corners",
  mouthPress: "Lip press",
  jawOpen: "Jaw opening",
  mouthPucker: "Lip rounding",
  mouthStretch: "Lip stretch",
  mouthUpperUp: "Upper lip lift",
  eyeWideLeft: "Left eye opening",
  eyeWideRight: "Right eye opening",
  browOuterUpLeft: "Left brow lift",
  browOuterUpRight: "Right brow lift",
};
export const expressionKeys = [
  ...new Set([
    ...Object.values(expressions).flatMap(Object.keys),
    ...Object.keys(actions),
    ...speechKeys,
  ]),
];
const sat = (x) => Math.max(0, Math.min(1, x));
const ease = (t, a, b) => MathUtils.smootherstep(t, a, b);
const bell = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));
const moods = {
  Friendly: ["Smile", "Laugh", "Smile", "Wink"],
  Seductress: ["Half smile", "Wink", "Air kiss", "Half smile"],
  "Friendly + flirty": [
    "Smile",
    "Laugh",
    "Half smile",
    "Wink",
    "Smile",
    "Air kiss",
  ],
  Energetic: ["Laugh", "Surprise", "Smile"],
  Playful: ["Wink", "Smile", "Laugh"],
  Confident: ["Half smile", "Smile"],
  Dramatic: ["Surprise", "Skeptical", "Laugh"],
  Shy: ["Pensive", "Smile"],
  Reserved: ["Pensive", "Rest"],
  Sophisticated: ["Half smile", "Skeptical"],
  Relaxed: ["Smile", "Rest", "Half smile"],
};
export function performanceFrame(s, t, frame, other, effort = 0) {
  const [, travel, breath, weight, warmth, tilt] = temperaments[s.personality];
  const strength = s.vitality / 100,
    gaze = travel * strength;
  const swallow = Math.exp(-(((t % 12.9) - 7) ** 2) * 25) * strength;
  const phase = s.cueTime ?? t;
  const cycle = Math.floor(phase / 6);
  const local = phase % 6;
  const options = moods[s.personality];
  const name =
    s.expression !== "Rest"
      ? s.expression
      : s.animate && s.delivery !== "Hold"
        ? (s.cueMood ?? options[cycle % options.length])
        : "Rest";
  const chosen = expressions[name],
    animated = s.animate && s.delivery !== "Hold";
  const expressive = s.expression !== "Rest" || s.onStage;
  const peak =
    (s.intensity / 100) * (expressive ? 1 : 0.42 * warmth * strength);
  const timing = s.expressionSpeed / 100;
  // A slow expression can use the entire gap before speech. Keep the
  // release clear of the next phrase even at the slowest playback speed.
  const x =
    local * timing +
    (s.speech !== "Off"
      ? Math.max(0, 1 - timing) * local * ease(local, 1.55, 3.3)
      : 0);
  // Briefly close the lips, raise the cheeks ahead of the mouth, release
  // the jaw first and allow the eyes to settle last.
  const gate = (a, b, c, d) => (animated ? bell(x, a, b, c, d) : 1);
  const smile = gate(0.39, 1.16, 1.94, 3.04);
  const eyes = gate(0.24, 0.96, 2.1, 3.3);
  const jaw = gate(0.71, 1.4, 1.78, 2.56);
  const wink = gate(0.8, 0.98, 1.16, 1.43);
  const close = gate(0, 0.34, 2.26, 3.25);
  const chuckle =
    name === "Laugh" && animated ? 0.78 + 0.22 * Math.sin(15 * x) : 1;
  const talk =
    s.speech === "Conversation" ||
    (s.speech === "Occasional" && (s.onStage ? s.chat : cycle % 3 === 1));
  const sound = phonemes[s.speech];
  const spoken = sound
    ? { ["viseme_" + sound]: 1 }
    : talk && animated
      ? syllables(((local - 3.35) * s.speechSpeed) / 100, cycle)
      : {};
  const talking =
    (Object.values(spoken).reduce((a, b) => a + b, 0) * s.articulation) / 100;
  const flirty =
    s.personality === "Seductress" ||
    s.cueMood === "Half smile" ||
    s.cueMood === "Air kiss";
  const response = expressive ? 1 : 0.55;
  const f = {
    ...frame,
    rightBlink: other.blink,
    swallow,
    lookX:
      gaze *
      (frame.lookX + 0.0032 * Math.sin(33 * t) + 0.002 * Math.sin(17 * t)),
    lookY:
      gaze *
      (frame.lookY +
        0.002 * Math.sin(26 * t) +
        (s.personality === "Shy" ? 0.069 : flirty ? 0.042 * eyes : 0)),
    shift: frame.shift * weight * strength,
    breath:
      (frame.breath + 0.46 * effort * Math.sin(3.3 * t)) * breath * strength,
    tilt:
      tilt *
      strength *
      (0.021 * Math.sin(0.73 * t) +
        0.009 * Math.sin(1.27 * t) +
        (flirty ? 0.064 : 0.024) * smile * response),
    nod:
      strength *
      (0.013 * Math.sin(1.24 * t) -
        0.018 * swallow +
        talking * 0.025 * Math.sin(10 * t) +
        (name === "Laugh" ? -0.068 * jaw * chuckle : 0)),
    smile: frame.smile * warmth * strength,
    brow: frame.brow * strength,
  };
  if (!s.animate) Object.keys(f).forEach((k) => (f[k] = 0));
  const values = { browInnerUp: f.brow, mouthPress: 0.08 * f.swallow };
  const blend = {};
  for (const k of expressionKeys) {
    const side = k.endsWith("Left") ? 1 : k.endsWith("Right") ? -1 : 0;
    const eye = /^(eye|brow)/.test(k);
    const gain = k.startsWith("eyeBlink")
      ? wink
      : eye
        ? eyes
        : k === "jawOpen"
          ? jaw * chuckle
          : smile;
    const amount =
      (chosen[k] || 0) * (k === "eyeBlinkRight" ? sat(peak * 1.65) : peak);
    const dial = (s[k] || 0) / 100;
    values[k] = sat(
      ((values[k] || 0) + (amount + dial) * gain) *
        (1 + (side * s.asymmetry) / 250),
    );
    if (k.startsWith("viseme_"))
      values[k] = ((spoken[k] || 0) * s.articulation) / 100;
    else if (!eye) {
      values[k] *= sound && talking ? 0 : 1 - talking;
      if (k === "mouthPress")
        values[k] = Math.max(
          values[k],
          ((spoken.viseme_PP || 0) * 0.53 * s.articulation) / 100,
        );
      // During the rest of the cycle leave the authored expression intact.
      blend[k] = Math.max(
        sound && talking ? 1 : talking,
        animated && name !== "Rest" && peak > 0 ? close * sat(peak * 4) : 0,
      );
    }
  }
  for (const side of ["Left", "Right"]) {
    const blink = "eyeBlink" + side;
    values[blink] = Math.max(
      values[blink] || 0,
      side === "Left" ? f.blink : f.rightBlink,
    );
    values["eyeWide" + side] *= 1 - values[blink];
  }
  return { ...f, values, blend };
}
