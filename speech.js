// The Ara rig ships with Oculus-style visemes. Keep the consonant closures
// separate from vowels so a plosive can fully seal even a smiling mouth.
export const phonemes = {
  "M / B / P": "PP",
  "F / V": "FF",
  TH: "TH",
  "D / T": "DD",
  "K / G": "kk",
  CH: "CH",
  S: "SS",
  N: "nn",
  R: "RR",
  A: "aa",
  E: "E",
  I: "I",
  O: "O",
  U: "U",
};
export const speechKeys = Object.values(phonemes).map(
  (code) => "viseme_" + code,
);
const lines = [
  ["PP", "I", "nn", "O", "U", "SS", "E", "PP"],
  ["O", "FF", "E", "RR", "TH", "E", "RR", "aa"],
  ["CH", "E", "SS", "PP", "O", "RR", "I", "DD"],
  ["TH", "aa", "nn", "kk", "U", "PP", "I", "O"],
];
// Smooth crossfades with a longer dwell on vowels. The phrase has a
// leading and trailing silence, including across the loop boundary.
export function syllables(time, seed) {
  const line = lines[seed % lines.length];
  const result = {};
  let previous = null;
  for (const sound of [...line, null]) {
    const duration =
      sound === null
        ? 0.19
        : ["aa", "E", "I", "O", "U"].includes(sound)
          ? 0.32
          : 0.19;
    if (time < duration) {
      const u = Math.min(
        1,
        Math.max(0, time / Math.min(0.145, duration * 0.75)),
      );
      const blend = u * u * (3 - 2 * u);
      if (previous) result["viseme_" + previous] = 1 - blend;
      if (sound) result["viseme_" + sound] = blend;
      return result;
    }
    time -= duration;
    previous = sound;
  }
  return result;
}
