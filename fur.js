// Paint deterministic short strokes on the skin atlas. Use the exported
// triangles for region selection so only exposed skin shows through.
export async function bodyHair(hero, settings) {
  if (
    !["armHair", "legHair", "chestHair", "backHair"].some(
      (k) => settings[k] > 0,
    )
  )
    return;
  const bytes = hero.glb,
    header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const start = 28 + header.getUint32(12, true);
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, start - 8)),
  );
  const mat = json.materials.findIndex((m) => m.name === "Skin");
  const skin = json.materials[mat];
  const tex = json.textures[skin.pbrMetallicRoughness.baseColorTexture.index];
  const image = json.images[tex.source];
  const original = json.bufferViews[image.bufferView];
  const begin = start + (original.byteOffset || 0);
  const bitmap = await createImageBitmap(
    new Blob([bytes.subarray(begin, begin + original.byteLength)], {
      type: image.mimeType,
    }),
  );
  const canvas = document.createElement("canvas");
  const w = (canvas.width = bitmap.width),
    h = (canvas.height = bitmap.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  ctx.strokeStyle = settings.bodyTint;
  ctx.lineCap = "round";
  function attr(id) {
    const a = json.accessors[id],
      b = json.bufferViews[a.bufferView];
    const Type = {
      5126: Float32Array,
      5125: Uint32Array,
      5123: Uint16Array,
      5121: Uint8Array,
    }[a.componentType];
    return new Type(
      bytes.buffer,
      bytes.byteOffset + start + (b.byteOffset || 0) + (a.byteOffset || 0),
      a.count * { VEC3: 3, VEC2: 2, SCALAR: 1 }[a.type],
    );
  }
  let seed = 45317;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const primitive of json.meshes[0].primitives.filter(
    (p) => p.material === mat,
  )) {
    const pos = attr(primitive.attributes.POSITION),
      uv = attr(primitive.attributes.TEXCOORD_0),
      idx = attr(primitive.indices);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        c = idx[i + 2];
      const center = (j) =>
        (pos[a * 3 + j] + pos[b * 3 + j] + pos[c * 3 + j]) / (3 * hero.height);
      const y = center(1),
        x = Math.abs(center(0));
      if (y < 0.065 || y > 0.813) continue;
      const region =
        y < 0.424
          ? "legHair"
          : x > 0.116 && y > 0.51 && x < 0.27
            ? "armHair"
            : y > 0.545 && x <= 0.116
              ? center(2) > 0
                ? "chestHair"
                : "backHair"
              : null;
      if (!region || !settings[region]) continue;
      seed = i + 37;
      const fade = (x) => Math.max(0, Math.min(1, x));
      const edge =
        region === "legHair"
          ? fade((y - 0.065) * 21) * fade((0.424 - y) * 27)
          : region === "armHair"
            ? fade((0.27 - x) * 28) * fade((0.813 - y) * 20)
            : fade((0.81 - y) * 24) * fade((y - 0.545) * 25);
      const density = settings[region] * edge;
      const u = w * uv[2 * a],
        v = h * uv[2 * a + 1],
        du = w * uv[2 * b] - u,
        dv = h * uv[2 * b + 1] - v,
        eu = w * uv[2 * c] - u,
        ev = h * uv[2 * c + 1] - v;
      const area = Math.abs(du * ev - dv * eu) * 0.5;
      if (area > 12000 || area < 0.01) continue;
      const dy = pos[3 * a + 1] - pos[3 * b + 1],
        ey = pos[3 * a + 1] - pos[3 * c + 1];
      const angle = Math.atan2(dy * dv + ey * ev, dy * du + ey * eu);
      const count = Math.floor(area * 0.075 * density + rand());
      for (let j = 0; j < count; j++) {
        const m = Math.sqrt(rand()),
          n = m * rand(),
          px = u + (m - n) * du + n * eu,
          py = v + (m - n) * dv + n * ev;
        const theta = angle + (rand() - 0.5) * 1.5,
          length = 2 + rand() * 4;
        const dx = Math.cos(theta) * length,
          dy = Math.sin(theta) * length;
        ctx.globalAlpha = 0.38 + 0.45 * rand();
        ctx.lineWidth = 0.65 + rand() * 0.65;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(
          px + 0.5 * dx - 0.15 * dy,
          py + 0.5 * dy + 0.15 * dx,
          px + dx,
          py + dy,
        );
        ctx.stroke();
      }
    }
  }
  const png = new Uint8Array(
    await (
      await new Promise((resolve) => canvas.toBlob(resolve))
    ).arrayBuffer(),
  );
  // Append a replacement atlas without shifting the geometry or rig buffers.
  const binSize = bytes.length - start;
  image.bufferView =
    json.bufferViews.push({
      buffer: 0,
      byteOffset: binSize,
      byteLength: png.length,
    }) - 1;
  image.mimeType = "image/png";
  image.name = "skin-hair.png";
  const size = (json.buffers[0].byteLength =
    binSize + Math.ceil(png.length / 4) * 4);
  const encoded = new TextEncoder().encode(JSON.stringify(json)),
    offset = 28 + Math.ceil(encoded.length / 4) * 4;
  const result = new Uint8Array(offset + size);
  result.set(bytes.subarray(0, 20));
  result.fill(32, 20, offset - 8);
  result.set(encoded, 20);
  result.set(bytes.subarray(start - 8), offset - 8);
  result.set(png, offset + binSize);
  const dv = new DataView(result.buffer);
  dv.setUint32(8, result.length, true);
  dv.setUint32(12, offset - 28, true);
  dv.setUint32(offset - 8, size, true);
  hero.glb = result;
  hero.scene.traverse((o) => {
    if (o.material?.name === "Skin") {
      const map = o.material.map;
      map.image = canvas;
      map.needsUpdate = true;
    }
  });
}
