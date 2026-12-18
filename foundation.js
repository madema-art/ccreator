// A pattern is cut on the base surface, before body volume and posing.
// Its landmarks follow each character's bust. Only the cloth allowance
// changes with cup size, never the body parameters or support force.
export function bustAnchor(idx, pos, uv, height, hip) {
  let n = 0,
    x = 0,
    y = 0;
  for (const i of idx) {
    const u = 2048 * uv[2 * i],
      v = 2048 * uv[2 * i + 1];
    if (
      Math.abs(v - 619) > 8 ||
      Math.min(Math.abs(u - 666.45), Math.abs(u - 892.2)) > 8
    )
      continue;
    x += Math.abs(pos[i * 3]) / height;
    y += pos[i * 3 + 1] / height - hip;
    n++;
  }
  return n ? [x / n, y / n] : [0.052, 0.18];
}

export function braPattern(item, [x, y], size = 0.5) {
  const string = item.id === "tieBra",
    low = item.id === "balconette",
    plunge = item.id === "pushUp",
    bare = item.id === "strapless",
    full = item.id === "supportive" || item.id === "cone";
  const ease = 0.78 + 0.44 * (item.cup ?? 0.5);
  const width = (0.041 + 0.017 * Math.min(1, size)) * ease;
  const depth = (0.036 + 0.019 * Math.min(1, size)) * ease;
  const base = y - depth * 0.79;
  const band = string ? 0.0028 : bare ? 0.034 : full ? 0.03 : 0.018;
  const strap = string ? 0.0025 : full ? 0.007 : 0.0046;
  return (side, t, z, arm) => {
    if (
      t < base - band - 0.02 ||
      t > 0.34 ||
      side > 0.158 ||
      (arm && (t < 0.226 || side > 0.111))
    )
      return 0;
    const front = z > 0.018;
    const a = (side - x) / width;
    const b = (t - y) / depth;
    const across = Math.min(1, Math.abs(a));
    const hem = base + 0.02 * Math.min(1, side / 0.115) ** 2;
    // Taper the bridge into the inner cups and continue the band under
    // the arms. Keep the string ties narrow across the back.
    const bridge = (1 - Math.min(1, side / 0.05)) ** 2;
    const top =
      hem +
      (front
        ? string
          ? 0.003
          : 0.011 + (plunge ? 0.007 : 0.017) * bridge
        : band * 0.58);
    const bottom = hem - band;
    const belt = !arm && t >= bottom && t <= top;
    const shoulder = low ? 0.084 : string ? 0.053 : 0.07;
    const start = x + width * (low ? 0.58 : string ? 0.13 : 0.38);
    const u = Math.min(1, Math.max(0, (t - y) / 0.113));
    const line = front ? start + (shoulder - start) * u : shoulder;
    const dist = Math.abs(side - line);
    const tape = !bare && t > (front ? y : hem) && dist <= strap;
    if (front && !arm) {
      const cap = string
        ? 1.13 - 1.42 * Math.abs(a - 0.16)
        : bare
          ? 0.53 - 0.28 * across ** 2
          : low
            ? 0.32 + 0.28 * a + 0.16 * a * a
            : plunge
              ? 0.64 + 0.65 * a - 0.58 * a * a
              : 0.94 + 0.38 * a - 0.39 * a * a;
      const arc = Math.sqrt(Math.max(0, 1 - a * a));
      const outer = a > 0 ? Math.max(0, a - 0.42) : 0;
      const border = Math.min(
        1 - Math.abs(a) - 0.22 * outer * Math.max(0, b),
        b + 0.94 * arc,
        cap - b,
      );
      if (item.id === "cone" && border >= 0) {
        const radius = Math.hypot(a, b);
        if (
          radius < 0.94 &&
          (Math.abs(radius * 7 - Math.round(radius * 7)) < 0.083 ||
            Math.abs(b) < 0.018)
        )
          return 2;
      }
      if (border >= 0) return border < 0.058 && !tape && !belt ? 2 : 1;
    }
    if (belt) return string || t - bottom < 0.003 || top - t < 0.002 ? 2 : 1;
    if (tape) return string || dist > strap * 0.68 ? 2 : 1;
    return 0;
  };
}
