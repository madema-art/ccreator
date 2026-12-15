import * as T from "three";
import { createCharacter } from "ara3d";
import { measure, average, fitFace } from "./face-geometry.js";
import { scan } from "./face-scan.js";
import calibration from "./face-calibration.json";

// Use a separate camera and render target. Orbit, lighting choices, hair,
// accessories and makeup should not affect the measured response.
function checkTrial(renderer, trial, model) {
  const size = 384;
  const scene = new T.Scene();
  scene.background = new T.Color(0x615855);
  scene.add(trial.scene, new T.HemisphereLight(0xfff5ee, 0xe3cfcb, 1.15));
  for (const [color, power, x, y, z] of [
    [0xffeee1, 2.05, -3, 4, 4],
    [0xffddbc, 3, 3, 3, -3],
    [0xc5deff, 0.65, 4, 1, 2],
  ]) {
    const lamp = new T.DirectionalLight(color, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  const camera = new T.PerspectiveCamera(25, 1, 0.01, 30);
  const target = new T.WebGLRenderTarget(size, size, {
    colorSpace: T.SRGBColorSpace,
  });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const buffer = new Uint8Array(size * size * 4),
    image = ctx.createImageData(size, size);
  const prior = renderer.getRenderTarget();
  const samples = [];
  try {
    renderer.setRenderTarget(target);
    for (const distance of [0.72, 0.77, 0.82]) {
      camera.position.set(0, trial.height - 0.139, distance);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, buffer);
      for (let y = 0; y < size; y++)
        image.data.set(
          buffer.subarray(y * size * 4, (y + 1) * size * 4),
          (size - y - 1) * size * 4,
        );
      ctx.putImageData(image, 0, 0);
      const points = model.detect(canvas).faceLandmarks[0];
      if (points)
        samples.push(measure(points.map(({ x, y, z }) => [x, y, z])).features);
    }
  } finally {
    renderer.setRenderTarget(prior);
    target.dispose();
  }
  return samples.length ? average(samples) : null;
}

export async function reconstruct(
  photo,
  settings,
  { renderer, dispose, signal, progress },
) {
  const { features, colors, model, frame, expressive } = await scan(photo);
  signal.throwIfAborted();
  const { gender, age, muscle, height, weight } = settings;
  const base = {};
  for (const k in calibration.base)
    base[k] = calibration.base[k] * (1 - gender) + calibration.male[k] * gender;
  let modifiers = fitFace(calibration, features, base);
  progress("Checking the fit on a 3D face…");
  const trial = await createCharacter(
    {
      modifiers,
      gender,
      age,
      muscle,
      height,
      weight: Math.max(0, Math.min(1, weight)),
      skin: "young_caucasian_" + (gender >= 0.5 ? "male" : "female"),
      eyebrows: "eyebrow001",
      eyelashes: "eyelashes01",
      eyes: "green",
      hair: "none",
      outfit: "female_casualsuit01",
      shoes: "none",
    },
    { assetsUrl: "/assets/", detail: "medium", animations: "none" },
  );
  try {
    signal.throwIfAborted();
    const observed = checkTrial(renderer, trial, model);
    if (observed)
      modifiers = fitFace(calibration, features, observed, modifiers);
    return { modifiers, colors, frame, expressive, refined: !!observed };
  } finally {
    dispose(trial.scene);
  }
}
