import fs from "node:fs";
import { Matrix4, Quaternion, Vector3 } from "three";
import assert from "node:assert/strict";
for (const path of process.argv.slice(2)) {
  const bytes = fs.readFileSync(path),
    len = bytes.readUInt32LE(12),
    file = JSON.parse(bytes.toString("utf8", 20, 20 + len));
  const skin = file.skins[0],
    a = file.accessors[skin.inverseBindMatrices],
    v = file.bufferViews[a.bufferView];
  const bind = new Float32Array(
    bytes.buffer,
    bytes.byteOffset + 28 + len + (v.byteOffset || 0) + (a.byteOffset || 0),
    a.count * 16,
  );
  let error = 0,
    count = 0;
  function visit(id, base) {
    const n = file.nodes[id],
      m = base
        .clone()
        .multiply(
          new Matrix4().compose(
            new Vector3(...(n.translation || [0, 0, 0])),
            new Quaternion(...(n.rotation || [0, 0, 0, 1])),
            new Vector3(1, 1, 1),
          ),
        );
    const index = skin.joints.indexOf(id);
    if (index >= 0) {
      const inverse = new Matrix4().fromArray(bind, index * 16);
      const check = m.clone().multiply(inverse);
      error = Math.max(
        error,
        ...check.elements.map((x, i) => Math.abs(x - (i % 5 === 0 ? 1 : 0))),
      );
      count++;
    }
    for (const child of n.children || []) visit(child, m);
  }
  visit(
    file.nodes.findIndex((n) => n.name === "Armature"),
    new Matrix4(),
  );
  console.log(path, count, error);
  assert.equal(count, a.count);
  assert(error < 1e-5);
}
