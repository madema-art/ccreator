import { updateInk } from "./illustration.js";
import { openHem } from "./open-hem.js";
import { monsVertex } from "./mons.js";
import { refinePelvis } from "./contour.js";
import { tailor } from "./tailoring.js";
import { fittedBrief, removePanels, removeExportPanels } from "./fit.js";
import { basicFit } from "./basics.js";
import { fitCups } from "./cups.js";
import { applyMatte, matteAtlas, exportMatte, exportWash } from "./matte.js";
import { noClothing } from "./wardrobe.js";
import { dressSuit, exportSuit } from "./liquid.js";
import { liquidSuit, legacyShoe, selection } from "./intimates.js";
import { exportAccessory, exportGeometry } from "./drape.js";
import { knit } from "./fabric.js";
// Clip each surface triangle to the fabric edges in body space, then
// draw in UV space. Bleed the edges slightly to cover texture seams.
function fabric(ctx, uv, pos, indices, w, h, height, hip) {
  const vertices = indices.map((i) => [
    uv[i * 2] * w,
    uv[i * 2 + 1] * h,
    pos[3 * i] / height,
    pos[3 * i + 1] / height,
  ]);
  const clip = (points, value) => {
    const output = [];
    for (let j = 0; j < points.length; j++) {
      const a = points[j],
        b = points[(j + 1) % points.length],
        u = value(a),
        v = value(b);
      if (u >= 0) output.push(a);
      if (u >= 0 !== v >= 0)
        output.push(a.map((n, k) => n + ((b[k] - n) * u) / (u - v)));
    }
    return output;
  };
  const band = (bottom, top, color) => {
    let poly = clip(vertices, (p) => p[3] - bottom(p));
    poly = clip(poly, (p) => top - p[3]);
    if (poly.length < 3) return;
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.beginPath();
    for (const [x, y] of poly) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.1;
  ctx.lineJoin = "round";
  if (vertices.some((p) => p[3] < 0.62)) {
    band(
      (p) => hip - 0.084 + Math.min(0.064, Math.abs(p[2]) * 0.72),
      hip + 0.042,
      "#31343e",
    );
    band(() => hip + 0.031, hip + 0.042, "#252733");
  } else {
    band(() => 0.671, 0.752, "#424650");
    band(() => 0.671, 0.68, "#30343b");
  }
  ctx.restore();
}
// Paint deterministic short strokes on the skin atlas. Use the exported
// triangles for region selection so only exposed skin shows through.
export async function bodyHair(hero, settings) {
  const bytes = hero.glb,
    header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const start = 28 + header.getUint32(12, true);
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, start - 8)),
  );
  const mat = json.materials.findIndex((m) => m.name === "Skin");
  const skin = json.materials[mat];
  // A missing garment must never cause a gap in coverage. Only back up
  // a piece if fitting failed, never paint a second layer under a mesh.
  const fit = basicFit(settings, hero.params);
  const suit = liquidSuit(settings, hero.params);
  const missingTop =
    !fit.removeTop &&
    settings.outfit !== noClothing &&
    hero.params.top === "bikini_top" &&
    !json.materials.some((m) => m.name === "Bikini top");
  const brief = fittedBrief(settings, hero.params);
  // Complete outfits omit the separate bottom. Line open hems on the
  // skin atlas so the base layer stays attached to the posed legs.
  const lineBottom =
    openHem(hero.params.outfit) ||
    (!brief &&
      !fit.removeBottom &&
      settings.outfit !== noClothing &&
      hero.params.bottom === "bikini_bottom" &&
      !json.materials.some((m) => m.name === "Bikini bottom"));
  const tex = json.textures[skin.pbrMetallicRoughness.baseColorTexture.index];
  const image = json.images[tex.source];
  const original = json.bufferViews[image.bufferView];
  const begin = start + (original.byteOffset || 0);
  const bitmap = await createImageBitmap(
    new Blob([bytes.subarray(begin, begin + original.byteLength)], {
      type: image.mimeType,
    }),
  );
  // A style preference can extend the matte finish to a covered look.
  // Clothing, tailoring and anatomical overlays still use the actual fit.
  const { illustrated } = fit;
  const limbs = fit.matte && !illustrated ? new Path2D() : null;
  const canvas = document.createElement("canvas");
  const w = (canvas.width = bitmap.width),
    h = (canvas.height = bitmap.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const samples = [];
  // Keep clothing and hair on a separate layer so color edits never recolor them.
  hero.atlas = {
    fit,
    illustrated,
    ink: illustrated ? updateInk({}, settings.surface) : null,
    bitmap,
    overlay: canvas,
    samples,
    hairPatch: [],
    canvas: canvas.cloneNode(),
  };
  hero.atlas.canvas.width = w;
  hero.atlas.canvas.height = h;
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
      a.count * { VEC4: 4, VEC3: 3, VEC2: 2, SCALAR: 1 }[a.type],
    );
  }
  const hip =
    (json.nodes.find((n) => n.name === "Hips")?.translation?.[1] ||
      hero.height * 0.52) / hero.height;
  let seed = 45317;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const primitive of json.meshes[0].primitives.filter(
    (p) => p.material === mat,
  )) {
    const pos = attr(primitive.attributes.POSITION),
      uv = attr(primitive.attributes.TEXCOORD_0),
      idx = attr(primitive.indices);
    const joints = attr(primitive.attributes.JOINTS_0),
      weights = attr(primitive.attributes.WEIGHTS_0);
    const arm = json.skins[0].joints.map((id) =>
      /Arm|Hand|Shoulder/.test(json.nodes[id].name),
    );
    const legs = json.skins[0].joints.map((id) =>
      /^(Left|Right)UpLeg$/.test(json.nodes[id].name),
    );
    // The two legs can occupy the same position in the rest mesh. Use
    // signed weights to keep the insert between them when posing.
    let thighBalance;
    if (selection(settings, "hose")?.pantyhose) {
      const sides = json.skins[0].joints.map((id, i) =>
        legs[i] ? (json.nodes[id].name.startsWith("Left") ? 1 : -1) : 0,
      );
      thighBalance = new Float32Array(weights.length / 4);
      for (let i = 0; i < weights.length; i++)
        thighBalance[i >> 2] += sides[joints[i]] * weights[i];
    }
    const patch = new Map();
    function hairVertex(i) {
      if (!patch.has(i)) {
        let leg = 0;
        for (let j = i * 4; j < i * 4 + 4; j++)
          if (legs[joints[j]]) leg += weights[j];
        patch.set(i, monsVertex(uv[2 * i], uv[2 * i + 1], leg));
      }
      return patch.get(i);
    }
    function armWeight(index) {
      let total = 0;
      for (let j = index * 4; j < index * 4 + 4; j++)
        if (arm[joints[j]]) total += weights[j];
      return total;
    }
    const top = json.meshes[0].primitives.find(
      (p) => json.materials[p.material].name === "Bikini top",
    );
    const originalPosition = pos.slice();
    hero.atlas.refit = () => {
      const surface =
        (brief || fit.removeBottom || settings.outfit === noClothing) &&
        refinePelvis(hero, settings, {
          idx,
          pos: originalPosition,
          hip,
          suit,
        });
      const fitted =
        surface &&
        // An underlayer shares the stocking atlas so it never pokes through.
        !selection(settings, "hose")?.pantyhose &&
        (brief?.minimal || brief?.id === "thong") &&
        tailor(hero, settings, brief, surface);
      if (suit) dressSuit(hero, surface.mesh, suit, surface.panels);
      else
        knit(settings, hero, {
          idx,
          pos: originalPosition,
          fitted: pos,
          brief: fitted ? undefined : brief,
          uv,
          armWeight,
          thighBalance,
          hip,
          cup: top && attr(top.indices),
        });
      if (fit.removeTop || fit.matte || illustrated || fit.braOpacity < 1)
        applyMatte(hero, fit);
      if (fit.upper && fit.upper.opacity > 0) fitCups(hero, fit.upper);
    };
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        c = idx[i + 2];
      const center = (j) =>
        (pos[a * 3 + j] + pos[b * 3 + j] + pos[c * 3 + j]) / (3 * hero.height);
      const y = center(1),
        x = Math.abs(center(0));
      // Restore the original color on limbs in the plain fitting view.
      // Use rest landmarks so bent legs and crossed arms keep their texture.
      if (
        limbs &&
        (y < hip - 0.115 || armWeight(a) + armWeight(b) + armWeight(c) > 2.85)
      ) {
        limbs.moveTo(uv[a * 2] * 2048, uv[a * 2 + 1] * 2048);
        limbs.lineTo(uv[b * 2] * 2048, uv[b * 2 + 1] * 2048);
        limbs.lineTo(uv[c * 2] * 2048, uv[c * 2 + 1] * 2048);
        limbs.closePath();
      }
      if (
        (y < 0.62 ? lineBottom : missingTop) &&
        x < 0.149 &&
        y > 0.37 &&
        y < 0.79 &&
        armWeight(a) + armWeight(b) + armWeight(c) < 1.5
      ) {
        fabric(ctx, uv, pos, [a, b, c], w, h, hero.height, hip);
        if ((y > hip - 0.09 && y < hip + 0.042) || (y > 0.671 && y < 0.752))
          continue;
      }
      const z = center(2);
      // Broad culling only. Membership and placement come from skin landmarks.
      if (
        x < 0.12 &&
        Math.abs(y - hip) < 0.14 &&
        armWeight(a) + armWeight(b) + armWeight(c) < 0.5
      ) {
        const face = [hairVertex(a), hairVertex(b), hairVertex(c)];
        if (face.every(Boolean)) hero.atlas.hairPatch.push(face);
      }
      if (y < 0.83 && y > 0.02 && i % 6 === 0) {
        const zone =
          y < 0.32 && y > 0.25
            ? "Knees"
            : y > 0.644 && y < 0.71 && x > 0.16
              ? "Elbows"
              : x > 0.272
                ? "Knuckles"
                : y < 0.43
                  ? "Legs"
                  : y < 0.55
                    ? "Hips"
                    : x < 0.115
                      ? "Torso"
                      : "Arms";
        samples.push([w * uv[2 * a], h * uv[2 * a + 1], zone]);
      }
      if (y > 0.824) continue;
      let region =
        y < 0.424
          ? "legHair"
          : x > 0.116 && y > 0.51 && x < 0.27
            ? "armHair"
            : y > 0.545 && x <= 0.116
              ? center(2) > 0
                ? "chestHair"
                : "backHair"
              : null;
      if (y < 0.065) region = "footHair";
      else if (x > 0.266) region = "handHair";
      else if (y > 0.77 && x > 0.062) region = "shoulderHair";
      else if (y > 0.704 && y < 0.77 && x > 0.088 && x < 0.133)
        region = "underarmHair";
      else if (y > 0.535 && y < 0.667 && x < 0.112 && z > 0.02)
        region = "bellyHair";
      if (!region || !settings[region]) continue;
      seed = i + 37;
      const fade = (x) => Math.max(0, Math.min(1, x));
      const edge =
        region === "legHair"
          ? fade((y - 0.065) * 21) * fade((0.424 - y) * 27)
          : region === "armHair"
            ? fade((0.27 - x) * 28) * fade((0.813 - y) * 20)
            : /foot|hand/.test(region)
              ? 1
              : fade((0.84 - y) * 21) * fade((y - 0.52) * 20);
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
          length = (2 + rand() * 4) * (0.36 + 1.28 * settings.strandLength);
        ctx.strokeStyle =
          rand() < settings.grayHair ? "#c4bfb7" : settings.bodyTint;
        const dx = Math.cos(theta) * length,
          dy = Math.sin(theta) * length;
        ctx.globalAlpha = 0.38 + 0.45 * rand();
        ctx.lineWidth = 0.65 + rand() * 0.65;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(
          px + 0.5 * dx - settings.curlHair * dy,
          py + 0.5 * dy + settings.curlHair * dx,
          px + dx,
          py + dy,
        );
        ctx.stroke();
      }
    }
  }
  if (illustrated || fit.matte)
    hero.atlas.bitmap = await matteAtlas(bitmap, fit.stockings, limbs);
  if (brief || fit.removeBottom) {
    hero.atlas.fitted = true;
    removePanels(hero);
  }
  // Older proxy shoes have a fixed texture and no garment-style slot.
  const tint = settings.shoeStyle?.[settings.shoes]?.color;
  hero.scene.traverse((o) => {
    if (
      tint &&
      legacyShoe(settings.shoes) &&
      /shoe|sandal|boot|flip.flop/i.test(o.material?.name)
    ) {
      o.material.color.set(tint);
      (hero.shoeTints ??= new Map()).set(
        o.material.name,
        o.material.color.toArray(),
      );
    }
    if (o.material?.name === "Skin") hero.atlas.material = o.material;
  });
}

