import { MeshLambertMaterial, Float32BufferAttribute } from "three";
import { bindNipples } from "./nipple-position.js";
import { chestFrames } from "./areola.js";

// Flatten the body to a single pigment. The face occupies its own region of
// Ara's 2048² UV layout, also used by the makeup brushes in surface.js.
export async function matteAtlas(bitmap, stockings = false) {
  const canvas = document.createElement("canvas");
  const { width, height } = bitmap;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.scale(width / 2048, height / 2048);
  ctx.drawImage(bitmap, 0, 0, 2048, 2048);
  const patch = ctx.getImageData(
    Math.round(width * 0.79),
    Math.round(height * 0.51),
    12,
    12,
  ).data;
  const rgb = [0, 0, 0];
  for (let i = 0; i < patch.length; i += 4)
    for (let j = 0; j < 3; j++) rgb[j] += patch[i + j] / 144;
  const color = rgb.map(Math.round).join(",");
  const fill = ctx.createRadialGradient(1720, 1058, 191, 1720, 1058, 320);
  fill.addColorStop(0, "rgba(" + color + ",0)");
  fill.addColorStop(1, "rgb(" + color + ")");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 2048, 2048);
  if (stockings) {
    // Keep the illustration diffuse, with soft tonal variation instead
    // of a flat flood fill. Do not project a photograph onto the body.
    const wash = ctx.createLinearGradient(0, 0, 0, 2048);
    wash.addColorStop(0, "#ffdcc60b");
    wash.addColorStop(0.24, "#ce77540e");
    wash.addColorStop(0.42, "#ffdec11a");
    wash.addColorStop(0.72, "#71473512");
    wash.addColorStop(1, "#e9af8611");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1470, 2048);
  }
  bitmap.close();
  return createImageBitmap(canvas);
}

const cupMaterial = (name) =>
  name === "Bikini top" || name === "Bikini strings";
export function removeGarment(name, fit) {
  if (fit.bare) return /^Bikini\b/.test(name);
  return (fit.removeTop || fit.braOpacity === 0) && cupMaterial(name);
}

// Estimate fold depth from the bend across each edge, independent of model
// scale. Blur once along the topology so individual triangles don't print
// through the wash. The attribute follows the same bones as the surface.
export function foldWash(g) {
  const { position: p, normal: n } = g.attributes;
  const shade = new Float32Array(p.count);
  const degree = new Uint32Array(p.count);
  const indices = g.index.array;
  function edge(a, b) {
    const dx = p.getX(b) - p.getX(a),
      dy = p.getY(b) - p.getY(a),
      dz = p.getZ(b) - p.getZ(a);
    const bend =
      dx * (n.getX(a) - n.getX(b)) +
      dy * (n.getY(a) - n.getY(b)) +
      dz * (n.getZ(a) - n.getZ(b));
    const fold = Math.min(
      1,
      Math.max(0, (bend / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-12)) * 2),
    );
    shade[a] += fold;
    shade[b] += fold;
    degree[a]++;
    degree[b]++;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }
  for (let i = 0; i < p.count; i++) shade[i] /= degree[i] || 1;
  const wash = shade.slice();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    wash[a] += (shade[b] + shade[c]) / degree[a];
    wash[b] += (shade[a] + shade[c]) / degree[b];
    wash[c] += (shade[a] + shade[b]) / degree[c];
  }
  for (let i = 0; i < p.count; i++) wash[i] *= 0.5;
  return new Float32BufferAttribute(wash, 1);
}

function paintLight(shader, ink) {
  shader.uniforms.formaInk = ink;
  shader.vertexShader =
    "attribute float foldWash; varying float vWash;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n vWash=foldWash;",
    );
  shader.fragmentShader =
    "uniform float formaInk; varying float vWash;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    // Quantize the lighting, not the pigment. Retain the hue of the studio
    // lights and soften the steps by at least a pixel as the model moves.
    vec3 luminosity=vec3(.2126,.7152,.0722);
    float light=dot(outgoingLight,luminosity)/max(.0001,dot(diffuseColor.rgb,luminosity));
    float blur=max(mix(.155,.035,formaInk* (1.55-.55*formaInk)),fwidth(light));
    float bands=.32+.30*smoothstep(.48-blur,.48+blur,light)
                    +.34*smoothstep(.79-blur,.79+blur,light)
                    +.34*smoothstep(1.14-blur,1.14+blur,light);
    float value=mix(light,bands,(.24+.64*formaInk)*smoothstep(.0,.36,light));
    outgoingLight*=value/max(light,.0001);
    float edge=abs(dot(normal, isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)));
    float rim=mix(.14,.31,formaInk);
    float line=1.-smoothstep(.0,rim+fwidth(edge),edge);
    float shadow=1.-smoothstep(.36,1.14,value);
    outgoingLight*=mix(vec3(1.045,1.,.96),vec3(.91,.78,1.04),shadow);
    outgoingLight*=1.-vec3(.52,.76,.68)*vWash*(.54+.46*formaInk);
    outgoingLight*=mix(vec3(1.),vec3(.19,.11,.23),line*(.33+.67*formaInk));
    #include <opaque_fragment>`,
    );
}

