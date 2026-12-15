import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { measure } from "./face-geometry.js";

let ready;
async function open() {
  const runtime = await FilesetResolver.forVisionTasks("/assets/face");
  return FaceLandmarker.createFromOptions(runtime, {
    baseOptions: {
      modelAssetPath: "/assets/face/face_landmarker.task",
      delegate: "CPU",
    },
    runningMode: "IMAGE",
    // Detect a second person so we never silently choose between two faces.
    numFaces: 2,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
}
export class PortraitError extends Error {
  name = "PortraitError";
}
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function colors(ctx, points, scale) {
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  function sample(anchors, radius) {
    const pixels = [];
    for (const id of anchors) {
      const [x, y] = points[id];
      for (let u = Math.round(x - radius); u <= x + radius; u++)
        for (let v = Math.round(y - radius); v <= y + radius; v++) {
          if (
            u < 0 ||
            u >= width ||
            v < 0 ||
            v >= height ||
            Math.hypot(u - x, v - y) > radius
          )
            continue;
          const i = 4 * (v * width + u);
          if (data[i + 3] > 220)
            pixels.push([data[i], data[i + 1], data[i + 2]]);
        }
    }
    if (!pixels.length) return null;
    pixels.sort(([r, g, b], [x, y, z]) => r + 2 * g + b - x - 2 * y - z);
    const middle = pixels.slice(
      Math.floor(0.25 * pixels.length),
      Math.ceil(0.75 * pixels.length),
    );
    return [0, 1, 2].map(
      (i) => middle.reduce((sum, p) => sum + p[i], 0) / middle.length,
    );
  }
  const result = {};
  // Sample both cheeks and the central forehead, away from brows and lips.
  const skin = sample([50, 280, 101, 330, 205, 425, 151, 9], scale * 0.034);
  if (skin) {
    const [r, g, b] = skin;
    if (r > b + 6 && r >= g && g > b - 8 && r > 45) {
      result.tone =
        "#" +
        skin
          .map((v) =>
            clamp(Math.round(v * 1.065), 22, 255)
              .toString(16)
              .padStart(2, "0"),
          )
          .join("");
    }
  }
  // Keep only local color swatches. Lip pigmentation is independent of makeup.
  const lips = sample(
    [11, 12, 15, 16, 38, 268, 86, 316],
    Math.max(1, scale * 0.009),
  );
  if (lips && result.tone && lips[0] > lips[1] + 8)
    result.lips =
      "#" +
      lips
        .map((v) =>
          clamp(Math.round(v * 1.08), 18, 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
  // The iris centers contain the pupils. Read the inner ring instead.
  const rim = [469, 471, 474, 476].map((id) => {
    const center = points[id < 473 ? 468 : 473];
    return points[id].map((v, i) => v * 0.66 + center[i] * 0.34);
  });
  if (scale > 78) {
    points.push(...rim);
    const iris = sample([478, 479, 480, 481], Math.max(1, scale * 0.009));
    points.length -= 4;
    if (iris) {
      const [r, g, b] = iris;
      const light = (r + g * 2 + b) / 4;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 5 || light < 53)
        result.eyes =
          light < 32
            ? "darkbrown"
            : b > r + 6 && b >= g
              ? light < 85
                ? "deepblue"
                : "blue"
              : g > r + 2 && g > b
                ? "green"
                : r > b + 5
                  ? light < 60
                    ? "darkbrown"
                    : light < 101
                      ? "brown"
                      : "brownlight"
                  : "grey";
    }
  }
  return result;
}

export async function scan(photo) {
  ready ??= open().catch((e) => {
    ready = null;
    throw e;
  });
  const model = await ready;
  const view = document.createElement("canvas");
  const factor = Math.min(
    1,
    1536 / Math.max(photo.naturalWidth, photo.naturalHeight),
  );
  view.width = Math.round(photo.naturalWidth * factor);
  view.height = Math.round(photo.naturalHeight * factor);
  const ctx = view.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(photo, 0, 0, view.width, view.height);
  const { faceLandmarks, faceBlendshapes, facialTransformationMatrixes } =
    model.detect(view);
  if (!faceLandmarks.length)
    throw new PortraitError(
      "No clear face found. Try a closer, well-lit portrait.",
    );
  if (faceLandmarks.length > 1)
    throw new PortraitError(
      "More than one face found. Crop to one person and try again.",
    );
  const points = faceLandmarks[0].map(({ x, y, z }) => [
    x * view.width,
    y * view.height,
    z * view.width,
  ]);
  const scores = Object.fromEntries(
    faceBlendshapes[0].categories.map((s) => [s.categoryName, s.score]),
  );
  const smile = (scores.mouthSmileLeft + scores.mouthSmileRight) / 2;
  const { features, scale, yaw } = measure(points, smile);
  if (
    !Number.isFinite(scale) ||
    scale < 52 ||
    !Object.values(features).every(Number.isFinite)
  )
    throw new PortraitError("The face is too small. Use a sharper close-up.");
  const matrix = facialTransformationMatrixes[0].data;
  if (
    Math.abs(yaw) > 0.52 ||
    Math.abs(matrix[9]) > 0.49 ||
    Math.abs(matrix[8]) > 0.5
  )
    throw new PortraitError(
      "Use a portrait facing the camera so both sides of the face are visible.",
    );
  if (
    [10, 152, 234, 454].some(
      (i) =>
        faceLandmarks[0][i].x < 0 ||
        faceLandmarks[0][i].x > 1 ||
        faceLandmarks[0][i].y < 0 ||
        faceLandmarks[0][i].y > 1,
    )
  )
    throw new PortraitError(
      "Part of the face is cropped. Include the forehead, chin and both cheeks.",
    );
  if (
    scores.eyeBlinkLeft > 0.7 ||
    scores.eyeBlinkRight > 0.7 ||
    scores.jawOpen > 0.58
  )
    throw new PortraitError(
      "Try a relaxed portrait with both eyes open and the mouth nearly closed.",
    );
  return {
    model,
    features,
    colors: colors(ctx, points, scale),
    frame: {
      x: (points[33][0] + points[263][0]) / (2 * view.width),
      y: (points[33][1] + points[263][1]) / (2 * view.height),
      width: scale / view.width,
    },
    expressive: smile > 0.38,
  };
}
