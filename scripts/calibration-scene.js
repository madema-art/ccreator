import { createCharacter } from "ara3d";
import * as T from "three";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
const c = await fetch("/assets/catalog.json").then((r) => r.json());
const runtime = await FilesetResolver.forVisionTasks("/assets/face");
const model = await FaceLandmarker.createFromOptions(runtime, {
  baseOptions: { modelAssetPath: "/assets/face/face_landmarker.task" },
  runningMode: "IMAGE",
  numFaces: 2,
  outputFaceBlendshapes: true,
});
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(384, 384);
renderer.setClearColor(0x615855);
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(25, 1, 0.01, 30);
scene.add(new T.HemisphereLight(0xfff5ee, 0xe3cfcb, 1.15));
for (const [color, power, x, y, z] of [
  [0xffeee1, 2.05, -3, 4, 4],
  [0xffddbc, 3, 3, 3, -3],
  [0xc5deff, 0.65, 4, 1, 2],
]) {
  const l = new T.DirectionalLight(color, power);
  l.position.set(x, y, z);
  scene.add(l);
}
const ranges = {
  1: [1, 3, 4, 5, 6, 7, 8, 9],
  2: [1, 2],
  3: [1, 3],
  4: [2, 1, 0],
  6: [10, 11, 12, 13, 6, 5, 7, 4, 2, 0],
  8: [4, 3, 0, 5, 1],
  9: [0, 1, 2, 3, 4, 5],
  10: [6, 1, 4, 5, 0],
  11: [0, 1, 4, 5],
  12: [0, 2, 4, 1, 3],
  13: [7, 5, 3, 4, 9, 10],
  16: [3, 4, 2, 5, 0],
  17: [1, 0, 2, 3],
};
export const jobs = [];
for (const gender of [0, 1]) {
  jobs.push({ gender, key: "base", modifiers: {} });
  if (gender) break;
  for (const [group, indices] of Object.entries(ranges))
    for (const i of indices) {
      const g = Number(group),
        s = c.sliders[g].sliders[i];
      for (const val of s.bipolar ? [0.8, -0.8] : [0.8]) {
        const modifiers = { [s.id]: val };
        if (g === 6 || g === 17)
          modifiers[c.sliders[g + 1].sliders[i].id] = val;
        jobs.push({ gender, key: g + "-" + i, modifiers, val });
      }
    }
}
export async function run(index) {
  const { gender, modifiers } = jobs[index];
  const h = await createCharacter(
    {
      gender,
      eyebrows: "eyebrow001",
      eyelashes: "eyelashes01",
      age: 0.5,
      weight: 0.48,
      height: 0.5,
      muscle: 0.45,
      skin: "young_caucasian_" + (gender ? "male" : "female"),
      hair: "none",
      eyes: "green",
      outfit: "female_casualsuit01",
      shoes: "none",
      modifiers,
    },
    { assetsUrl: "/assets/", detail: "medium", animations: "none" },
  );
  scene.add(h.scene);
  let results = [];
  for (let z of [0.72, 0.77, 0.82]) {
    cam.position.set(0, h.height - 0.139, z);
    renderer.render(scene, cam);
    const res = model.detect(renderer.domElement);
    if (res.faceLandmarks.length)
      results.push(res.faceLandmarks[0].map(({ x, y, z }) => [x, y, z]));
  }

  scene.remove(h.scene);
  h.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    o.skeleton?.dispose();
    for (let m of [o.material].flat()) {
      for (let v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
  h.atlas?.bitmap.close();
  return results;
}
