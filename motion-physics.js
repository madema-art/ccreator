import { runwayPose } from "./catwalk.js";
import { clips, sequence } from "./pole-moves.js";
import { Vector2, Vector3, MathUtils } from "three";

// Frequency (Hz), response to acceleration, maximum travel in body heights.
// The order is shared with the displacement field in motion-surface.js.
export const regions = [
  ["Belly", 2.25, 1.1, 0.043],
  ["Chest", 2.82, 1.05, 0.035],
  ["Hips & waist", 3.2, 0.81, 0.027],
  ["Backside", 2.5, 0.95, 0.033],
  ["Thighs", 3.55, 0.88, 0.026],
  ["Upper arms", 3.9, 0.98, 0.026],
  ["Calves", 4.6, 0.62, 0.016],
  ["Back", 3.48, 0.68, 0.02],
];

export const defaults = {
  strength: 115,
  settle: 52,
  speed: 100,
  depth: 90,
  ...Object.fromEntries(regions.map(([name]) => [name, 100])),
};

const step = 1 / 180;
function pulse(time, start, length) {
  const f = (time - start) / length;
  return f <= 0 || f >= 1 ? 0 : Math.sin(Math.PI * f) ** 2;
}

// Eight beats at 112 BPM. Settle into the squat once, accent the downbeats
// and add two quicker isolations in the second half of the phrase.
function dance(time, height, stance, root, pose) {
  const beat = time * (112 / 60);
  const down = MathUtils.smootherstep(beat, 0, 1.2);
  const phase = 2 * Math.PI * (beat - 1.2);
  const double = pulse((beat - 1.2) % 8, 4, 3);
  const hit =
    Math.cos(phase) +
    double * (0.58 * Math.cos(2 * phase) - 0.42 * Math.cos(phase));
  const roll = Math.sin(phase / 2);
  const tilt = Math.sin(phase + 0.35) + 0.34 * double * Math.sin(phase * 2);
  // Leave space between the abdomen and the thighs at the low point.
  const depth = pose.depth,
    clearance = pose.clearance;
  pose.turnout = down * (0.49 + clearance * 0.46);
  pose.down = down;
  pose.pitch = down * ((0.47 - clearance * 0.115) * depth + 0.1 + 0.235 * tilt);
  pose.roll = down * 0.093 * roll;
  pose.yaw = down * 0.127 * Math.cos(phase / 2);
  pose.lean =
    down *
    (0.29 + (0.49 - clearance * 0.245) * depth + 0.038 * Math.sin(phase - 0.4));
  const drop =
    (0.196 - stance * 0.046 - clearance * 0.015) * depth +
    0.022 * hit +
    0.011 * Math.cos(phase / 4);
  root
    .set(
      0.031 * roll,
      -drop,
      -(0.139 - 0.024 * clearance) * depth - 0.017 * tilt,
    )
    .multiplyScalar(height * down);
}

