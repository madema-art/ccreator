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
export function smileWeights(d) {
  const s = d.smile ?? 0;
  return {
    mouthSmile: s,
    jawOpen: (d.partLips ?? 0) * 0.52,
    mouthUpperUp: s * 0.23,
    eyeSquintLeft: s * 0.075,
    eyeSquintRight: s * 0.075,
    eyeBlinkLeft: 0,
    eyeBlinkRight: 0,
  };
}
export function portraitField(hero, d, json) {
  if (!d || !Object.keys(d).length) return;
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
  return sculpt(marks, d);
}

export function sculpt({ eye, lip, tip, chin, wing }, d) {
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
    neckRoll = 0,
    neckLines = 0,
    hood = 0,
    lowerLid = 0,
    bridge = 0,
    bulb = 0,
    ala = 0,
    corners = 0,
    elasticity = 0.5,
    lipPad = 0,
  } = d;
  const s = Math.max(0.72, Math.min(1.32, (eye[1] - chin[1]) / 0.082));
  const bell = (t) => Math.exp(-t * t);
  return (x, y, z, out) => {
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
