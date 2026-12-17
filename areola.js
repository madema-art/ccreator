import { Vector3 } from "three";

export const defaults = {
  horizontal: 0.5,
  vertical: 0.5,
  size: 0.45,
  shape: 0.5,
  angle: 0.5,
  strength: 0.72,
  softness: 0.48,
  balance: 0.5,
};
export const styles = {
  Compact: { size: 0.24, shape: 0.5, softness: 0.3 },
  Round: { size: 0.45, shape: 0.5, softness: 0.48 },
  Oval: { size: 0.5, shape: 0.77, softness: 0.42 },
  Wide: { size: 0.66, shape: 0.27, softness: 0.4 },
  Diffuse: { size: 0.73, shape: 0.5, softness: 0.9 },
};

// These centers are the two dense rings in the MakeHuman 2048 UV atlas.
// Estimate the surface derivatives on a surrounding annulus after sculpting.
// A round patch should stay round even if the UV island stretches or shears.
export function chestFrames({ position, uv }) {
  return [666.45, 892.2].map((x, index) => {
    const y = 619,
      side = index ? 1 : -1;
    const sum = new Vector3(),
      du = new Vector3(),
      dv = new Vector3(),
      point = new Vector3();
    let n = 0,
      u = 0,
      v = 0,
      uu = 0,
      vv = 0,
      cross = 0;
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i) * 2048 - x,
        b = uv.getY(i) * 2048 - y;
      const r = a * a + b * b;
      if (r < 100 || r > 625) continue;
      point.fromBufferAttribute(position, i);
      sum.add(point);
      du.addScaledVector(point, a);
      dv.addScaledVector(point, b);
      n++;
      u += a;
      v += b;
      uu += a * a;
      vv += b * b;
      cross += a * b;
    }
    const fallback = { x, y, side, scaleX: 1, scaleY: 1, shear: 0 };
    if (n < 6) return fallback;
    uu -= (u * u) / n;
    vv -= (v * v) / n;
    cross -= (u * v) / n;
    du.addScaledVector(sum, -u / n);
    dv.addScaledVector(sum, -v / n);
    const determinant = uu * vv - cross * cross;
    if (determinant < 1e-6) return fallback;
    // Millimetres per atlas pixel along the tangent and bitangent.
    const U = du
      .clone()
      .multiplyScalar(vv)
      .addScaledVector(dv, -cross)
      .multiplyScalar(1000 / determinant);
    const V = dv
      .multiplyScalar(uu)
      .addScaledVector(du, -cross)
      .multiplyScalar(1000 / determinant);
    const sx = U.length(),
      skew = V.dot(U.normalize()),
      sy = V.addScaledVector(U, -skew).length();
    if (!(sx > 0 && sy > 0)) return fallback;
    // Retain some growth with body size, but cap distortion on extreme builds.
    const growth = Math.pow(sx * sy, 0.19);
    const scaleX = Math.min(1.4, Math.max(0.48, growth / sx));
    const scaleY = Math.min(1.4, Math.max(0.48, growth / sy));
    const shear = Math.max(-0.5, Math.min(0.5, -skew / sx)) * scaleY;
    return { x, y, side, scaleX, scaleY, shear };
  });
}

// Use the same paint operation for the material and the two diagram
// swatches in the editor. The swatches are independent of chest position.
export function paintAreolas(ctx, frames, options, gender = 0, units) {
  const { size, shape, angle, strength, softness, balance, color } = {
    ...defaults,
    ...options,
  };
  if (!strength || !size) return;
  for (const { x, y, side, scaleX, scaleY, shear } of frames) {
    ctx.save();
    ctx.scale(
      ctx.canvas.width / (units ?? 2048),
      units ? ctx.canvas.width / units : ctx.canvas.height / 2048,
    );
    ctx.translate(x, y);
    ctx.transform(scaleX, 0, shear, scaleY, 0, 0);
    ctx.rotate(side * (angle - 0.5) * Math.PI);
    const radius =
      40 *
      size ** 0.98 *
      1.15 *
      (1 + side * (balance - 0.5) * 0.65) *
      (1 - 0.32 * Math.min(1, Math.max(0, gender)));
    const aspect = 1.72 ** (2 * shape - 1);
    ctx.scale(radius / aspect, radius * aspect);
    // Automatic pigment blends with the current skin tone. A custom color
    // replaces that blend while retaining control of intensity and falloff.
    const pigment = color || "#ad5c65";
    ctx.globalCompositeOperation = color ? "source-over" : "multiply";
    ctx.globalAlpha = strength;
    const edge = 0.98 - 0.75 * softness;
    // At full strength the selected pigment reaches the chosen color.
    // Edge softness controls the feather, independently of the radius.
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, pigment);
    gradient.addColorStop(0.15, pigment);
    gradient.addColorStop(edge, pigment + "e0");
    gradient.addColorStop((edge + 1) * 0.5, pigment + "7a");
    gradient.addColorStop(1, pigment + "00");
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
}