// GLB viewers supply their own lighting. Carry the light-independent
// pigment wash in COLOR_0, preserving existing vertex contact shadows.
export function exportWash(atlas, json, append) {
  const g = atlas.washGeometry;
  if (!g) return;
  const part = json.meshes[0].primitives.find(
    (p) => json.materials[p.material].name === "Skin",
  );
  const { foldWash, restColor, color } = g.attributes;
  const base = restColor ?? color;
  const count = foldWash.count;
  if (json.accessors[part.attributes.POSITION].count !== count) return;
  const colors = new Float32Array(count * 3);
  const tint = [0.52, 0.76, 0.68];
  for (let i = 0; i < count; i++) {
    const depth = foldWash.getX(i) * (0.54 + 0.46 * atlas.ink.value);
    for (let c = 0; c < 3; c++)
      colors[3 * i + c] =
        (base?.getComponent(i, c) ?? 1) * (1 - depth * tint[c]);
  }
  part.attributes.COLOR_0 =
    json.accessors.push({
      bufferView: append(new Uint8Array(colors.buffer)),
      componentType: 5126,
      count,
      type: "VEC3",
    }) - 1;
}

// Use the studio lights on a plain diffuse surface. Keep the original
// rig, sculpted normals and UVs so edits and poses still move the detail.
export function applyMatte(hero, fit) {
  const { material } = hero.atlas;
  const matte =
    hero.atlas.illustrated &&
    new MeshLambertMaterial({
      name: "Skin",
      map: material.map,
      vertexColors: material.vertexColors,
    });
  if (matte)
    matte.onBeforeCompile = (shader) => paintLight(shader, hero.atlas.ink);
  const remove = [];
  hero.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (removeGarment(o.material.name, fit)) remove.push(o);
    if (fit.braOpacity < 1 && cupMaterial(o.material.name)) {
      Object.assign(o.material, {
        opacity: fit.braOpacity,
        transparent: true,
        depthWrite: false,
        needsUpdate: true,
      });
      o.castShadow = false;
    }
    if (!matte || o.material !== material) return;
    o.geometry.setAttribute("foldWash", foldWash(o.geometry));
    hero.atlas.washGeometry = o.geometry;
    if (fit.matte) {
      hero.atlas.chest = chestFrames(o.geometry.attributes);
      hero.atlas.nipples = bindNipples(o.geometry.attributes, hero.atlas.chest);
    }
    o.material = matte;
  });
  for (const o of remove) {
    o.removeFromParent();
    o.geometry.dispose();
    o.material.dispose();
  }
  if (!matte) return;
  material.dispose();
  hero.atlas.material = matte;
}

export function exportMatte(json, fit) {
  const ids = new Map();
  json.materials = json.materials.filter((m, i) => {
    if (removeGarment(m.name, fit)) return false;
    ids.set(i, ids.size);
    if (fit.braOpacity < 1 && cupMaterial(m.name)) {
      m.alphaMode = "BLEND";
      const pbr = m.pbrMetallicRoughness;
      (pbr.baseColorFactor ??= [1, 1, 1, 1])[3] = fit.braOpacity;
    }
    if (fit.matte && m.name === "Skin") {
      delete m.normalTexture;
      delete m.occlusionTexture;
      const pbr = m.pbrMetallicRoughness;
      delete pbr.metallicRoughnessTexture;
      pbr.roughnessFactor = 1;
      pbr.metallicFactor = 0;
    }
    return true;
  });
  for (const mesh of json.meshes) {
    mesh.primitives = mesh.primitives.filter((p) => ids.has(p.material));
    for (const p of mesh.primitives) p.material = ids.get(p.material);
  }
}
