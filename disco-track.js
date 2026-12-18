// Work on a mono downsample. Keep only a 100 Hz energy envelope after analysis.
const rate = 100;
export function analyzeSong(samples, sampleRate) {
  const stride = Math.round(sampleRate / rate);
  const n = Math.floor(samples.length / stride);
  const levels = new Float32Array(n);
  const onset = new Float32Array(Math.min(n, rate * 90));
  let bass = 0,
    previous = 0,
    peak = 0;
  const alpha = 1 - Math.exp((-2 * Math.PI * 165) / sampleRate);
  for (let i = 0; i < n; i++) {
    let energy = 0;
    for (let j = i * stride; j < (i + 1) * stride; j++) {
      const x = samples[j];
      bass += alpha * (x - bass);
      energy += bass * bass + 0.15 * x * x;
    }
    const level = Math.sqrt(energy / stride);
    // Short release keeps the LEDs fluid between kick transients.
    levels[i] = Math.max(level, i ? 0.92 * levels[i - 1] : 0);
    peak = Math.max(peak, level);
    if (i < onset.length) onset[i] = Math.max(0, level - previous);
    previous = level;
  }
  if (peak)
    for (let i = 0; i < n; i++)
      levels[i] = Math.min(1, (1.5 * levels[i]) / peak);
  const result = { levels, rate: sampleRate / stride, bpm: null, offset: 0 };
  if (onset.length < 400 || peak < 0.001) return result;
  // Score repeated attacks across several beats to disambiguate fast subdivisions.
  const corr = [];
  for (let lag = 0; lag <= 370; lag++) {
    let dot = 0;
    for (let j = lag; j < onset.length; j++) dot += onset[j] * onset[j - lag];
    corr.push(dot);
  }
  const scoreAt = (t) => {
    const i = Math.round(t);
    return (
      (corr[i] +
        0.72 * (corr[i - 1] + corr[i + 1]) +
        0.24 * (corr[i - 2] + corr[i + 2])) /
      corr[0]
    );
  };
  let best = 0.23;
  for (let bpm = 68; bpm <= 184; bpm += 0.25) {
    const t = (result.rate * 60) / bpm;
    const score =
      (scoreAt(t) +
        0.65 * scoreAt(2 * t) +
        0.42 * scoreAt(3 * t) +
        0.34 * scoreAt(4 * t)) *
      (1 - 0.12 * Math.abs(Math.log2(bpm / 118)));
    if (score > best) {
      best = score;
      result.bpm = bpm;
    }
  }
  if (!result.bpm) return result;
  // A one-frame lag error accumulates noticeably over a whole song.
  // Refine by measuring phase coherence over all the detected transients.
  const center = result.bpm;
  let alignment = 0;
  for (let k = -80; k <= 80; k++) {
    const bpm = center + k * 0.025;
    const f = (2 * Math.PI * bpm) / (60 * result.rate);
    let x = 0,
      y = 0;
    for (let j = 0; j < onset.length; j++) {
      if (!onset[j]) continue;
      x += onset[j] * Math.cos(j * f);
      y += onset[j] * Math.sin(j * f);
    }
    const strength = x * x + y * y;
    if (strength > alignment) {
      alignment = strength;
      result.bpm = Math.round(bpm * 100) / 100;
    }
  }
  const period = (result.rate * 60) / result.bpm;
  let highest = 0;
  for (let phase = 0; phase < period; phase++) {
    let sum = 0;
    for (let i = phase; i < onset.length; i += period) {
      const j = Math.round(i);
      sum += onset[j] || 0;
      sum += 0.65 * ((onset[j - 1] || 0) + (onset[j + 1] || 0));
    }
    if (sum > highest) {
      highest = sum;
      result.offset = phase / result.rate;
    }
  }
  return result;
}

export async function readRhythm(file) {
  // Bound memory for long DJ sets. The media element can still stream them.
  if (file.size > 90 * 1024 * 1024 || !window.OfflineAudioContext) return null;
  const decoder = new OfflineAudioContext(1, 1, 11000);
  const audio = await decoder.decodeAudioData(await file.arrayBuffer());
  return analyzeSong(audio.getChannelData(0), audio.sampleRate);
}

// Follow gentle live tempo drift. Unwrap local attack phase relative to
// the global estimate, with bounded corrections across breakdowns.
export function beatMap({ levels, rate, bpm, offset }) {
  if (!bpm) return;
  const hz = bpm / 60,
    step = 2,
    phases = [];
  for (let t = 0; t <= levels.length / rate + step; t += step) {
    let x = 0,
      y = 0,
      w = 0;
    for (
      let i = Math.max(1, Math.floor((t - 6) * rate));
      i < Math.min(levels.length, (t + 6) * rate);
      i++
    ) {
      const a =
        Math.max(0, levels[i] - levels[i - 1]) *
        (1 - Math.abs(i / rate - t) / 6);
      const phase = 2 * Math.PI * (i / rate - offset) * hz;
      x += a * Math.cos(phase);
      y += a * Math.sin(phase);
      w += a;
    }
    const last = phases.at(-1) ?? 0;
    const d = Math.atan2(y, x) / (2 * Math.PI);
    const drift = d + Math.round(last - d) - last;
    phases.push(
      last +
        (Math.hypot(x, y) > 0.075 * w
          ? Math.max(-0.085, Math.min(0.085, drift))
          : 0),
    );
  }
  return (time) => {
    const t = Math.max(0, time / step),
      i = Math.min(Math.floor(t), phases.length - 2);
    return Math.max(
      0,
      (time - offset) * hz -
        phases[i] -
        (phases[i + 1] - phases[i]) * Math.min(1, t - i),
    );
  };
}
