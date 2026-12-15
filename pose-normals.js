import { shadeContact } from "./contact.js";
import * as T from "three";
// At a joint, rotating the rest normals alone misses the slope introduced by
// two neighboring vertices moving apart. Measure that slope on the posed surface
// and undo the normal rotation that Three will apply during skinning.
export function poseNormals(mesh, region, anchors, contact) {
  const g = mesh.geometry,
    { position, normal, skinWeight, skinIndex } = g.attributes;
  const index = g.index.array,
    active = [];
  const triangles = [];
  if (region) {
    for (let k = 0; k < index.length; k += 3) {
      if (region[index[k]] || region[index[k + 1]] || region[index[k + 2]])
        triangles.push(index[k], index[k + 1], index[k + 2]);
    }
  }
  const faces = region ? triangles : index;
  const bind = normal.clone();
  // A fold may turn inside out when both thighs rotate away from it.
  // Keep the offset on the exterior of the posed surface in that case.
  const rest = anchors && position.clone();
  if (rest) g.setAttribute("restPosition", rest);
  g.setAttribute("restNormal", bind);
  const points = [],
    groups = new Map(),
    vertices = [];
  for (const i of new Set(faces)) {
    active.push(i);
    const p = new T.Vector3().fromBufferAttribute(position, i);
    const key = p
      .toArray()
      .map((v) => Math.round(v * 1e6))
      .join("/");
    let point = groups.get(key);
    if (!point) {
      point = { i, p, n: new T.Vector3(), rotation: new T.Matrix3() };
      groups.set(key, point);
      points.push(point);
    }
    vertices[i] = point;
  }

  // Fair only the skin normals, leaving the tailored edge and its offset
  // intact. Welded vertices on either side of a UV seam share the result.
  if (region) for (const point of points) point.sum = new T.Vector3();
  const color = g.attributes.color;
  const base = contact && color.clone();
  const nearby = [];
  function updateContact() {
    shadeContact(nearby, contact.radius, contact.strength);
    for (const i of active) {
      const s = vertices[i].shade;
      if (s !== undefined)
        color.setXYZ(
          i,
          base.getX(i) * (1 - 0.93 * s),
          base.getY(i) * (1 - s),
          base.getZ(i) * (1 - s),
        );
    }
  }
  if (contact) {
    for (const point of points) {
      point.patch = contact.patches[point.i];
      if (point.patch) nearby.push(point);
    }
    updateContact();
    // Keep the neutral shadow for both export and returning to Rest.
    g.setAttribute("restColor", color.clone());
  }
  const left = new T.Vector3(),
    right = new T.Vector3(),
    rot = new T.Matrix4();
  return (amount) => {
    if (!amount) {
      normal.copyArray(bind.array);
      if (rest) position.copyArray(rest.array);
    } else {
      const matrices = mesh.skeleton.boneMatrices;
      for (const { i, p, n, rotation } of points) {
        if (anchors) p.fromArray(anchors, 4 * i);
        else p.fromBufferAttribute(position, i);
        mesh.applyBoneTransform(i, p);
        rot.elements.fill(0);
        for (let j = 0; j < 4; j++) {
          const w = skinWeight.getComponent(i, j);
          if (!w) continue;
          const offset = 16 * skinIndex.getComponent(i, j);
          for (let k = 0; k < 16; k++)
            rot.elements[k] += w * matrices[offset + k];
        }
        rotation
          .setFromMatrix4(
            rot.premultiply(mesh.bindMatrixInverse).multiply(mesh.bindMatrix),
          )
          .invert();
        n.set(0, 0, 0);
      }
      for (let i = 0; i < faces.length; i += 3) {
        const a = vertices[faces[i]],
          b = vertices[faces[i + 1]],
          c = vertices[faces[i + 2]];
        left.subVectors(b.p, a.p).cross(right.subVectors(c.p, a.p));
        a.n.add(left);
        b.n.add(left);
        c.n.add(left);
      }
      if (region) {
        for (const point of points) point.n.normalize();
        for (let pass = 0; pass < 3; pass++) {
          for (const point of points) point.sum.set(0, 0, 0);
          for (let i = 0; i < faces.length; i += 3) {
            const a = vertices[faces[i]],
              b = vertices[faces[i + 1]],
              c = vertices[faces[i + 2]];
            a.sum.add(b.n).add(c.n);
            b.sum.add(a.n).add(c.n);
            c.sum.add(a.n).add(b.n);
          }
          for (const point of points)
            point.n.lerp(point.sum.normalize(), 0.56).normalize();
        }
      }
      for (const point of points)
        point.n.applyMatrix3(point.rotation).normalize();
      for (const i of active) {
        left.fromBufferAttribute(bind, i);
        const n = vertices[i].n;
        const weight = region ? region[i] * 0.87 : 0.78;
        if (region)
          left
            .lerp(n, weight * T.MathUtils.smoothstep(left.dot(n), -0.65, 0.35))
            .normalize();
        else if (left.dot(n) > 0.1) left.lerp(n, weight).normalize();
        else if (anchors && n.lengthSq() > 0.5) left.copy(n);
        if (anchors) {
          right
            .fromArray(anchors, 4 * i)
            .addScaledVector(left, anchors[4 * i + 3]);
          position.setXYZ(i, right.x, right.y, right.z);
        }
        normal.setXYZ(i, left.x, left.y, left.z);
      }
    }
    if (contact) {
      if (amount) updateContact();
      else color.copyArray(g.attributes.restColor.array);
      color.needsUpdate = true;
    }
    if (anchors) position.needsUpdate = true;
    normal.needsUpdate = true;
  };
}
