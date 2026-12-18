import { Matrix4, Vector3, Quaternion } from "three";
// Centers, falloff radii and signed displacements in thousandths of stature.
// Pairs mirror across the sagittal plane. Multiple lobes form folds and creases.
export const anatomy = {
  Shoulders: {
    "Shoulder width": [],
    "Shoulder height": [],
    "Shoulder slope": [],
    "Upper frame width": [],
    "Deltoid fullness": [[112, 785, 9, 43, 45, 65, 19, 6, 1]],
    "Clavicle relief": [[53, 798, 47, 50, 10, 37, 0, 2, 7]],
  },
  Breasts: {
    Sag: [[46, 715, 90, 54, 56, 85, 0, -36, 3]],
    "Upper fullness": [[44, 751, 90, 49, 32, 69, 0, 2, 21]],
    "Lower fullness": [[44, 697, 90, 48, 29, 65, 0, -4, 20]],
    Projection: [[44, 721, 106, 54, 55, 72, 0, 0, 36]],
    "Base width": [[78, 723, 66, 35, 53, 62, 17, 0, 0]],
    Roundness: [
      [45, 723, 97, 34, 39, 63, 0, 0, 19],
      [43, 721, 66, 58, 61, 55, 0, 0, -6],
    ],
    Orientation: [[50, 722, 115, 37, 37, 46, 14, 8, 0]],
    Asymmetry: [[45, 723, 92, 44, 51, 62, 0, -9, 18, 1]],
  },
  "Jawline & neck": {
    "Jowl fullness": [[30, 883, 59, 16, 21, 26, 8, -3, 6]],
    "Jowl sag": [[30, 883, 59, 18, 19, 30, 2, -13, 0]],
    "Jawline definition": [
      [25, 878, 52, 20, 13, 28, 5, 1, 4],
      [25, 864, 44, 24, 13, 28, -4, 0, -6],
    ],
    "Under-chin fullness": [[0, 860, 54, 31, 22, 33, 0, -6, 13]],
    "Double chin": [[0, 851, 37, 41, 33, 44, 7, -8, 25]],
    "Chin overhang": [[0, 857, 58, 33, 25, 24, 0, -15, 9]],
    "Neck circumference": [
      [26, 842, 12, 23, 43, 64, 12, 0, 0],
      [0, 839, 36, 48, 40, 32, 0, 0, 12],
      [0, 839, -22, 44, 41, 30, 0, 0, -11],
    ],
    "Neck folds": [
      [0, 830, 41, 52, 9, 39, 3, 0, 7],
      [0, 840, 40, 52, 6, 38, -2, 0, -4],
    ],
    "Skin laxity": [[0, 873, 53, 43, 51, 36, 3, -15, 4]],
    "Cheek fullness": [[29, 911, 68, 19, 21, 24, 6, 0, 7]],
  },
  Chin: {
    // A single pad crosses the midline. Paired peaks leave a false cleft.
    "Chin roundness": [[0, 874, 76, 18, 15, 24, 5, -3, 4]],
    "Chin point": [[0, 868, 78, 14, 14, 21, 0, -8, 6]],
    "Vertical position": [[0, 876, 74, 33, 20, 33, 0, 10, 0]],
    "Chin crease": [[0, 883, 81, 18, 5, 17, 0, 0, -4]],
    "Chin asymmetry": [[0, 874, 78, 30, 18, 28, 8, 0, 0, 2]],
  },
  "Neck & upper back": {
    "Dorsocervical pad": [[0, 803, -34, 54, 49, 47, 0, 7, -34]],
    "Supraclavicular pads": [[47, 813, 12, 35, 28, 43, 4, 15, 5]],
    "Shoulder padding": [[84, 800, 7, 49, 34, 64, 6, 16, 0]],
    "Front armpit": [[87, 758, 48, 27, 40, 43, 6, -5, 16]],
    "Underarm folds": [
      [91, 738, 11, 31, 22, 53, 13, -6, 0],
      [93, 717, 8, 22, 10, 52, -5, 0, 0],
    ],
    "Upper back rolls": [
      [58, 737, -55, 60, 32, 57, 9, -5, -22],
      [59, 706, -57, 59, 13, 47, -3, 0, 6],
    ],
    "Bra-line fold": [
      [68, 680, -43, 54, 25, 51, 11, -4, -15],
      [66, 698, -44, 56, 9, 61, -5, 0, 7],
    ],
    "Lower back rolls": [
      [58, 637, -43, 58, 37, 58, 14, -5, -26],
      [60, 590, -52, 50, 11, 52, -5, 0, 6],
    ],
  },
  "Abdomen & pelvis": {
    "Upper abdomen": [[0, 649, 88, 105, 54, 82, 0, 0, 39]],
    "Lower abdomen": [[0, 561, 89, 106, 55, 77, 0, -6, 46]],
    "Deep projection": [[0, 613, 65, 117, 114, 93, 0, 0, 55]],
    "Surface softness": [[51, 591, 74, 69, 93, 57, 11, -11, 18]],
    Flanks: [[84, 605, 0, 50, 87, 82, 26, 0, 0]],
    "Love handles": [[98, 556, -8, 50, 38, 95, 31, -8, 0]],
    "Abdominal folds": [
      [0, 598, 79, 119, 15, 78, 0, 1, -12],
      [0, 618, 80, 121, 24, 76, 0, -5, 17],
    ],
    "Abdominal apron": [[0, 553, 89, 117, 65, 77, 0, -38, 29]],
    "Belly overhang": [
      [0, 539, 104, 101, 54, 58, 0, -24, 28],
      [0, 501, 65, 98, 25, 50, 0, 0, -6],
    ],
    "Pelvic softness": [[44, 498, 48, 70, 51, 58, 9, 0, 20]],
    "Mons fullness": [[0, 489, 55, 43, 31, 48, 0, -4, 14]],
    "Mons width": [[24, 492, 62, 21, 33, 45, 8, 0, 4]],
    "Mons projection": [[0, 490, 68, 30, 28, 40, 0, 0, 14]],
  },
  "Lower back & sacrum": {
    "Back waist fullness": [[63, 592, -48, 70, 56, 65, 13, -7, -36]],
    "Back roll drop": [[56, 653, -58, 72, 105, 64, 0, -16, 0]],
    "Lumbar curve": [[0, 610, -38, 89, 66, 63, 0, 0, 22]],
    "Sacral definition": [[0, 551, -51, 19, 55, 43, 0, 0, 10]],
    "Tailbone prominence": [[0, 527, -61, 18, 24, 39, 0, 0, -12]],
    "Venus dimples": [[26, 551, -58, 10, 10, 38, 0, 0, 7]],
    "Hip landmarks": [[70, 554, 44, 26, 23, 53, 7, 4, 10]],
    "Lumbar pads": [[33, 585, -50, 54, 48, 57, 4, 0, -20]],
    "Upper glutes": [[54, 511, -64, 58, 39, 53, 6, 3, -24]],
    "Hip crease": [[87, 531, 5, 32, 13, 105, -11, 0, 0]],
  },
  "Arms & hands": {
    "Upper arm fat": [[154, 727, 8, 50, 56, 61, 16, -10, 6]],
    "Triceps hang": [[133, 718, -7, 47, 51, 37, -9, -23, -8]],
    "Elbow pads": [[192, 680, 3, 38, 37, 40, 6, -5, -12]],
    "Wrist fullness": [[265, 604, 94, 29, 29, 31, 8, 2, -4]],
    "Hand fullness": [[279, 581, 119, 30, 29, 34, 8, 5, 2]],
    "Finger fullness": [[298, 553, 155, 36, 27, 39, 6, 4, 4]],
  },
  "Legs & feet": {
    Saddlebags: [[104, 458, 5, 50, 70, 90, 29, -7, 0]],
    "Upper inner thighs": [[18, 422, 24, 29, 54, 63, -12, -7, 9]],
    "Inner thigh crease": [[28, 457, 47, 28, 14, 60, 3, 0, -10]],
    "Inner knee pads": [[59, 291, 26, 28, 47, 62, -13, 0, 3]],
    "Calf fullness": [[91, 208, -1, 50, 73, 54, 7, 0, -22]],
    "Ankle fullness": [[101, 66, 7, 47, 45, 42, 9, 1, -5]],
  },
  "Soft tissue": { Gravity: [], Firmness: [], "Fold definition": [] },
  Nose: { "Nose asymmetry": [[0, 916, 97, 15, 21, 15, 6, 0, 0, 2]] },
  Mouth: { "Lip asymmetry": [[13, 893, 83, 14, 12, 21, 0, 5, 0, 1]] },
};
export const fatGroups = [
  "Soft tissue",
  "Neck & upper back",
  "Abdomen & pelvis",
  "Lower back & sacrum",
  "Arms & hands",
  "Legs & feet",
  "Jawline & neck",
];
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export function deformation(values = {}, age = 0) {
  const signed = (k) => (values[k] ?? 0.5) * 2 - 1;
  const gravity = signed("Gravity"),
    firm = signed("Firmness"),
    fold = signed("Fold definition");
  const fields = [];
  for (const [group, parts] of Object.entries(anatomy))
    for (const [label, lobes] of Object.entries(parts)) {
      let scale = signed(label);
      if (!scale) continue;
      const softRoll =
        /^(Underarm folds|Upper back rolls|Lower back rolls|Bra-line fold|Love handles|Back waist fullness|Lumbar pads|Abdominal folds)$/.test(
          label,
        );
      const deposit =
        softRoll ||
        ["Upper glutes", "Flanks", "Back roll drop"].includes(label);
      if (!softRoll && /fold|roll|crease/i.test(label)) scale *= 1 + 0.5 * fold;
      for (const [x, y, z, w, h, d, dx, dy, dz, mode] of lobes) {
        const hang = dy < 0 ? 1 + gravity * 0.45 - firm * 0.34 : 1;
        // Broad pads carry the volume. The narrow valley is supplied
        // once by torsoFolds, not again at every negative lobe. Widen
        // loaded tissue toward the waist and move its centre downward.
        const hollow = softRoll && h <= 15;
        const load = deposit && !hollow ? Math.max(0, scale) : 0;
        const fall = (1 + 0.48 * gravity - 0.36 * firm) * load;
        const power = scale * (hollow ? 0.28 : 1);
        fields.push({
          x,
          y: y - 5 * fall,
          z,
          w: w * (1 + 0.23 * load),
          h: deposit ? Math.max(26, h * (1.15 + 0.55 * load)) : h,
          deposit,
          mirrorRadius:
            group === "Jawline & neck" && x > 0 ? 12 : deposit ? 30 : 0,
          d: d * (1 + 0.36 * load),
          dx: dx * power,
          dy: dy * power * hang - 1.4 * fall,
          dz: dz * power,
          mode,
        });
      }
    }
  // Carry primary tissue settings through unpainted regions too.
  if (gravity || firm || age)
    fields.push({
      x: 0,
      y: 639,
      z: 65,
      w: 130,
      h: 158,
      d: 83,
      dx: 0,
      dy: -19 * gravity + 11 * firm - 6 * age,
      dz: -9 * firm,
    });
  if (fold)
    fields.push({
      x: 0,
      y: 595,
      z: 85,
      w: 115,
      h: 18,
      d: 72,
      dx: 0,
      dy: 0,
      dz: -9 * fold,
    });
  const width = signed("Shoulder width"),
    height = signed("Shoulder height"),
    slope = signed("Shoulder slope"),
    frame = signed("Upper frame width");
  const rigged = !!(width || height || slope || frame);
  function shoulder(x, y) {
    const a = Math.abs(x),
      blend =
        smooth((a - 18) / 100) * smooth((y - 640) / 115) +
        smooth((a - 118) / 88) * (1 - smooth((y - 640) / 115));
    return [
      Math.sign(x) *
        (width * 44 * blend +
          frame * 25 * smooth((a - 20) / 93) * smooth((y - 535) / 154)),
      height * 25 * blend - slope * 24 * blend * smooth((a - 25) / 107),
    ];
  }
  return {
    rigged,
    active: rigged || !!fields.length,
    shoulder,
    apply(u, t, v, h, out) {
      const x = Math.abs(u) * 1000,
        y = t * 1000,
        z = v * 1000,
        sign = Math.sign(u);
      let dx = 0,
        dy = 0,
        dz = 0;
      if (rigged) [dx, dy] = shoulder(u * 1000, y);
      let padX = 0,
        padY = 0,
        padZ = 0;
      for (const f of fields) {
        const ny = (y - f.y) / f.h;
        if (Math.abs(ny) >= 3) continue;
        // Let the mirrored jowls and back rolls meet with a smooth tangent.
        const radius = f.mirrorRadius;
        const radial =
          x < radius ? (x * x * (2 * radius - x)) / (radius * radius) : x;
        const nx = (radial - f.x) / f.w,
          nz = (z - f.z) / f.d;
        const r = ny * ny + nx * nx + nz * nz;
        if (r > 8) continue;
        const amount =
          Math.exp(-r) *
          smooth(8 - r) *
          (f.mode === 1 ? sign * smooth(x / 12) : 1);
        if (f.deposit) {
          padX += amount * f.dx;
          padY += amount * f.dy;
          padZ += amount * f.dz;
          continue;
        }
        dx += amount * f.dx * (f.mode === 2 ? 1 : sign * smooth(x / 16));
        dy += amount * f.dy;
        dz += amount * f.dz;
      }
      // Share the load when pads overlap. Limit the vertical gradient
      // before adjacent rows cross, letting the volume spread sideways.
      dx += sign * smooth(x / 73) * 48 * Math.tanh(padX / 48);
      // Ease pressure into the upper seat instead of carrying the entire
      // lumbar displacement to the gluteal crease.
      const seat = smooth((575 - y) / 120) * smooth((-z + 18) / 70);
      dy += (1 - 0.56 * seat) * 22 * Math.tanh(padY / 22);
      dz += 68 * Math.tanh(padZ / 68);
      out[0] += (h * dx) / 1000;
      out[1] += (h * dy) / 1000;
      out[2] += (h * dz) / 1000;
    },
  };
}
// Transfer the displaced rest pose to local joint translations and inverse binds.
export function refitRig(hero, json, bin, shape, posture) {
  const h = hero.height / 1000,
    skin = json.skins[0],
    a = json.accessors[skin.inverseBindMatrices],
    v = json.bufferViews[a.bufferView];
  const binds = new Float32Array(
    hero.glb.buffer,
    hero.glb.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0),
    16 * a.count,
  );
  const revised = new Map();
  function visit(id, parent, updated, arm = false) {
    const n = json.nodes[id],
      q = new Quaternion(...(n.rotation || [0, 0, 0, 1])),
      p = new Vector3(...(n.translation || [0, 0, 0]));
    const world = parent
      .clone()
      .multiply(new Matrix4().compose(p, q, new Vector3(1, 1, 1)));
    const target = world.clone();
    arm = arm || /Shoulder$/.test(n.name);
    if (arm && shape.rigged) {
      const [dx, dy] = shape.shoulder(
        world.elements[12] / h,
        world.elements[13] / h,
      );
      target.elements[12] += dx * h;
      target.elements[13] += dy * h;
    }
    if (posture) {
      const [dy, dz] = posture(world.elements[13]);
      target.elements[13] += dy;
      target.elements[14] += dz;
    }
    if (arm || posture) {
      const local = updated.clone().invert().multiply(target);
      n.translation = new Vector3().setFromMatrixPosition(local).toArray();
      revised.set(n.name, n.translation);
      const index = skin.joints.indexOf(id);
      if (index >= 0)
        target
          .clone()
          .invert()
          .toArray(binds, index * 16);
    }
    for (const child of n.children || []) visit(child, world, target, arm);
  }
  visit(
    json.nodes.findIndex((n) => n.name === "Armature"),
    new Matrix4(),
    new Matrix4(),
  );
  hero.scene.traverse((o) => {
    if (o.isBone && revised.has(o.name))
      o.position.fromArray(revised.get(o.name));
  });
  hero.scene.updateMatrixWorld(true);
  const seen = new Set();
  hero.scene.traverse((o) => {
    if (o.skeleton && !seen.has(o.skeleton)) {
      seen.add(o.skeleton);
      o.skeleton.calculateInverses();
    }
  });
}
