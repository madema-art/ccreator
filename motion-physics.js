import { Vector3, MathUtils } from "three";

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
  ...Object.fromEntries(regions.map(([name]) => [name, 100])),
};

const step = 1 / 180;
function pulse(time, start, length) {
  const f = (time - start) / length;
  return f <= 0 || f >= 1 ? 0 : Math.sin(Math.PI * f) ** 2;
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

export function simulation(
  { height, weight = 0.5, muscle = 0.5, stance = 0 },
  options,
  mode,
) {
  const mass = MathUtils.clamp(weight / 1.8, 0, 1);
  const softness = (0.69 + 0.94 * mass) * (1.1 - 0.25 * muscle);
  const root = new Vector3(),
    previous = new Vector3(),
    velocity = new Vector3();
  const delta = new Vector3(),
    acceleration = new Vector3();
  const springs = regions.map(([name, hz, response, travel]) => ({
    name,
    omega: 2 * Math.PI * hz * (1.13 - 0.27 * mass),
    response,
    limit: height * travel,
    offset: new Vector3(),
    velocity: new Vector3(),
    output: new Vector3(),
  }));
  let elapsed = 0,
    tick = 0,
    air = 0;
  return {
    root,
    offsets: springs.map((s) => s.output),
    get air() {
      return air;
    },
    // Advance at a fixed rate, even when rendering slowly or in slow motion.
    advance(seconds) {
      elapsed += (seconds * options.speed) / 100;
      while ((tick + 1) * step <= elapsed + 1e-10) {
        previous.copy(root);
        air = drive(mode, ++tick * step, height, stance, root);
        delta.subVectors(root, previous).multiplyScalar(1 / step);
        acceleration.subVectors(delta, velocity).multiplyScalar(1 / step);
        velocity.copy(delta);
        for (const s of springs) {
          const damping = 2 * s.omega * (0.44 - (0.35 * options.settle) / 100);
          s.velocity
            .addScaledVector(acceleration, -step * s.response)
            .addScaledVector(s.offset, -step * s.omega ** 2)
            .multiplyScalar(1 / (1 + damping * step));
          s.offset.addScaledVector(s.velocity, step);
        }
      }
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