// The two sides share the Backside spring for translation. Integrate the
// difference mode separately so roll, yaw and compression can move them
// in opposite directions. Gap is a shape-based estimate in body heights.
function seatPair(data, height, mass, softness, options, pose) {
  const size = data.modifiers?.["buttocks/buttocks-volume"] ?? 0;
  const fullness = MathUtils.clamp(
    0.17 +
      0.46 * mass +
      0.29 * size +
      0.23 * ((data.projection ?? 0.5) - 0.5) +
      0.2 * ((data.roundness ?? 0.5) - 0.5),
    0,
    1,
  );
  const gap = height * (0.022 - 0.0175 * fullness);
  const span = height * (0.044 + 0.033 * fullness);
  const omega = 2 * Math.PI * (3.95 - 1.45 * fullness);
  const offset = new Vector3(),
    velocity = new Vector3(),
    force = new Vector3();
  let roll = 0,
    yaw = 0,
    rollSpeed = 0,
    yawSpeed = 0;
  let lastContact = -1;
  function gain() {
    return (softness * options.strength * options.Backside) / 10000;
  }
  return {
    step(time, acceleration) {
      const dr = (pose.roll - roll) / step,
        dy = (pose.yaw - yaw) / step;
      // Load spreads tissue on landing. On recoil the center gap closes.
      force.set(
        (0.1 + 0.18 * fullness) * (acceleration.y - 0.32 * acceleration.z),
        (-span * (dr - rollSpeed)) / step,
        (span * (dy - yawSpeed)) / step,
      );
      roll = pose.roll;
      yaw = pose.yaw;
      rollSpeed = dr;
      yawSpeed = dy;
      const damping = 2 * omega * (0.46 - 0.0034 * options.settle);
      velocity
        .addScaledVector(force, step)
        .addScaledVector(offset, -step * omega ** 2)
        .multiplyScalar(1 / (1 + damping * step));
      offset.addScaledVector(velocity, step);
      const scale = gain();
      if (offset.x * scale > -gap || !scale) return 0;
      // Resolve only the inward component. The shared center of mass
      // continues along its path and the outer tissue can still oscillate.
      const speed = (-velocity.x * scale) / height;
      offset.x = -gap / scale;
      if (velocity.x < 0) velocity.x *= -0.32;
      if (speed < 0.055 || time - lastContact < 0.16) return 0;
      lastContact = time;
      return Math.min(1, speed / 0.27);
    },
    sample(out) {
      const limit = height * 0.018;
      out.copy(offset).multiplyScalar(gain());
      out.x = MathUtils.clamp(out.x, -gap, limit);
      out.y = limit * Math.tanh(out.y / limit);
      out.z = limit * Math.tanh(out.z / limit);
    },
  };
}

// Grounded knee bends, a lateral weight transfer, and a two-foot jump.
// root.y includes the free-flight segment. Feet follow only that segment.
export function drive(mode, time, height, stance, root) {
  let x = 0,
    y = 0,
    air = 0;
  if (mode === "Hop") {
    const t = time % 1.95;
    const flight = 0.29;
    air =
      t < 0.4 || t > 0.4 + flight ? 0 : 4.905 * (t - 0.4) * (0.4 + flight - t);
    // Match the vertical launch and landing speeds to the ballistic arc.
    // Hermite easing keeps acceleration finite at ground contact.
    const contact = t < 0.4 ? 0.4 - t : t - 0.4 - flight;
    const depth = t < 0.4 ? 0.041 : 0.046;
    const push = (2.3 * depth * height) / (4.905 * flight);
    if (contact >= 0 && contact < push) {
      const u = contact / push;
      y =
        -depth * u * u * (3 - 2 * u) -
        ((4.905 * flight * push) / height) * u * (1 - u) ** 2;
    } else if (contact >= push) y = -depth * pulse(contact, push - 0.21, 0.42);
  } else if (mode === "Sway") {
    const t = time % 2.45;
    const side =
      pulse(t, 0, 0.71) - pulse(t, 0.68, 0.71) + 0.48 * pulse(t, 1.36, 0.55);
    x = 0.055 * side;
    y = -(0.016 + 0.037 * stance) * Math.abs(side);
  } else {
    const t = time % 2.18;
    y =
      -0.032 * pulse(t, 0, 0.54) -
      0.041 * pulse(t, 0.55, 0.45) -
      0.022 * pulse(t, 1.02, 0.37);
    x = 0.008 * (pulse(t, 0, 0.54) - pulse(t, 0.55, 0.45));
  }
  root.set(height * x, height * y + air, -height * y * y * 8);
  return air;
}

