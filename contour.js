import { idleMorphs } from "./life.js";
import {
  pelvicContact,
  supportWeights,
  upperMoundSize,
} from "./pelvic-contact.js";
import {
  rearProfile,
  fineProfile,
  coveredProfile,
  monsPad,
  pubicMound,
  moundProfile,
  monsVertex,
  regionalShape,
} from "./mons.js";
import { splitSuit } from "./liquid.js";
import { poseNormals } from "./pose-normals.js";
import * as T from "three";

const smooth = (x) => T.MathUtils.smoothstep(x, 0, 1);

// At rest a thigh can touch its opposite. Use the difference between the two
// leg influences as a second lateral coordinate, independent of preview pose.
export function lateral(x, y, balance) {
  return x + 0.037 * balance * smooth((-y + 0.018) / 0.062);
}

// Keep no more than four normalized influences, as required by the rig.
export function blendWeights(a, b, t) {
  const weights = new Map();
  for (const [map, f] of [
    [a, 1 - t],
    [b, t],
  ])
    for (const [joint, w] of map)
      weights.set(joint, (weights.get(joint) || 0) + w * f);
  const list = [...weights]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 4);
  const sum = list.reduce((s, p) => s + p[1], 0);
  return list.map(([j, w]) => [j, w / sum]);
}

// Split shared edges rather than individual faces. Transition triangles at
// the perimeter must use every new midpoint too, including across UV seams.
export function subdivide(index, mid) {
  const out = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2];
    const ab = mid(a, b),
      bc = mid(b, c),
      ca = mid(c, a);
    switch ((ab >= 0 ? 1 : 0) | (bc >= 0 ? 2 : 0) | (ca >= 0 ? 4 : 0)) {
      case 0:
        out.push(a, b, c);
        break;
      case 1:
        out.push(a, ab, c, ab, b, c);
        break;
      case 2:
        out.push(b, bc, a, bc, c, a);
        break;
      case 4:
        out.push(c, ca, b, ca, a, b);
        break;
      case 3:
        out.push(ab, b, bc, a, ab, bc, a, bc, c);
        break;
      case 5:
        out.push(ca, a, ab, c, ca, ab, c, ab, b);
        break;
      case 6:
        out.push(bc, c, ca, b, bc, ca, b, ca, a);
        break;
      case 7:
        out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
  }
  return out;
}

