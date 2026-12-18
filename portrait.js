// Position anchors on the fixed head UV island, independent of age, scale,
// posture and body mass. Measurements and falloffs below are in metres.
export function faceLandmarks(mesh) {
  const { position: p, uv } = mesh.geometry.attributes,
    refs = {
      eye: [309, 211],
      lip: [240, 347],
      tip: [240, 278],
      chin: [240, 426],
      wing: [269, 290],
      brow: [309, 168],
    };
  const found = {},
    dist = {};
  for (const i of new Set(mesh.geometry.index.array)) {
    const u = 1298 - 2048 * uv.getY(i),
      v = 2048 * uv.getX(i) - 1510;
    if (u < 208 || u > 362 || v < 125 || v > 465) continue;
    for (const k in refs) {
      const d = (u - refs[k][0]) ** 2 + (v - refs[k][1]) ** 2;
      if (d < (dist[k] ?? Infinity)) {
        found[k] = [Math.abs(p.getX(i)), p.getY(i), p.getZ(i)];
        dist[k] = d;
      }
    }
  }
  return Object.keys(found).length === Object.keys(refs).length ? found : null;
}
export function headMesh(hero) {
  let mesh;
  hero.scene.traverse((o) => {
    if (o.material?.name === "Skin") mesh = o;
  });
  return mesh;
}
export const upperSmile = {
  smile: 0.63,
  partLips: 0.33,
  upperTeeth: 0.9,
  lowerTeeth: 0,
};

// Keep the tooth rows rigid. The jaw morph still drives the bite. Offset
// each row relative to the lip line only when the mouth is in use.
export function toothShow(d = {}) {
  const amount = Math.min(1, (d.smile ?? 0) + (d.partLips ?? 0));
  const upper = amount * (0.35 - (d.upperTeeth ?? 0.35)) * 0.009;
  const lower = amount * ((d.lowerTeeth ?? 0.65) - 0.65) * 0.0135;
  return { upper, lower: Math.min(lower, upper + (d.partLips ?? 0) * 0.005) };
}
export function smileWeights(d) {
  const s = d.smile ?? 0;
  return {
    mouthSmile: s,
    jawOpen: (d.partLips ?? 0) * 0.52,
    mouthUpperUp: s * (0.23 + 0.38 * ((d.upperTeeth ?? 0.35) - 0.35)),
    eyeSquintLeft: s * 0.075,
    eyeSquintRight: s * 0.075,
    eyeBlinkLeft: 0,
    eyeBlinkRight: 0,
  };
}
export function portraitField(hero, d, json, settings = {}) {
  if (
    !settings.modifiers?.["chin/chin-cleft"] &&
    (!d || !Object.keys(d).length)
  )
    return;
  d ??= {};
  const mesh = headMesh(hero);
  const marks = mesh && faceLandmarks(mesh);
  if (!marks) return;
  if ("smile" in d || "partLips" in d) {
    const weights = smileWeights(d);
    hero.scene.traverse((o) => {
      if (!o.morphTargetDictionary) return;
      for (const [key, v] of Object.entries(weights)) {
        const i = o.morphTargetDictionary[key];
        if (i != null) o.morphTargetInfluences[i] = v;
      }
    });
    const face = json.meshes[0];
    face.extras?.targetNames?.forEach((key, i) => {
      if (Object.hasOwn(weights, key)) face.weights[i] = weights[key];
    });
  }
  return sculpt(marks, d, settings);
}

