import * as T from "three";

// Block the key and rim lights where a limb or an overhang is in the way.
// Reuse the two light-space maps while orbiting, zooming or editing colors.
export function studioLights(scene, renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.add(new T.HemisphereLight(0xfff6ee, 0xe5d7d0, 1.25));
  const lamps = [];
  for (const [color, power, x, y, z, softness] of [
    [0xffeee1, 2.05, -3, 4, 4, 3.5],
    [0xffddbc, 2.25, 3, 3, -3, 4.5],
    [0xc5deff, 0.65, 4, 1, 2, 0],
  ]) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light, light.target);
    if (!softness) continue;
    light.castShadow = true;
    const s = light.shadow;
    s.mapSize.set(1024, 1024);
    s.normalBias = 0.0012;
    s.bias = -0.00012;
    s.intensity = 0.9;
    s.radius = softness;
    lamps.push([light, y]);
  }
  let previous, pose, hair;
  return (hero, stance) => {
    if (previous === hero && stance === pose && hair === hero.salon) return;
    previous = hero;
    pose = stance;
    hair = hero.salon;
    const shadows = !hero.atlas.chest;
    renderer.shadowMap.enabled = shadows;
    for (const [light] of lamps) light.castShadow = shadows;
    if (!shadows) return;
    const center = hero.height * 0.5;
    for (const [light, y] of lamps) {
      const r = hero.height * 0.66;
      light.target.position.y = center;
      light.position.y = y + center;
      Object.assign(light.shadow.camera, {
        left: -r,
        right: r,
        top: r,
        bottom: -r,
        near: 2,
        far: 9,
      });
      light.shadow.camera.updateProjectionMatrix();
    }
    hero.scene.traverse((o) => {
      if (!o.isMesh || o.material.transparent) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
    renderer.shadowMap.needsUpdate = true;
  };
}
