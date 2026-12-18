import { Vector3 } from "three";
// A coarse network in bind space. Each node follows its region's inertial
// target. Structural constraints share strain between neighboring regions.
// Order matches motion-physics.regions and the GPU displacement field.
const centers = [
  [0, 0.55, 0.1],
  [0, 0.72, 0.09],
  [0, 0.55, 0],
  [0, 0.46, -0.09],
  [0, 0.35, 0.02],
  [0.19, 0.69, 0],
  [0, 0.16, 0],
  [0, 0.69, -0.06],
];
const links = [
  [0, 1],
  [0, 2],
  [2, 3],
  [2, 4],
  [3, 4],
  [1, 5],
  [4, 6],
  [1, 7],
  [7, 2],
  [3, 7],
];
const mobility = [1, 0.82, 0.52, 0.76, 0.56, 0.47, 0.35, 0.4];
export function cage(height) {
  const rest = centers.map((p) => new Vector3(...p).multiplyScalar(height));
  const pos = rest.map((p) => p.clone()),
    v = rest.map(() => new Vector3()),
    output = v.map((p) => p.clone());
  const edges = links.map(([a, b]) => ({
    a,
    b,
    length: rest[a].distanceTo(rest[b]),
    lambda: 0,
  }));
  const old = rest.map((p) => p.clone()),
    axis = new Vector3(),
    dt = 1 / 120;
  let remainder = 0;
  return function solve(input, delta, gravity, s, mass) {
    const softness = (1 - s.firmness * 0.008) * (0.38 + 0.8 * mass);
    const inertia = 0.55 + s.density * 0.009;
    const alpha = (0.00014 * softness) / (dt * dt);
    remainder += Math.min(0.1, Math.max(0, delta));
    while (remainder >= dt) {
      remainder -= dt;
      for (let i = 0; i < 8; i++) {
        old[i].copy(pos[i]);
        const strength = mobility[i] * softness;
        const force = axis
          .copy(rest[i])
          .add(input[i])
          .addScaledVector(
            gravity,
            (0.009 * height * strength * s.gravity) / 100,
          )
          .sub(pos[i]);
        const k = 2200 / (inertia * (0.5 + strength));
        v[i]
          .addScaledVector(force, k * dt)
          .multiplyScalar(Math.exp(-dt * (13 + s.damping * 0.48)));
        pos[i].addScaledVector(v[i], dt);
      }
      for (const e of edges) e.lambda = 0;
      for (let j = 0; j < 4; j++)
        for (const e of edges) {
          const { a, b, length } = e;
          axis.subVectors(pos[a], pos[b]);
          const distance = axis.length();
          if (distance < 1e-8) continue;
          const lambda =
            (-(distance - length) - alpha * e.lambda) /
            (mobility[a] + mobility[b] + alpha);
          e.lambda += lambda;
          pos[a].addScaledVector(axis, (lambda * mobility[a]) / distance);
          pos[b].addScaledVector(axis, (-lambda * mobility[b]) / distance);
        }
      for (let i = 0; i < 8; i++)
        v[i].subVectors(pos[i], old[i]).divideScalar(dt);
    }
    for (let i = 0; i < 8; i++)
      output[i].subVectors(pos[i], rest[i]).clampLength(0, 0.05 * height);
    return output;
  };
}
export function tissueDriver(hero, uniforms) {
  const solve = cage(hero.height),
    initial = uniforms.compliance?.value ?? 0.5;
  const g = new Vector3();
  return (s, dt, base) => {
    if (uniforms.compliance)
      uniforms.compliance.value = s
        ? Math.min(1, initial * 0.65 + 0.35 * (1 - s.firmness / 100))
        : initial;
    if (!s) {
      uniforms.inertia.value = base;
      return;
    }
    g.set(0, -1, 0);
    if (uniforms.pelvisUp) {
      const up = uniforms.pelvisUp.value,
        across = uniforms.pelvisAcross.value;
      g.crossVectors(across, up);
      g.set(-across.y, -up.y, -g.y);
    }
    // Standing gravity is already in the fitted mesh.
    g.y += 1;
    // Still previews must converge without relying on the idle render loop.
    const samples = s.still ? 6 : 1;
    for (let i = 0; i < samples; i++)
      uniforms.inertia.value = solve(
        base,
        s.still ? 0.1 : dt,
        g,
        s,
        hero.bodyMass ?? 0.5,
      );
  };
}
