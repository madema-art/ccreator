// Profiles scale tempo, eye travel, breath, weight transfer, warmth and tilt.
export const temperaments = {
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
  Smile: {
    mouthSmile: 0.72,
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
};
export const expressionKeys = [
  ...new Set([
    ...Object.values(expressions).flatMap(Object.keys),
    ...Object.keys(actions),
  ]),
];
const sat = (x) => Math.max(0, Math.min(1, x));
export function performanceFrame(s, t, frame, other, effort) {
  const [, travel, breath, weight, warmth, tilt] = temperaments[s.personality];
  const strength = s.vitality / 100,
    gaze = travel * strength,
    pulse = (t % 12.9) - 7;
  const swallow = Math.exp(-pulse * pulse * 25) * strength;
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
        (s.personality === "Shy" ? 0.069 : 0)),
    shift: frame.shift * weight * strength,
    breath:
      (frame.breath + 0.46 * effort * Math.sin(3.3 * t)) * breath * strength,
    tilt:
      tilt *
      strength *
      (0.021 * Math.sin(0.73 * t) + 0.009 * Math.sin(1.27 * t)),
    nod: strength * (0.013 * Math.sin(1.24 * t) - 0.018 * swallow),
    smile: frame.smile * warmth * strength,
    brow: frame.brow * strength,
  };
  if (!s.animate) Object.keys(f).forEach((k) => (f[k] = 0));
  const values = {
    mouthSmile: f.smile,
    browInnerUp: f.brow,
    eyeSquintLeft: f.smile * 0.52,
    eyeSquintRight: f.smile * 0.43,
    mouthPress: 0.08 * f.swallow,
  };
  for (const k of expressionKeys) {
    const side = k.endsWith("Left") ? 1 : k.endsWith("Right") ? -1 : 0;
    const amount = ((expressions[s.expression][k] || 0) * s.intensity) / 100;
    values[k] = sat(
      ((values[k] || 0) + amount + (s[k] || 0) / 100) *
        (1 + (side * s.asymmetry) / 250),
    );
  }
  values.eyeBlinkLeft = f.blink;
  values.eyeBlinkRight = f.rightBlink;
  return { ...f, values };
}
