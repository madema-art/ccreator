import * as T from "three";

// A separate head-and-shoulders camera keeps portraits consistent even
// when the user is inspecting a shoe or looking at the back of the model.
export function headshot(renderer, scene, model, slot) {
  const draw = () => headshotAtRest(renderer, scene, model, slot);
  return model.studioPose ? model.studioPose.portrait(draw) : draw();
}
function headshotAtRest(renderer, scene, model, slot) {
  const w = slot ? 152 : 320,
    h = slot ? 152 : 360;
  const camera = new T.PerspectiveCamera(26, w / h, 0.01, 10);
  const top = model.height + model.scene.position.y;
  camera.position.set(0.15, top - 0.14, 0.972);
  camera.lookAt(0, top - 0.146, 0.028);
  if (slot) {
    const [x, y, z] = {
      frame: [0.135, 0.105, 0.54],
      ear: [-0.47, 0.15, 0.48],
      chain: [0.075, 0.247, 0.78],
      hair: [-0.27, 0.084, 0.76],
    }[slot];
    camera.position.set(x, top - y + 0.025, z);
    camera.lookAt(0, top - y, 0.075);
  }
  const target = new T.WebGLRenderTarget(w, h, { samples: 2 });
  target.texture.colorSpace = T.SRGBColorSpace;
  const oldTarget = renderer.getRenderTarget();
  const pixels = new Uint8Array(w * h * 4);
  try {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
  } finally {
    renderer.setRenderTarget(oldTarget);
    target.dispose();
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d");
  const frame = context.createImageData(w, h);
  for (let i = 0; i < h; i++)
    frame.data.set(
      pixels.subarray(4 * w * i, 4 * w * (i + 1)),
      4 * w * (h - i - 1),
    );
  context.putImageData(frame, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.91));
}