export function sculpt({ eye, lip, tip, chin, wing }, d, settings = {}) {
  const {
    breadth = 0,
    softness = 0,
    lowerCheek = 0,
    cheekPad = 0,
    smile = 0,
    cheekLift = 0.5,
    fold = 0,
    jawBlend = 0,
    chinPad = 0,
    chinDrape = 0,
    chinFold = 0,
    chinCurve = 0,
    neckRoll = 0,
    neckLines = 0,
    hood = 0,
    lowerLid = 0,
    lidRoll = 0,
    lidShelf = 0,
    rimCover = 0,
    lipTaper = 0,
    bridge = 0,
    bulb = 0,
    ala = 0,
    corners = 0,
    elasticity = 0.5,
    lipPad = 0,
  } = d;
  const cleft = settings.modifiers?.["chin/chin-cleft"] ?? 0;
  // More volume below the chin fills the groove. Compensate locally,
  // leaving a lighter transition on a lean neck.
  const neckLoad = Math.max(
    0,
    Math.min(
      1,
      (settings.tissue?.["Double chin"] ?? 0.5) +
        (settings.tissue?.["Under-chin fullness"] ?? 0.5) -
        1,
    ),
  );
  const s = Math.max(0.72, Math.min(1.32, (eye[1] - chin[1]) / 0.082));
  const bell = (t) => Math.exp(-t * t);
  const ease = (t) => {
    const a = Math.max(0, Math.min(1, t));
    return a * a * (3 - 2 * a);
  };
  return (x, y, z, out, globe = false) => {
    if (
      y > eye[1] + 0.052 * s ||
      y < chin[1] - 0.103 * s ||
      Math.abs(x) > 0.118 * s ||
      z < chin[2] - 0.147 * s
    )
      return;
    const u = Math.abs(x) / s,
      side = Math.tanh(x / 0.011),
      dx = (Math.abs(x) - eye[0]) / s,
      v = (y - eye[1]) / s,
      m = (y - lip[1]) / s,
      c = (y - chin[1]) / s,
      n = (y - tip[1]) / s;
    // Translate brows, sockets, eyeballs, nose and mouth together. Taper
    // into the temples, hairline and chin so the skull stays fixed.
    if (d.featureHeight != null) {
      const mask =
        ease((0.052 - v) / 0.028) *
        ease(c / 0.022) *
        ease((0.088 - u) / 0.029) *
        ease(((z - eye[2]) / s + 0.055) / 0.033);
      out[1] += (d.featureHeight - 0.5) * 0.022 * s * mask;
    }
    const cheek = bell((u - 0.049) / 0.026) * bell((v + 0.033) / 0.024);
    const apple = bell((u - 0.041) / 0.02) * bell((v + 0.023) / 0.014);
    const jaw = bell((u - 0.046) / 0.027) * bell((c - 0.014) / 0.024);
    const nose = bell(u / 0.012) * bell(n / 0.01);
    const wingPad =
      bell((u - wing[0] / s) / 0.007) * bell((y - wing[1]) / (0.008 * s));
    const line =
      bell((u - (0.022 - 0.011 * Math.tanh((m - 0.013) / 0.014))) / 0.0048) *
      bell((m - 0.012) / 0.019);
    const smileLift = smile * (0.25 + 0.95 * cheekLift);
    const sag = softness * (1 - elasticity) + (0.5 - elasticity) * 0.6;
    const chinFront = bell(u / 0.022) * bell(c / 0.015);
    const sub = bell(u / 0.043) * bell((c + 0.028) / 0.023);
    const lipFront = bell(u / 0.022) * bell((m + 0.004) / 0.006);
    const edge = bell((u - 0.026) / 0.011) * bell(m / 0.011);
    const lids = bell(dx / 0.016);
    const upper = lids * bell((v - 0.008) / 0.0055),
      lower = lids * bell((v + 0.01) / 0.0065);
    const face = bell(((z - chin[2]) / (s * 0.071)) ** 2);
    const front = bell(((z - tip[2]) / (s * 0.053)) ** 2);
    // The eye landmark is on the lower rim, not at the pupil. Let the
    // upper fold drape over the outside third without narrowing the tear duct.
    if (
      !globe &&
      (lidRoll || lidShelf) &&
      Math.abs(dx) < 0.036 &&
      Math.abs(v) < 0.036
    ) {
      const socket = bell(((z - eye[2]) / (0.021 * s)) ** 2);
      const arc = 0.011 - 0.0025 * (dx / 0.012) ** 2;
      const fold = lidRoll * bell((dx - 0.002) / 0.014) * socket;
      const over = fold * bell((v - arc - 0.003) / 0.0036);
      const crease = fold * bell((v - arc - 0.0075) / 0.0025);
      const rim = lidShelf * socket * bell((v - 0.0004) / 0.0056);
      const ledge =
        rim * (bell((dx + 0.002) / 0.009) - 0.55 * bell((dx - 0.01) / 0.004));
      out[1] += s * (0.0023 * ledge - 0.0013 * over);
      out[2] += s * (0.0025 * over - 0.00095 * crease + 0.0013 * ledge);
    }
    if (rimCover && u < 0.039 && Math.abs(n) < 0.036) {
      // Lower the leading edge of each wing, fading out towards the septum
      // and behind the nostril to leave the base of the nose attached.
      const rim =
        bell((u - (wing[0] * 0.58) / s) / 0.007) *
        bell(n / 0.008) *
        bell((z - tip[2] + 0.01 * s) / (0.009 * s));
      out[1] -= s * 0.0048 * rimCover * rim;
      const wingLobe =
        bell((u - (0.86 * wing[0]) / s) / 0.0046) * bell((n + 0.001) / 0.0054);
      const groove =
        bell((u - (0.58 * wing[0]) / s) / 0.0026) * bell((n - 0.001) / 0.006);
      const tipLobe = bell(u / 0.0076) * bell((n + 0.0005) / 0.007);
      out[2] +=
        s *
        rimCover *
        (0.0017 * rim +
          front * (0.0041 * wingLobe + 0.005 * tipLobe - 0.0019 * groove));
      out[1] +=
        s *
        rimCover *
        front *
        (0.0006 * bell(u / 0.005) * bell((n + 0.009) / 0.004) -
          0.0042 * tipLobe);
      out[0] += s * side * rimCover * front * 0.0018 * wingLobe;
    }
    if (
      !globe &&
      (chinDrape || chinFold || chinCurve || cleft) &&
      u < 0.058 &&
      m < -0.01
    ) {
      // Follow the surface from the front of the chin around its underside.
      // The fold rises towards the cheeks and fades before the jaw angles.
      const depth = (z - chin[2]) / s;
      const mask =
        s *
        ease((-m - 0.01) / 0.01) *
        ease((0.058 - u) / 0.022) *
        ease((depth + 0.055) / 0.028) *
        ease((c + 0.044) / 0.02);
      // Widen the base while raising the sides. Limit the rise near
      // the corners of the mouth, so a strong U stays below the lips.
      const radius = (u / 0.035) ** 2;
      const rise =
        (((0.019 + 0.008 * chinCurve) * radius) / (1 + 0.25 * radius)) *
        (1 - 0.26 * chinCurve * bell(radius / 0.37));
      const arc = 0.85 * c + 0.4 * depth + 0.007 - rise;
      const pad =
        chinDrape *
        bell(u / 0.025) *
        bell((c + 0.002) / 0.017) *
        bell(depth / 0.024);
      const rim = bell((u / 0.039) ** 2);
      const fold =
        chinFold *
        (0.56 + 0.48 * neckLoad) *
        rim *
        (0.0023 * bell((arc - 0.009) / 0.009) - 0.0046 * bell(arc / 0.0046));
      const curve = chinCurve * rim * bell((arc - 0.008) / 0.014);
      const support = chinDrape * bell((c + 0.018) / 0.019) * bell(u / 0.038);
      const center =
        -cleft *
        bell(u / (cleft > 0 ? 0.005 : 0.012)) *
        bell(c / 0.013) *
        bell(depth / 0.017);
      out[1] -=
        mask * (0.005 * pad + 0.32 * fold + 0.0025 * curve * (1 - 2 * radius));
      out[2] +=
        mask *
        (0.004 * pad +
          0.9 * fold +
          0.003 * curve +
          0.004 * support +
          (cleft > 0 ? 0.005 : 0.0015) * center);
    }
    if (lipTaper) {
      const taper =
        lipTaper * front * bell((u - 0.02) / 0.009) * bell(m / 0.009);
      out[1] -= s * 0.43 * m * taper;
      out[2] -= s * 0.0013 * taper;
    }
    const roll = bell(u / 0.052) * bell((c + 0.052) / 0.031);
    const lateral =
      breadth * bell((u - 0.061) / 0.029) * bell((v + 0.03) / 0.057);
    const forward =
      (0.009 * cheekPad + 0.003 * softness) * cheek +
      0.006 * lowerCheek * jaw +
      0.005 * smileLift * apple +
      0.012 * chinPad * chinFront +
      neckRoll *
        (0.012 * sub - 0.005 * bell((c + 0.014) / 0.006) * bell(u / 0.032)) +
      0.006 * jawBlend * bell((u - 0.035) / 0.026) * bell((c + 0.006) / 0.02) +
      neckLines * 0.0024 * roll * Math.sin(310 * c - (2 * side * x) / 0.051) +
      0.0026 * hood * upper +
      0.0035 * lowerLid * lower;
    out[0] +=
      s *
      side *
      (face *
        (0.012 * lateral +
          0.007 * cheekPad * cheek +
          0.008 * lowerCheek * jaw +
          0.005 * jawBlend * jaw +
          0.001 * chinPad * chinFront +
          0.005 * neckRoll * sub) +
        front * (0.0035 * bulb * nose + 0.004 * ala * wingPad));
    out[1] +=
      s *
      (face *
        (0.008 * smileLift * cheek +
          0.002 * smileLift * apple -
          0.005 * sag * (jaw + cheek) -
          0.004 * neckRoll * sub -
          0.002 * hood * upper +
          0.001 * lowerLid * lower) +
        front * (0.004 * corners * edge - 0.001 * bulb * nose));
    out[2] +=
      s *
      (face * forward +
        front *
          (0.002 * bulb * nose +
            0.003 * ala * wingPad -
            0.0028 * bridge * bell(u / 0.009) * bell(v / 0.021) -
            0.0028 * line * fold * (0.62 + 0.38 * smile) +
            0.0025 * lipPad * lipFront));
  };
}