// One left and one right step. The supporting foot sweeps back while
// the other clears the floor. Keep travel centered for the studio camera.
export const walkPeriod = 1.2;
function runway(time, height, stride, root) {
  const angle = (time * 2 * Math.PI) / walkPeriod;
  const load = Math.sin(angle),
    reach = Math.cos(angle);
  const lift = Math.cos(2 * angle);
  const width = stride.clearance;
  stride.pitch = -0.034 + 0.018 * lift;
  stride.lean = -0.024 + 0.014 * lift;
  stride.yaw = -0.183 * reach;
  stride.roll = -0.104 * load;
  stride.swing = Math.cos(angle - 0.24);
  root
    .set(
      (0.031 + 0.006 * width) * load,
      -0.023 - 0.009 * lift,
      0.006 * Math.sin(angle * 2),
    )
    .multiplyScalar(height);
  stride.steps.forEach((foot, i) => {
    const sign = i ? -1 : 1;
    const flight = Math.max(0, -sign * load) ** 2;
    foot
      .set(
        sign * (-0.032 + 0.037 * width + 0.012 * flight),
        0.045 * flight,
        sign * reach * (0.119 - 0.017 * width),
      )
      .multiplyScalar(height);
    stride.tilt[i] = flight * (0.16 - 0.19 * sign * reach);
  });
}