export function refinePelvis(hero, settings, source) {
  const { idx, pos, hip } = source,
    H = hero.height;
  let mesh;
  hero.scene.traverse((o) => {
    if (o.material?.name === "Skin") mesh = o;
  });
  const original = mesh?.geometry,
    order = original?.index?.array;
  if (!order || order.length !== idx.length) return;
  const { position, uv, skinIndex, skinWeight, normal } = original.attributes;
  if (!skinIndex || !skinWeight || !mesh.skeleton) return;
  const legs = mesh.skeleton.bones.map((b) =>
    b.name === "LeftUpLeg" ? 1 : b.name === "RightUpLeg" ? -1 : 0,
  );
  const local = regionalShape(settings.tissue);
  const broad = coveredProfile(settings.tissue, source.suit?.tension);
  const fine = fineProfile(settings.tissue);
  const rear = rearProfile(settings.tissue);
  const padShape = pubicMound(
    settings.tissue,
    settings.weight,
    settings.gender,
  );
  const points = [],
    verts = [],
    seams = new Map();
  // A shared point holds geometry, while a render vertex owns its UV.
  function vertex(p, r, weights, tex) {
    const bal = weights.reduce((s, [j, w]) => s + legs[j] * w, 0);
    const key = [...r.toArray(), bal].map((v) => Math.round(v * 1e6)).join("/");
    let point = seams.get(key);
    if (!point) {
      point = {
        p,
        r,
        weights,
        x: lateral(r.x, r.y, bal),
        // Separate touching thighs without letting the stance stretch the sculpt.
        spread: 0.58 * r.x + 0.044 * bal,
        n: new T.Vector3(),
        neighbors: new Set(),
      };
      points.push(point);
      seams.set(key, point);
    }
    if (point.depth == null) {
      const chart = monsVertex(tex.x, tex.y);
      if (chart) {
        point.depth = -chart[1];
        point.across = chart[0];
      }
    }
    if (padShape)
      point.upperPad = Math.max(point.upperPad ?? 0, padShape(tex.x, tex.y));
    point.pad = Math.max(
      point.pad ?? 0,
      monsPad(tex.x, tex.y, settings.tissue, settings.gender ?? 0),
    );
    return { point, tex };
  }
  let span = 0.06;
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    if (verts[i]) continue;
    const r = new T.Vector3().fromArray(pos, 3 * idx[k]).divideScalar(H);
    r.y -= hip;
    if (Math.abs(r.x) > 0.19 || r.y < -0.159 || r.y > 0.115) continue;
    const weights = [];
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j);
      if (w > 0) weights.push([skinIndex.getComponent(i, j), w]);
    }
    verts[i] = vertex(
      new T.Vector3().fromBufferAttribute(position, i),
      r,
      weights,
      new T.Vector2().fromBufferAttribute(uv, i),
    );
    if (Math.abs(r.x) < 0.001 && r.y < -0.012 && r.y > -0.052)
      span = Math.max(span, r.z);
  }
  let count = position.count,
    index = order;
  function splitEdges(active) {
    const cache = new Map();
    index = subdivide(index, (a, b) => {
      if (!active[a] || !active[b]) return -1;
      const key = Math.min(a, b) * 1000000 + Math.max(a, b);
      if (cache.has(key)) return cache.get(key);
      const A = verts[a],
        B = verts[b],
        l = A.point,
        r = B.point;
      const id = count++;
      verts[id] = vertex(
        l.p.clone().lerp(r.p, 0.5),
        l.r.clone().lerp(r.r, 0.5),
        blendWeights(l.weights, r.weights, 0.5),
        A.tex.clone().lerp(B.tex, 0.5),
      );
      // Contact transfers leg weight to the hips. Preserve both rest-space
      // coordinates at new midpoints so the cut cannot oscillate across
      // the seam as the mesh is refined.
      if (l.fade != null) {
        const q = verts[id].point;
        q.fade = (l.fade + r.fade) / 2;
        q.x = (l.x + r.x) / 2;
        q.spread = (l.spread + r.spread) / 2;
      }
      cache.set(key, id);
      return id;
    });
  }
  for (const [width, below, above] of [
    [0.145, -0.138, 0.074],
    [0.067, -0.103, 0.018],
  ])
    splitEdges(
      verts.map(
        ({ point: { r } }) =>
          Math.abs(r.x) < width && r.y > below && r.y < above,
      ),
    );
  const faces = [];
  function collectFaces(link) {
    for (let i = 0; i < index.length; i += 3) {
      const a = verts[index[i]]?.point,
        b = verts[index[i + 1]]?.point,
        c = verts[index[i + 2]]?.point;
      if (!a || !b || !c) continue;
      faces.push([a, b, c]);
      if (!link) continue;
      a.neighbors.add(b).add(c);
      b.neighbors.add(a).add(c);
      c.neighbors.add(a).add(b);
    }
  }
  collectFaces(true);
  for (const v of points) {
    const { x, y } = v.r;
    v.fade =
      smooth((0.135 - Math.abs(x)) / 0.042) *
      smooth((y + 0.133) / 0.036) *
      smooth((0.064 - y) / 0.045);
  }
  // Fair the low-resolution crease, then sculpt in body space before cutting
  // any fabric. The coverage slider never feeds into this displacement.
  for (let pass = 0; pass < 3; pass++) {
    for (const v of points) {
      if (!v.fade || !v.neighbors.size) continue;
      const avg = new T.Vector3();
      for (const n of v.neighbors) avg.add(n.p);
      v.next = v.p
        .clone()
        .lerp(avg.divideScalar(v.neighbors.size), 0.46 * v.fade);
    }
    for (const v of points) if (v.next) v.p = v.next;
  }
  const apron = hero.apron?.apronFit ?? 0;
  const contact = pelvicContact(points, H, settings, apron);
  const hips = mesh.skeleton.bones.findIndex((b) => b.name === "Hips");
  for (const q of points) supportWeights(q, legs, hips, apron);
  for (const v of points) {
    const pad = H * v.pad;
    v.p.y -= pad * 0.9;
    v.p.z += pad * 0.16;
  }
  const project = moundProfile(verts, H, settings.tissue, settings.gender);
  const mound = [];
  for (const v of points) {
    const underside =
      smooth((0.005 - v.r.y) / 0.027) * smooth((v.r.z + 0.046) / 0.026);
    v.offset = H * v.fade * underside * project(v.spread, v.p.y / H, v.p.z / H);
    if (v.offset > 0 && v.neighbors.size) mound.push(v);
  }
  // Blend the new surface across the seam and unevenly spaced thigh loops.
  // Leave the apron and the rest of the silhouette untouched.
  for (let pass = 0; pass < 6; pass++) {
    for (const v of mound) {
      let sum = 0;
      for (const n of v.neighbors) sum += n.p.y - n.offset;
      const delta = v.p.y - sum / v.neighbors.size;
      v.blended = Math.max(
        0,
        v.offset + 0.6 * smooth(v.offset / (0.008 * H)) * (delta - v.offset),
      );
    }
    for (const v of mound) v.offset = v.blended;
  }
  for (const v of mound) v.p.y -= v.offset;
  if (padShape) {
    const pad = points.filter((v) => v.upperPad > 0 && v.neighbors.size);
    for (const v of pad) v.p.y -= H * v.upperPad;
    // Fair the broad pad before applying fine corrections to the fitted cloth.
    for (let pass = 0; pass < 4; pass++) {
      for (const v of pad) {
        const avg = new T.Vector3();
        for (const n of v.neighbors) avg.add(n.p);
        v.next = v.p
          .clone()
          .lerp(
            avg.divideScalar(v.neighbors.size),
            0.48 * smooth(v.upperPad / 0.009),
          );
      }
      for (const v of pad) v.p = v.next;
    }
  }
  if (local)
    for (const v of points) {
      if (v.depth == null) continue;
      v.p.y -= H * v.fade * local(v.spread, v.depth);
    }
  if (contact) for (const q of points) contact(q);
  const resize = upperMoundSize(settings, apron);
  if (resize) for (const q of points) resize(q, H);
  if (contact) {
    const patch = points.filter((q) => q.pressure && q.neighbors.size);
    for (let step = 0; step < 8; step++) {
      for (const q of patch) {
        const avg = new T.Vector3();
        for (const n of q.neighbors) avg.add(n.p);
        q.next = q.p
          .clone()
          .lerp(
            avg.divideScalar(q.neighbors.size),
            0.46 * smooth(q.pressure / 0.45),
          );
      }
      for (const q of patch) q.p = q.next;
    }
  }
  // Refine after the contact solve and before any garment cuts. Fabric
  // opacity, cut and shading must never change the topology or sculpt.
  splitEdges(
    verts.map(
      ({ point: q }) =>
        Math.abs(q.across) < 0.028 && q.depth > 0.032 && q.depth < 0.102,
    ),
  );
  faces.length = 0;
  collectFaces(false);
  for (const v of points) {
    if (v.depth == null || !v.fade) continue;
    if (v.depth < 0.1 && Math.abs(v.across) < 0.05) {
      const shape = fine(v.across, v.depth);
      v.p.y += H * v.fade * shape.y;
      v.p.z += H * v.fade * shape.z;
      v.recess = v.fade * shape.shade;
    }
    const profile = broad(v.spread, v.depth);
    const adjustment = rear?.(v.spread, v.depth) ?? 0;
    if (!profile && !adjustment) continue;
    const d = H * v.fade * ((profile?.lift ?? 0) + adjustment);
    const front = 1 - smooth((v.depth - 0.042) / 0.051);
    const back = smooth((v.depth - 0.121) / 0.016);
    v.p.y -= d * (1 - 0.5 * front - 0.35 * back);
    v.p.z += d * (front - 0.7 * back);
    v.contourShade = v.fade * (profile?.shade ?? 0);
  }
  const edge = new T.Vector3(),
    cross = new T.Vector3();
  for (const [a, b, c] of faces) {
    cross.subVectors(b.p, a.p).cross(edge.subVectors(c.p, a.p));
    a.n.add(cross);
    b.n.add(cross);
    c.n.add(cross);
  }
  for (const v of points) v.n.normalize();
  const geo = new T.BufferGeometry();
  for (const [key, attr] of Object.entries(original.attributes)) {
    const values = new attr.array.constructor(count * attr.itemSize);
    values.set(attr.array);
    geo.setAttribute(
      key,
      new T.BufferAttribute(values, attr.itemSize, attr.normalized),
    );
  }
  const g = geo.attributes;
  const patches =
    hero.atlas.fitted && hero.apron ? new Float32Array(count) : null;
  if (patches)
    for (const q of points)
      q.contact = hero.apron.contact(Math.abs(q.r.x), q.r.y, q.r.z);
  geo.setAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(count * 3).fill(1), 3),
  );
  mesh.material.vertexColors = true;
  let nearest = 64,
    anchor = -1;
  const region = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const v = verts[i];
    if (!v) continue;
    const { point: q, tex } = v;
    const distance = (tex.x * 2048 - 779.33) ** 2 + (tex.y * 2048 - 1216) ** 2;
    if (distance < nearest) {
      nearest = distance;
      anchor = i;
    }
    if (patches) {
      const { x, y, z } = q.r;
      patches[i] =
        smooth((z - 0.018) / 0.04) *
        q.fade *
        (smooth((y + 0.046) / 0.03) * 2 - 1);
    }
    if (q.contact)
      g.color.setXYZ(i, 1 - q.contact * 0.92, 1 - q.contact, 1 - q.contact);
    if (q.recess) {
      const light = 1 - q.recess;
      g.color.setXYZ(
        i,
        light * g.color.getX(i),
        light * g.color.getY(i),
        light * g.color.getZ(i),
      );
    }
    region[i] = q.fade;
    const n =
      i >= position.count
        ? q.n
        : new T.Vector3()
            .fromBufferAttribute(normal, i)
            .lerp(q.n, q.fade)
            .normalize();
    g.position.setXYZ(i, q.p.x, q.p.y, q.p.z);
    g.normal.setXYZ(i, n.x, n.y, n.z);
    if (i >= position.count) g.uv.setXY(i, tex.x, tex.y);
    else if (!q.rebound) continue;
    for (let j = 0; j < 4; j++) {
      g.skinIndex.setComponent(i, j, q.weights[j]?.[0] ?? 0);
      g.skinWeight.setComponent(i, j, q.weights[j]?.[1] ?? 0);
    }
  }
  geo.setIndex(index);
  // Added vertices are below the head. Carry active expression deltas
  // across the topology change and leave the new vertices at rest.
  if (original.morphAttributes.position && mesh.morphTargetInfluences) {
    const idle = idleMorphs.map((k) => mesh.morphTargetDictionary[k]);
    const active = mesh.morphTargetInfluences.flatMap((v, i) =>
      v || idle.includes(i) ? [i] : [],
    );
    geo.morphTargetsRelative = original.morphTargetsRelative;
    if (active.length)
      for (const [k, targets] of Object.entries(original.morphAttributes)) {
        geo.morphAttributes[k] = active.map((i) => {
          const src = targets[i],
            a = new Float32Array(count * src.itemSize);
          a.set(src.array);
          const attr = new T.BufferAttribute(a, src.itemSize);
          attr.name = src.name;
          return attr;
        });
      }
    mesh.morphTargetInfluences = active.map(
      (i) => mesh.morphTargetInfluences[i],
    );
    mesh.morphTargetDictionary = Object.fromEntries(
      Object.entries(mesh.morphTargetDictionary)
        .filter(([, i]) => active.includes(i))
        .map(([key, i]) => [key, active.indexOf(i)]),
    );
  }
  mesh.geometry = geo;
  original.dispose();
  const panels =
    source.suit &&
    splitSuit(mesh, H, blendWeights, source.suit.cut, source.suit.feet);
  // Resolve the landmark after skinning so stance and heels move the focus too.
  if (anchor >= 0)
    hero.moundTarget = () =>
      mesh.localToWorld(mesh.getVertexPosition(anchor, new T.Vector3()));
  hero.refinedSkin = geo;
  if (hero.atlas.fitted)
    hero.poseSkin = poseNormals(
      mesh,
      region,
      null,
      patches && {
        patches,
        radius: H * 0.032,
        strength: 0.72 * hero.apron.apronFit,
      },
    );
  return { mesh, points, faces, span, panels };
}
