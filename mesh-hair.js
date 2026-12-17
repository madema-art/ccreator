import { extensions, extendLash } from "./lashes.js";
import { Vector3, Box3, MathUtils } from "three";
import { shapePoint, hasFringe } from "./cut.js";

export const fineFields = {
  Brows: ["Brow length", "Brow thickness", "Brow arch", "Tail height"],
  Eyes: ["Lash length", "Lash fan"],
  "Facial hair": ["Beard length", "Beard width", "Beard projection"],
};
export function fineHairPanel(tab, { section, control }, data) {
  if (!fineFields[tab]) return;
  if (tab === "Facial hair" && ["none", "stubble"].includes(data.facialHair))
    return;
  const group = section(
    tab === "Eyes"
      ? "Eyelashes"
      : tab === "Brows"
        ? "Brow shape"
        : "Facial hair shape",
  );
  for (const k of fineFields[tab]) control(group, data.tissue, k, k);
}

// Keep a reference copy for every classic cut. Every slider change starts
// there, including undo and returning to the default settings.
function edit(hero, mesh, transform) {
  const g = mesh.geometry;
  const { position, normal } = g.attributes;
  const base = (hero.hairSources ??= new Map());
  if (!base.has(mesh))
    base.set(mesh, { position: position.clone(), normal: normal.clone() });
  const source = base.get(mesh);
  position.copyArray(source.position.array);
  normal.copyArray(source.normal.array);
  if (transform) {
    const p = new Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      transform(p, i);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
  }
  normal.needsUpdate = position.needsUpdate = true;
  g.computeBoundingSphere();
  g.computeBoundingBox();
}
export function editFacialHair(
  hero,
  { tissue = {}, portrait = {}, eyelashes },
) {
  const level = 2 * (portrait.browLevel ?? 0.5) - 1,
    fullness = 2 * (portrait.browFullness ?? 0.5) - 1;
  const gap = 2 * (portrait.browSpacing ?? 0.5) - 1;
  const value = (k) => 2 * (tissue[k] ?? 0.5) - 1;
  hero.scene.traverse((mesh) => {
    const name = mesh.material?.name;
    const tab = { Eyebrows: "Brows", Eyelashes: "Eyes", Beard: "Facial hair" }[
      name
    ];
    const extension = tab === "Eyes" && Object.hasOwn(extensions, eyelashes);
    if (
      !tab ||
      (!fineFields[tab].some(value) &&
        !(tab === "Brows" && (gap || level || fullness)) &&
        !extension)
    )
      return;
    const bounds = new Box3().setFromBufferAttribute(
      mesh.geometry.attributes.position,
    );
    const c = bounds.getCenter(new Vector3()),
      size = bounds.getSize(new Vector3());
    edit(hero, mesh, (p, i) => {
      const sign = Math.sign(p.x - c.x);
      const t = (Math.abs(p.x - c.x) / size.x) * 2;
      if (tab === "Brows") {
        const u = MathUtils.clamp((t - 0.2) / 0.8, 0, 1);
        // Shift both inner ends together and taper the shift toward the
        // temples. Follow the forehead curve as each end moves sideways.
        const shift = gap * 0.077 * (1 - 0.8 * u);
        const length = 0.18 * (u - 0.5) * value("Brow length");
        const dx = gap ? Math.max(length + shift, 0.008 - t * 0.5) : length;
        p.x += sign * size.x * dx;
        p.z -= size.x * dx * t * 0.6;
        const up = level * 0.072 * size.x;
        p.z -= up * (0.23 + 0.18 * level);
        p.y +=
          up +
          0.22 * fullness * (p.y - c.y) +
          (p.y - c.y) * 0.52 * value("Brow thickness") +
          size.y *
            (0.4 * Math.sin(Math.PI * u) * value("Brow arch") +
              0.55 * u ** 3 * value("Tail height"));
      } else if (tab === "Eyes") {
        if (extension)
          extendLash(p, mesh.geometry.attributes.uv, i, eyelashes, sign);
        const tip = MathUtils.smoothstep(p.z, bounds.min.z, bounds.max.z);
        p.z += tip * 0.003 * value("Lash length");
        p.x += sign * 0.004 * t * t * tip * value("Lash fan");
      } else {
        const end = MathUtils.smoothstep(bounds.max.y - p.y, 0, size.y);
        p.y -= size.y * 0.58 * end * value("Beard length");
        p.x += (p.x - c.x) * 0.26 * end * value("Beard width");
        p.z += size.z * 0.3 * end * value("Beard projection");
      }
    });
  });
}
export function editMeshHair(hero, head, { hair, hairDesign: d = {} }) {
  const changed = [
    "left",
    "right",
    "back",
    "crown",
    "length",
    "wave",
    "frequency",
    "volume",
  ].some((k) => (d[k] ?? 0.5) !== 0.5);
  const native = hasFringe(hair);
  const trim = native && (d.bangs ?? 1) < 0.5;
  const adjustFringe =
    native &&
    (trim ||
      ["fringeLength", "fringeWidth", "sweep", "split"].some(
        (k) => (d[k] ?? 0.5) !== 0.5,
      ));
  hero.scene.traverse((mesh) => {
    if (
      !["Hair", "Buzz cut", "Hair spikes", "Braids"].includes(
        mesh.material?.name,
      )
    )
      return;
    if (!changed && !adjustFringe && !hero.hairSources?.has(mesh)) return;
    edit(
      hero,
      mesh,
      !changed && !adjustFringe
        ? null
        : (p) => {
            p.set(
              (p.x - head.x) / head.w,
              1 + (p.y - head.top) / head.h,
              (p.z - head.z) / head.d,
            );
            const side = MathUtils.smoothstep(Math.abs(p.x), 0.45, 1);
            const tip = MathUtils.smoothstep(0.9 - p.y, 0, 1.1);
            const front = adjustFringe
              ? MathUtils.smoothstep(p.z, 0.55, 0.95) * (1 - side) * tip
              : 0;
            if (changed) shapePoint(p, d, tip, true);
            if (front) {
              const x = p.x;
              p.y +=
                front *
                (trim
                  ? Math.max(0, 0.68 - p.y)
                  : 0.9 * (0.5 - (d.fringeLength ?? 0.5)));
              if (!trim)
                p.x +=
                  front *
                  ((d.sweep ?? 0.5) -
                    0.5 +
                    0.7 * ((d.fringeWidth ?? 0.5) - 0.5) * x +
                    0.7 * ((d.split ?? 0.5) - 0.5) * Math.tanh(x * 7));
              p.z += 0.2 * (x * x - p.x * p.x) - (trim ? 0.24 * front : 0);
            }
            p.set(
              head.x + p.x * head.w,
              head.top + (p.y - 1) * head.h,
              head.z + p.z * head.d,
            );
          },
    );
  });
}
