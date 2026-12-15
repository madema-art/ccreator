// Verify an exported base outfit, including the skin pixels under the mesh.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
// Check the fitted mesh itself. A single material can still contain a
// disconnected panel, a stretched gusset, or an extra strip of gold trim.
function checkSeams(bytes, model, start, path) {
  const pieces = model.meshes[0].primitives;
  const named = (name) =>
    pieces.filter((p) => model.materials[p.material].name === name);
  const fitted = named("Fitted brief").length === 1;
  const [bottom] = named(fitted ? "Fitted brief" : "Bikini bottom");
  assert.equal(named("Bikini bottom").length, fitted ? 0 : 1, path);
  function stream(id, width) {
    const a = model.accessors[id],
      v = model.bufferViews[a.bufferView];
    const ArrayType = {
      5126: Float32Array,
      5125: Uint32Array,
      5123: Uint16Array,
    }[a.componentType];
    return new ArrayType(
      bytes.buffer,
      bytes.byteOffset + start + (v.byteOffset || 0) + (a.byteOffset || 0),
      a.count * width,
    );
  }
  const pos = stream(bottom.attributes.POSITION, 3);
  const indices = stream(bottom.indices, 1);
  const height = model.accessors[bottom.attributes.POSITION].max[1];
  const points = new Set();
  for (const id of new Set(indices)) {
    const i = 3 * id;
    points.add(pos.subarray(i, i + 3).join(","));
  }
  for (let i = 0; i < indices.length; i += 3) {
    const ys = [0, 1, 2].map((k) => pos[3 * indices[i + k] + 1]);
    assert(
      Math.max(...ys) - Math.min(...ys) < height * 0.04,
      path + " has a stretched bikini triangle",
    );
  }
  if (fitted) {
    assert.equal(model.materials[bottom.material].alphaMode, "OPAQUE");
    assert.equal(named("Bikini waist ties").length, 0);
    // Weld only for this check. One waist opening and two leg openings
    // should be the only boundary loops in the fitted surface.
    const ids = new Map(),
      edges = new Map();
    function id(i) {
      const key = [0, 1, 2]
        .map((k) => Math.round(pos[i * 3 + k] * 1e5))
        .join(",");
      if (!ids.has(key)) ids.set(key, ids.size);
      return ids.get(key);
    }
    for (let i = 0; i < indices.length; i++) {
      const a = id(indices[i]),
        b = id(indices[i % 3 === 2 ? i - 2 : i + 1]);
      if (a === b) continue;
      const key = Math.min(a, b) + "," + Math.max(a, b);
      edges.set(key, (edges.get(key) || 0) + 1);
    }
    function components(pairs) {
      const graph = new Map();
      for (const key of pairs) {
        const [a, b] = key.split(",");
        if (!graph.has(a)) graph.set(a, []);
        if (!graph.has(b)) graph.set(b, []);
        graph.get(a).push(b);
        graph.get(b).push(a);
      }
      let count = 0;
      for (const v of graph.keys()) {
        count++;
        const todo = [v];
        while (todo.length) {
          const v = todo.pop();
          if (!graph.has(v)) continue;
          todo.push(...graph.get(v));
          graph.delete(v);
        }
      }
      return count;
    }
    assert.equal(components(edges.keys()), 1, path + " has detached fabric");
    assert.equal(
      components([...edges.keys()].filter((e) => edges.get(e) === 1)),
      3,
      path + " has extra seams",
    );
  } else {
    // Ara 0.29 gives each of the three UV panels its own vertices. Each of
    // the two seams must coincide along all 15 points of its shared edge.
    assert.equal(
      new Set(indices).size - points.size,
      30,
      path + " has an open bikini seam",
    );
    assert.equal(named("Bikini waist ties").length, 1, path);
  }
  const trim = named("Bikini strings");
  assert.equal(trim.length, 2, path + " should have two top trims");
  // A strip pulled down onto the apron can still have the right vertex count.
  function lowestPoint(part) {
    const positions = stream(part.attributes.POSITION, 3);
    let low = Infinity;
    for (const id of stream(part.indices, 1))
      low = Math.min(low, positions[3 * id + 1]);
    return low;
  }
  const top = lowestPoint(named("Bikini top")[0]);
  for (const part of trim)
    assert(
      lowestPoint(part) >= top - height * 0.02,
      path + " has bikini top trim pulled below the cups",
    );
}

const files = process.argv.slice(2);
assert(files.length, "Pass one or more GLBs with a bikini");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage();
  for (const path of files) {
    const bytes = await readFile(path);
    const length = bytes.readUInt32LE(12);
    const model = JSON.parse(bytes.toString("utf8", 20, 20 + length));
    const names = model.materials.map((m) => m.name);
    for (const part of [
      "Bikini top",
      names.includes("Fitted brief") ? "Fitted brief" : "Bikini bottom",
    ])
      assert.equal(
        names.filter((m) => m === part).length,
        1,
        path + " " + part,
      );
    assert(!names.includes("Briefs"), path);
    checkSeams(bytes, model, 28 + length, path);
    const skin = model.materials.find(
      (m) => m.name === "Skin",
    ).pbrMetallicRoughness;
    const image =
      model.images[model.textures[skin.baseColorTexture.index].source];
    const view = model.bufferViews[image.bufferView];
    const start = 28 + length + (view.byteOffset || 0);
    const count = await page.evaluate(
      async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const ctx = new OffscreenCanvas(img.width, img.height).getContext("2d");
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, img.width, img.height);
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const rgb = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
          if (rgb === 0x31343e || rgb === 0x424650) count++;
        }
        return count;
      },
      "data:" +
        image.mimeType +
        ";base64," +
        bytes.toString("base64", start, start + view.byteLength),
    );
    // Allow coincidental matches in hair and skin. The old bands filled over 100k pixels.
    assert(
      count < 100,
      path + " contains painted underwear (" + count + " pixels)",
    );
    console.log(path, "one bikini, no duplicate bands");
  }
} finally {
  await browser.close();
}