export async function bake(hero) {
  const bytes = hero.glb,
    start =
      28 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, start - 8)),
  );
  const skin = json.materials.find(
    (m) => m.name === "Skin",
  ).pbrMetallicRoughness;
  const image = json.images[json.textures[skin.baseColorTexture.index].source];
  for (const mat of json.materials) {
    const tint = hero.shoeTints?.get(mat.name);
    if (tint) mat.pbrMetallicRoughness.baseColorFactor = [...tint, 1];
  }
  const { canvas, material, gloss } = hero.atlas;
  skin.roughnessFactor = material.roughness;
  skin.baseColorFactor = [...material.color.toArray(), 1];
  // Snapshot the edited mesh before the asynchronous texture encoding.
  const body = hero.atlas.nipples ? bytes.slice(start) : bytes.subarray(start);
  hero.atlas.nipples?.write(json, body);
  const snapshot =
    hero.refinedSkin && hero.atlas.nipples
      ? hero.refinedSkin.clone()
      : hero.refinedSkin;
  const png = new Uint8Array(
    await (
      await new Promise((resolve) => canvas.toBlob(resolve))
    ).arrayBuffer(),
  );
  // Append a replacement atlas without shifting the geometry or rig buffers.
  const binSize = body.length;
  let size = binSize;
  const blocks = [];
  function append(bytes) {
    const offset = size;
    blocks.push({ offset, bytes });
    size += Math.ceil(bytes.byteLength / 4) * 4;
    return (
      json.bufferViews.push({
        buffer: 0,
        byteOffset: offset,
        byteLength: bytes.byteLength,
      }) - 1
    );
  }
  const sourceAtlas = json.bufferViews[image.bufferView];
  const { fit, illustrated } = hero.atlas;
  const diffuse = fit.matte || illustrated;
  if (fit.removeTop || diffuse || fit.braOpacity < 1)
    exportMatte(json, { ...fit, matte: diffuse });
  if (hero.atlas.fitted) removeExportPanels(json);
  image.bufferView = append(png);
  image.mimeType = "image/png";
  image.name = "skin-hair.png";
  const cut = json.materials.find((m) => m.name === "Hair")
    ?.pbrMetallicRoughness?.baseColorTexture;
  if (hero.grayCut && cut) {
    const blob = await new Promise((resolve) => hero.grayCut.toBlob(resolve));
    const texture = json.textures[cut.index];
    const source =
      json.images.push({
        bufferView: append(new Uint8Array(await blob.arrayBuffer())),
        mimeType: "image/png",
        name: "silver-cut.png",
      }) - 1;
    cut.index = json.textures.push({ ...texture, source }) - 1;
  }
  // Match the studio lip mask in the green roughness channel of the GLB.
  if (gloss > 0 && !diffuse && !skin.metallicRoughnessTexture) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 1024;
    const ctx = tile.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.translate(1861 / 2, 1058 / 2);
    ctx.scale(29 / 2, 43 / 2);
    const coat = ctx.createRadialGradient(0, 0, 0.72, 0, 0, 1.04);
    const value = Math.round(
      255 * (1 - gloss * (1 - 0.17 / skin.roughnessFactor)),
    );
    coat.addColorStop(0, `rgb(255,${value},255)`);
    coat.addColorStop(1, "white");
    ctx.fillStyle = coat;
    ctx.fillRect(-2, -2, 4, 4);
    const blob = await new Promise((resolve) => tile.toBlob(resolve));
    const source =
      json.images.push({
        name: "lip-gloss.png",
        mimeType: "image/png",
        bufferView: append(new Uint8Array(await blob.arrayBuffer())),
      }) - 1;
    skin.metallicRoughnessTexture = {
      index: json.textures.push({ source }) - 1,
    };
  }
  for (const [name, canvas] of [
    ["Eyes", hero.iris],
    ["Eyebrows", hero.browMap],
    ["Eyelashes", hero.lashMap],
  ]) {
    if (!canvas) continue;
    const pbr = json.materials.find(
      (m) => m.name === name,
    ).pbrMetallicRoughness;
    if (name === "Eyebrows" && hero.browTint && pbr.baseColorFactor)
      pbr.baseColorFactor.fill(1, 0, 3);
    const tex = json.textures[pbr.baseColorTexture.index];
    const bytes = await new Promise((resolve) => canvas.toBlob(resolve));
    tex.source =
      json.images.push({
        name: name + ".png",
        mimeType: "image/png",
        bufferView: append(new Uint8Array(await bytes.arrayBuffer())),
      }) - 1;
  }
  if (snapshot) {
    const skinPart = json.meshes[0].primitives.find(
      (p) => json.materials[p.material].name === "Skin",
    );
    Object.assign(skinPart, exportGeometry(snapshot, json, append));
    if (hero.suit?.visible) exportSuit(hero.suit, skinPart, json, append);
    // The extra vertices have no facial deltas. Don't resize the original
    // shared accessors, since lashes and teeth still use the old count.
    for (const target of skinPart.targets ?? [])
      for (const k of Object.keys(target)) {
        const src = json.accessors[target[k]];
        if (src.sparse && src.bufferView == null)
          target[k] =
            json.accessors.push({
              ...src,
              count: snapshot.attributes.position.count,
            }) - 1;
      }
  }
  exportWash(hero.atlas, json, append, body);
  for (const mesh of hero.hairSources?.keys() ?? []) {
    const primitive = json.meshes[0].primitives.find(
      (p) => json.materials[p.material].name === mesh.material.name,
    );
    if (primitive)
      Object.assign(primitive, exportGeometry(mesh.geometry, json, append));
  }
  for (const mesh of hero.extras ?? [])
    await exportAccessory(mesh, json, append);
  if (hero.cups) await exportAccessory(hero.cups, json, append);
  if (hero.brief && hero.brief.material.opacity > 0)
    await exportAccessory(hero.brief, json, append);
  if (hero.drape) await exportAccessory(hero.drape, json, append, "Hips");
  if (hero.salon) await exportAccessory(hero.salon, json, append, "Head");
  for (const piece of hero.finery ?? [])
    await exportAccessory(piece, json, append, piece.userData.joint);
  // glTF requires the same number of targets on all primitives of a mesh.
  const mesh = json.meshes[0],
    zero = new Map();
  if (mesh.weights?.length)
    for (const part of mesh.primitives) {
      if (part.targets?.length) continue;
      const count = json.accessors[part.attributes.POSITION].count;
      if (!zero.has(count))
        zero.set(
          count,
          json.accessors.push({
            componentType: 5126,
            type: "VEC3",
            count,
            min: [0, 0, 0],
            max: [0, 0, 0],
          }) - 1,
        );
      part.targets = mesh.weights.map(() => ({ POSITION: zero.get(count) }));
    }
  json.buffers[0].byteLength = size;
  const encoded = new TextEncoder().encode(JSON.stringify(json)),
    offset = 28 + Math.ceil(encoded.length / 4) * 4;
  const result = new Uint8Array(offset + size);
  result.set(bytes.subarray(0, 20));
  result.fill(32, 20, offset - 8);
  result.set(encoded, 20);
  result.set(bytes.subarray(start - 8, start), offset - 8);
  result.set(body, offset);
  if (hero.atlas.chest) {
    // Discard the superseded texture bytes in the exported copy as well.
    const first = offset + (sourceAtlas.byteOffset || 0);
    result.fill(0, first, first + sourceAtlas.byteLength);
  }
  for (const block of blocks) result.set(block.bytes, offset + block.offset);
  const dv = new DataView(result.buffer);
  dv.setUint32(8, result.length, true);
  dv.setUint32(12, offset - 28, true);
  dv.setUint32(offset - 8, size, true);
  return result;
}
