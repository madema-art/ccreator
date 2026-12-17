import * as T from "three";

const { degToRad, radToDeg, clamp } = T.MathUtils;

export function lightAngles(direction) {
  return {
    angle: radToDeg(Math.atan2(direction.x, direction.z)),
    elevation: radToDeg(
      Math.atan2(direction.y, Math.hypot(direction.x, direction.z)),
    ),
  };
}

export function lightDirection(source, cameraRotation, out = new T.Vector3()) {
  out.setFromSphericalCoords(
    1,
    degToRad(90 - source.elevation),
    degToRad(source.angle),
  );
  if (source.follow) out.applyQuaternion(cameraRotation);
  return out;
}

// Change coordinate systems without moving the light on screen.
export function followCamera(source, rotation, follow) {
  const direction = lightDirection(source, rotation);
  if (follow) direction.applyQuaternion(rotation.clone().invert());
  Object.assign(source, lightAngles(direction), { follow });
}

function lamp(color, x, y, z, shadow) {
  return {
    color,
    intensity: 100,
    ...lightAngles(new T.Vector3(x, y, z)),
    follow: false,
    ...(shadow ? { shadow: 90 } : {}),
  };
}

export const studio = {
  main: lamp("#ffeee1", -3, 4, 4, true),
  fill: lamp("#c5deff", 4, 1, 2, false),
  rim: lamp("#ffddbc", 3, 3, -3, true),
  room: { color: "#fff6ee", intensity: 100 },
};

export const looks = {
  Studio: studio,
  Soft: {
    main: {
      color: "#fff9f0",
      angle: -25,
      elevation: 27,
      shadow: 48,
      intensity: 78,
    },
    fill: { color: "#fffaff", intensity: 155 },
    rim: { intensity: 55, shadow: 40 },
    room: { intensity: 140 },
  },
  "Golden hour": {
    main: { color: "#ffbd7b", angle: 57, elevation: 12, intensity: 150 },
    fill: { color: "#abcaff", angle: -56, intensity: 90 },
    rim: { color: "#ff9854", angle: -141, intensity: 155 },
    room: { color: "#ffe3cd", intensity: 75 },
  },
  Dramatic: {
    main: {
      color: "#ffefda",
      angle: -70,
      elevation: 34,
      intensity: 142,
      shadow: 100,
    },
    fill: { intensity: 17 },
    rim: { color: "#d4e6ff", angle: 145, elevation: 15, intensity: 122 },
    room: { intensity: 26 },
  },
  Neon: {
    main: { color: "#ff69ae", angle: -53, elevation: 20, intensity: 145 },
    fill: { color: "#74dafe", angle: 55, intensity: 240 },
    rim: { color: "#997cff", angle: 166, intensity: 180 },
    room: { color: "#cdbaff", intensity: 50 },
  },
};

// Validate browser preferences independently from character saves.
export function lightSettings(input) {
  const settings = structuredClone(studio);
  for (const [name, source] of Object.entries(settings)) {
    const saved = input?.[name];
    if (typeof saved?.color === "string" && /^#[0-9a-f]{6}$/i.test(saved.color))
      source.color = saved.color;
    for (const [key, min, max] of [
      ["intensity", 0, 300],
      ["shadow", 0, 100],
      ["angle", -180, 180],
      ["elevation", -90, 90],
    ]) {
      if (key in source && Number.isFinite(saved?.[key]))
        source[key] = clamp(saved[key], min, max);
    }
    if ("follow" in source) source.follow = saved?.follow === true;
  }
  return settings;
}

export function studioLights(scene, renderer) {
  const shadows = renderer.shadowMap;
  shadows.enabled = true;
  shadows.type = T.PCFShadowMap;
  shadows.autoUpdate = false;
  const room = new T.HemisphereLight();
  const bounce = new T.DirectionalLight();
  bounce.position.set(-2, -2.6, 1.3);
  scene.add(room, bounce);
  const groundTint = new T.Color(0xe5d7d0);
  const sky = new T.Color(studio.room.color);
  const floorTint = new T.Color(0xfff2e6);
  const lamps = [];
  for (const [name, power, softness] of [
    ["main", 2.05, 3.5],
    ["rim", 2.25, 4.5],
    ["fill", 0.65, 0],
  ]) {
    const light = new T.DirectionalLight();
    scene.add(light, light.target);
    lamps.push({ name, light, power, softness });
    if (!softness) continue;
    light.castShadow = true;
    const s = light.shadow;
    s.mapSize.set(1024, 1024);
    s.normalBias = 0.0012;
    s.bias = -0.00012;
    s.radius = softness;
  }
  let previous,
    pose,
    hair,
    settings = studio;
  const rotation = new T.Quaternion(),
    direction = new T.Vector3();
  function place({ name, light }) {
    lightDirection(settings[name], rotation, direction)
      .multiplyScalar(6)
      .add(light.target.position);
    if (light.position.distanceToSquared(direction) < 1e-14) return;
    light.position.copy(direction);
    if (light.castShadow) shadows.needsUpdate = true;
  }
  function configure(next) {
    settings = next;
    room.color.set(settings.room.color);
    room.intensity = (1.25 * settings.room.intensity) / 100;
    room.groundColor.copy(groundTint);
    bounce.color.copy(floorTint);
    // Keep the original warm ground and reflected light at the default tint.
    for (const color of [room.groundColor, bounce.color])
      for (const channel of ["r", "g", "b"])
        color[channel] *= room.color[channel] / sky[channel];
    for (const lamp of lamps) {
      const { light, name, power, softness } = lamp;
      light.color.set(settings[name].color);
      light.intensity = (power * settings[name].intensity) / 100;
      if (softness) light.shadow.intensity = settings[name].shadow / 100;
      place(lamp);
    }
  }
  function sync(hero, stance) {
    if (previous === hero && stance === pose && hair === hero.salon) return;
    previous = hero;
    pose = stance;
    hair = hero.salon;
    shadows.enabled = !hero.atlas.chest || !!hero.atlas.fit?.stockings;
    for (const lamp of lamps) {
      const { light, softness } = lamp;
      light.target.position.y = hero.height * 0.5;
      light.castShadow = !!softness && shadows.enabled;
      place(lamp);
      if (!light.castShadow) continue;
      const r = hero.height * 0.66;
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
    if (!shadows.enabled) return;
    hero.scene.traverse((o) => {
      if (!o.isMesh || o.material.transparent) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
    shadows.needsUpdate = true;
  }
  sync.configure = configure;
  sync.hasShadows = () => shadows.enabled;
  sync.view = (camera) => {
    bounce.intensity =
      ((1.07 * settings.room.intensity) / 100) *
      T.MathUtils.smoothstep(camera.getWorldDirection(direction).y, 0.12, 0.85);
    if (!rotation.equals(camera.quaternion)) {
      rotation.copy(camera.quaternion);
      for (const lamp of lamps) if (settings[lamp.name].follow) place(lamp);
    }
  };
  configure(studio);
  return sync;
}