export function simulation(data, options, mode) {
  const { height, weight = 0.5, muscle = 0.5, stance = 0 } = data;
  const mass = MathUtils.clamp(weight / 1.8, 0, 1);
  const softness = (0.69 + 0.94 * mass) * (1.1 - 0.25 * muscle);
  const pose =
    mode === "Deep twerk"
      ? {
          down: 0,
          roll: 0,
          yaw: 0,
          lean: 0,
          pitch: 0,
          clearance: MathUtils.smoothstep(weight, 0.88, 1.65),
          turnout: 0,
          depth: options.depth / 100,
          depthSpeed: 0,
        }
      : null;
  const split = new Vector3();
  const apron = new Vector2();
  const pair = pose && seatPair(data, height, mass, softness, options, pose);
  let impact = 0;
  const root = new Vector3(),
    previous = new Vector3(),
    velocity = new Vector3();
  const delta = new Vector3(),
    acceleration = new Vector3();
  const springs = regions.map(([name, hz, response, travel]) => {
    // Unsupportive stretch fabric moves with the chest. Keep strength and
    // per-region controls in the normal signal path, including a zero setting.
    const support = name === "Chest" ? (data.chestSupport ?? 0) : 0;
    const loose =
      name === "Chest" && data.freeChest
        ? (1 - support) *
          (0.7 + 0.3 * MathUtils.clamp(data.breastSize ?? 0.5, 0, 1))
        : 0;
    return {
      name,
      omega:
        2 *
        Math.PI *
        hz *
        (1.13 - 0.27 * mass) *
        (1 - 0.18 * loose + 0.21 * support),
      response:
        response *
        (1 - 0.44 * support) *
        (name === "Belly" ? 1 + ((data.bellySize ?? 0.5) - 0.5) * 0.85 : 1),
      limit: height * travel * (1 + 0.4 * loose - 0.42 * support),
      offset: new Vector3(),
      velocity: new Vector3(),
      output: new Vector3(),
    };
  });
  const show = mode === "Catwalk" || mode === "Wide squat";
  const stride =
    show || mode === "Runway walk"
      ? {
          steps: [new Vector3(), new Vector3()],
          tilt: [0, 0],
          clearance: MathUtils.smoothstep(weight, 0.68, 1.72),
          down: 1,
        }
      : null;
  const driver = stride
    ? show
      ? (time, target) =>
          runwayPose(
            time * 2,
            height,
            stride,
            target,
            data.energy?.(time * 2) ?? 0.5,
            mode === "Wide squat" ? mode : data.routine,
            options.depth / 100,
          )
      : (time, target) => runway(time, height, stride, target)
    : typeof mode === "function"
      ? mode
      : null;
  const clip = driver ? null : clips[mode];
  const build = MathUtils.smoothstep(weight, 0.72, 1.8);
  const yAxis = new Vector3(0, 1, 0);
  let sample;
  function at(time, target) {
    if (driver) return driver(time, target);
    sample = sequence(mode, time / clip.duration, build);
    target
      .fromArray(sample.hip)
      .multiplyScalar(height)
      .applyAxisAngle(yAxis, sample.turn);
  }
  function prime(time) {
    at(time - step, previous);
    at(time, root);
    velocity.subVectors(root, previous).multiplyScalar(1 / step);
  }
  if (clip || driver) prime(0);
  let elapsed = 0,
    tick = 0,
    air = 0;
  return {
    root,
    stride,
    pose,
    split,
    apron,
    get sample() {
      return sample;
    },
    get time() {
      return tick * step;
    },
    get phase() {
      return clip || stride
        ? ((tick * step) / (clip?.duration ?? walkPeriod)) % 1
        : 0;
    },
    seek(fraction) {
      if (!clip && !driver) return;
      // Integrate a short pre-roll, so the paused secondary motion at a
      // frame is independent of the direction of the previous seek.
      const target = Math.round(
        (fraction * (clip?.duration ?? (stride ? walkPeriod : 1))) / step,
      );
      // A pose starts at rest, so an early edit must not add motion
      // from the part of a loop before playback started.
      const steps = driver ? Math.min(target, 360) : 120;
      tick = target - steps;
      elapsed = tick * step;
      prime(elapsed);
      for (const spring of springs) {
        spring.velocity.setScalar(0);
        spring.offset.setScalar(0);
      }
      this.advance((steps * step * 100) / options.speed);
    },
    get impact() {
      return impact;
    },
    offsets: springs.map((s) => s.output),
    get air() {
      return air;
    },
    // Advance at a fixed rate, even when rendering slowly or in slow motion.
    advance(seconds) {
      impact = 0;
      if (pose && seconds === 0 && pose.depth !== options.depth / 100) {
        // Scrubbing the depth while paused should move the skeleton immediately.
        // Rebase the previous sample at the same depth to avoid a kick on resume.
        pose.depth = options.depth / 100;
        pose.depthSpeed = 0;
        dance(Math.max(0, tick - 1) * step, height, stance, previous, pose);
        dance(tick * step, height, stance, root, pose);
        velocity.subVectors(root, previous).multiplyScalar(1 / step);
      }
      elapsed += (seconds * options.speed) / 100;
      while ((tick + 1) * step <= elapsed + 1e-10) {
        previous.copy(root);
        const time = ++tick * step;
        if (pose) {
          // Smooth live depth edits so dragging the slider is not an impact.
          pose.depthSpeed +=
            step *
            (100 * (options.depth / 100 - pose.depth) - 20 * pose.depthSpeed);
          pose.depth += step * pose.depthSpeed;
          dance(time, height, stance, root, pose);
        } else if (clip || driver) at(time, root);
        else air = drive(mode, time, height, stance, root);
        delta.subVectors(root, previous).multiplyScalar(1 / step);
        acceleration.subVectors(delta, velocity).multiplyScalar(1 / step);
        velocity.copy(delta);
        if (clip)
          acceleration
            .applyAxisAngle(yAxis, -sample.turn)
            .applyAxisAngle(new Vector3(0, 0, 1), -sample.roll)
            .applyAxisAngle(yAxis, -sample.yaw);
        if (pair) impact = Math.max(impact, pair.step(time, acceleration));
        for (const s of springs) {
          const damping = 2 * s.omega * (0.44 - (0.35 * options.settle) / 100);
          s.velocity
            .addScaledVector(acceleration, -step * s.response)
            .addScaledVector(s.offset, -step * s.omega ** 2)
            .multiplyScalar(1 / (1 + damping * step));
          s.offset.addScaledVector(s.velocity, step);
        }
      }
      if (pose) {
        const load = pose.down * (0.45 + 0.55 * pose.depth);
        // Hip pitch already carries the fold down and inward. Add more
        // drape on recoil, limiting the curl so the underside stays rounded.
        apron.set(
          0.06 * load - 0.024 * pose.pitch,
          MathUtils.clamp(0.098 * load - 0.076 * pose.pitch, 0, 0.08),
        );
      }
      pair?.sample(split);
      for (const s of springs) {
        const gain = (softness * options.strength * options[s.name]) / 10000;
        const length = s.offset.length();
        // Limit by length to preserve direction at a hard landing.
        s.output
          .copy(s.offset)
          .multiplyScalar(
            length
              ? (s.limit * Math.tanh((length * gain) / s.limit)) / length
              : 0,
          );
      }
    },
  };
}
