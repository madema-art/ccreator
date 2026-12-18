import * as T from "three";
import { hall } from "./runway-hall.js";
import { runwayCamera, runwayCue } from "./catwalk.js";
import { motionRig } from "./motion-rig.js";
import { motionSurface } from "./motion-surface.js";
import { simulation, walkPeriod } from "./motion-physics.js";

export function runwayRoom(scene, hero, data, options) {
  const H = hero.height;
  const hidden = scene.children.filter(
    (o) => (o.isLight || o.name === "Studio floor shadow") && o.visible,
  );
  hidden.forEach((o) => (o.visible = false));
  const stage = new T.Group(),
    travel = new T.Group(),
    home = hero.scene.parent;
  scene.add(stage, travel);
  stage.scale.setScalar(H);
  travel.add(hero.scene);
  const uniforms = {
    height: { value: H },
    beat: { value: 0 },
    level: { value: 0 },
    mark: { value: 0 },
    power: { value: 1 },
  };
  const room = new T.Mesh(
    new T.BoxGeometry(24, 24, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;void main(){ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;uniform float height,beat,level,mark,power;
   ${hall}
   void main(){gl_FragColor=vec4(runwayHall(cameraPosition/height,normalize(ray),beat,level,mark,power),1.);}`,
    }),
  );
  room.renderOrder = -10;
  stage.add(room);
  // Inset footlights and audience banks sit just off the illuminated deck.
  const lamp = new T.InstancedMesh(
    new T.SphereGeometry(0.013, 10, 6),
    new T.MeshBasicMaterial({ color: 0xffcf98 }),
    36,
  );
  const matrix = new T.Matrix4();
  for (let i = 0; i < 36; i++)
    lamp.setMatrixAt(
      i,
      matrix.makeTranslation(
        i % 2 ? 0.635 : -0.635,
        0.014,
        -0.6 - 0.18 * Math.floor(i / 2),
      ),
    );
  stage.add(lamp);
  const banks = [-1, 1].map((side) => {
    const seats = new T.InstancedMesh(
      new T.SphereGeometry(1, 12, 10),
      new T.MeshStandardMaterial({ roughness: 0.87 }),
      128,
    );
    for (let j = 0; j < 32; j++) {
      const row = j % 2,
        z = -3.56 + 0.29 * Math.floor(j / 2) + row * 0.13;
      const height = 0.308 + row * 0.097 + 0.032 * Math.sin(j * 17);
      const x = side * (1.04 + 0.34 * row);
      seats.setMatrixAt(
        j * 4,
        matrix.makeScale(0.085, 0.163, 0.102).setPosition(x, height - 0.16, z),
      );
      seats.setMatrixAt(
        j * 4 + 1,
        matrix
          .makeScale(0.056, 0.074, 0.057)
          .setPosition(x - side * 0.025, height + 0.039, z),
      );
      seats.setColorAt(
        j * 4,
        new T.Color([0x0f0915, 0x0d0b15, 0x190f1e][j % 3]),
      );
      for (let arm = 0; arm < 2; arm++) {
        const i = j * 4 + 2 + arm;
        seats.setMatrixAt(
          i,
          matrix
            .makeRotationZ(-side * 0.32)
            .scale(new T.Vector3(0.038, 0.102, 0.039))
            .setPosition(
              x - side * 0.035,
              height - 0.145,
              z + (arm ? 1 : -1) * 0.093,
            ),
        );
        seats.setColorAt(i, new T.Color(0x130e1a));
      }
      seats.setColorAt(j * 4 + 1, new T.Color(0x201223));
    }
    stage.add(seats);
    return seats;
  });
  const key = new T.DirectionalLight(0xffead9, 2);
  const rim = new T.DirectionalLight(0xe391ff, 2);
  key.position.set(-0.77, 1.32, 1.4);
  rim.position.set(0.8, 0.67, -1.06);
  stage.add(key, rim, new T.HemisphereLight(0xfff2fb, 0xe6adab, 1.18));
  hero.pose(0);
  const rig = motionRig(hero);
  let last,
    active,
    surface,
    mode,
    energy = 0.4;
  return {
    draw(beat, level, power, camera, choice, wide, seek) {
      const delta = beat - last;
      const reset = seek || choice !== mode || delta < 0 || delta > 1.25;
      energy = reset
        ? level
        : T.MathUtils.lerp(energy, level, 1 - Math.exp(-delta * 3));
      if (mode !== choice) {
        mode = choice;
        active = simulation(
          {
            ...data,
            stance: 0,
            height: H,
            energy: () => energy,
            routine: choice,
            freeChest: !!hero.suit,
            chestSupport: hero.chestSupport,
          },
          { ...options, speed: 100 },
          "Catwalk",
        );
        surface ??= motionSurface(hero, active.offsets);
      }
      if (reset) active.seek(beat / (2 * walkPeriod));
      else active.advance(delta / 2);
      last = beat;
      const cue = runwayCue(beat, energy, choice);
      // IK, contacts and secondary motion are solved in the performer's frame.
      travel.position.z = travel.rotation.y = 0;
      travel.updateMatrixWorld(true);
      rig.apply(active);
      surface.setMotion(active);
      travel.position.z = cue.z * H;
      travel.rotation.y = cue.yaw;
      const shot = runwayCamera(beat, cue, camera.aspect, wide);
      camera.position.fromArray(shot.from).multiplyScalar(H);
      camera.lookAt(new T.Vector3(...shot.to).multiplyScalar(H));
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
      uniforms.beat.value = beat;
      uniforms.mark.value = cue.z;
      uniforms.level.value = level;
      uniforms.power.value = power;
      banks[0].visible = shot.from[0] > -0.82;
      banks[1].visible = shot.from[0] < 0.82;
      key.intensity = 1.72 + 0.42 * power;
      rim.color.setHSL(0.79 + 0.19 * Math.sin(0.31 * beat), 0.83, 0.68);
      rim.intensity = (1.3 + level * 1.65) * power;
      lamp.material.color
        .setRGB(1, 0.42 + 0.28 * energy, 0.12)
        .multiplyScalar(power * (1 + 0.42 * cue.pulse));
      return cue.name;
    },
    dispose() {
      home.add(hero.scene);
      rig.reset();
      surface?.dispose();
      hero.pose(data.stance ?? 0);
      scene.remove(travel, stage);
      stage.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o.isInstancedMesh) o.dispose();
        }
      });
      hidden.forEach((o) => (o.visible = true));
    },
  };
}
