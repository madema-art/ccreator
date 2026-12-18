import { updateInk } from "./illustration.js";
import { MeshLambertMaterial, Float32BufferAttribute } from "three";
import { bindNipples } from "./nipple-position.js";
import { chestFrames } from "./areola.js";

// Flatten the body to a single pigment. The face occupies its own region of
// Ara's 2048² UV layout, also used by the makeup brushes in surface.js.
export async function matteAtlas(bitmap, stockings = false, limbs = null) {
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
  if (limbs) {
    // Feather the joins in the UV atlas once. The fabric overlay is applied
    // later, so the weave and dye are unaffected by the diffuse torso.
    const mask = document.createElement("canvas");
    mask.width = mask.height = 512;
    const m = mask.getContext("2d");
    m.scale(0.25, 0.25);
    m.fill(limbs);
    ctx.save();
    ctx.filter = "blur(" + width / 256 + "px)";
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(mask, 0, 0, 2048, 2048);
    ctx.filter = "none";
    ctx.globalCompositeOperation = "destination-over";
    ctx.drawImage(bitmap, 0, 0, 2048, 2048);
    ctx.restore();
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
export function foldWash(g, sign = 1) {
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
      Math.max(
        0,
        ((sign * bend) / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-12)) * 2,
      ),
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

// Bind-space coordinates keep the marks on the character during camera
// moves, skinning and soft-tissue motion. Blend the three projections across
// curved surfaces instead of changing direction at texture seams.
const printShader = `
varying vec3 inkPoint;
varying vec3 inkAxis;
float paperHash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float paperNoise(vec2 p) {
  vec2 i=floor(p), w=fract(p);
  w=w*w*(3.-2.*w);
  return mix(mix(paperHash(i),paperHash(i+vec2(1.,0.)),w.x),
             mix(paperHash(i+vec2(0.,1.)),paperHash(i+vec2(1.)),w.x),w.y)-.5;
}
float penStroke(float phase, float thickness) {
  float aa=clamp(fwidth(phase)*.55,.008,.48);
  float coverage=1.-smoothstep(thickness-aa,thickness+aa,abs(fract(phase)-.5));
  return mix(coverage,2.*thickness,smoothstep(.18,.46,aa));
}
float printLayer(vec2 uv,float shade) {
  vec2 p=mat2(.832,.555,-.555,.832)*uv;
  float weight=1.;
  if (ink_hatch>0.) {
    float wobble=.04*sin(p.y*1.5)+.03*sin(p.x*2.3);
    float lines=penStroke(p.x+wobble,.055+.092*shade);
    float crossLines=penStroke(p.y*1.16+wobble,.085);
    weight*=1.-.85*ink_hatch*max(lines*(.04+.96*shade),crossLines*smoothstep(.45,.9,shade));
  }
  if (ink_dots>0.) {
    float radius=.035+.321*shade;
    float aa=clamp(.45*length(fwidth(p)),.01,.5);
    float dotInk=1.-smoothstep(radius-aa,radius+aa,length(fract(p)-.5));
    dotInk=mix(dotInk,3.14159*radius*radius,smoothstep(.19,.48,aa));
    weight*=1.-.86*ink_dots*dotInk;
  }
  return weight;
}
vec3 printSurface(vec3 color,float shade) {
  float frequency=220.*exp2(3.4*(.5-ink_scale));
  float detail=1.-.37*smoothstep(.84,.94,inkPoint.y);
  vec3 q=inkPoint*frequency;
  vec3 axes=inkAxis*inkAxis;
  axes*=axes;
  axes/=max(.0001,axes.x+axes.y+axes.z);
  if (ink_wash>0.) {
    vec2 a=q.xy+q.z*vec2(.45,.87);
    float bloom=paperNoise(.074*a)+.45*paperNoise(.19*(q.yz-q.x*.7))+.14*paperNoise(a);
    color*=1.+ink_wash*detail*(bloom*vec3(.25,.62,.86)+vec3(.07,.065,.04));
  }
  if (ink_grain>0.) {
    vec2 paper=(q.xy+vec2(-.65,.48)*q.z)*4.;
    float fine=paperNoise(paper)/(1.+.28*length(fwidth(paper)));
    color*=1.+ink_grain*.96*detail*fine;
  }
  if (ink_hatch+ink_dots>0.) {
    color*=mix(1.,dot(axes,vec3(printLayer(q.yz,shade),printLayer(q.xz,shade),printLayer(q.xy,shade))),detail);
  }
  return color;
}
`;

// Keep a constant physical scale for each layer of graphite. The extra
// fine pass resolves at close range and fades out below a pixel at distance.
const studyShader = `
uniform float study_pressure, study_spacing, study_relief, study_tooth;
varying float vRidge;

float graphite(vec2 p,float tone) {
  vec2 q=mat2(.857,.515,-.515,.857)*p;
  float wobble=.055*sin(q.y*.58)+.021*sin(q.y*1.7+q.x*.6);
  float dash=paperNoise(q*vec2(1.9,.13));
  float soft=penStroke(q.x+wobble+.069*dash,.036+.077*tone)*(.73+.53*dash);
  float crossTone=penStroke(q.y*1.41+q.x*.23+.049*sin(q.x*.84),.061);
  float fine=q.x*3.7+q.y*.31+wobble;
  float tooth=penStroke(fine,.075)*(1.-smoothstep(.16,.75,fwidth(fine)));
  return soft*(.12+.68*tone)+crossTone*.4*smoothstep(.46,.97,tone)+tooth*.35*tone;
}

vec3 studyDrawing(vec3 lightColor,vec3 albedo,vec3 n,vec3 view) {
  vec3 luma=vec3(.2126,.7152,.0722);
  float pigment=dot(albedo,luma);
  float light=dot(lightColor,luma)/max(.0001,pigment);
  float facing=abs(dot(n,view));
  float relief=study_relief*(.55*vRidge-.97*vWash);
  float depth=1.-smoothstep(.26,1.38,light+relief);
  float tone=clamp(.79*depth+.21*(1.-sqrt(pigment))-relief*.48,0.,1.);
  vec3 p=inkPoint*(630.*exp2(3.2*(.45-study_spacing)));
  vec3 axis=inkAxis*inkAxis;
  axis*=axis;
  axis/=max(.0001,axis.x+axis.y+axis.z);
  float lines=dot(axis,vec3(graphite(p.yz,tone),graphite(p.xz,tone),graphite(p.xy,tone)));
  vec2 paper=(p.xy+p.z*vec2(-.57,.43))*6.;
  float grain=paperNoise(paper)/(1.+.32*length(fwidth(paper)));
  float contour=1.-smoothstep(.0,.28+fwidth(facing),facing);
  float pencil=.68*tone+.091*smoothstep(.31,.56,tone)
              +(.09+.69*study_pressure)*lines
              +(.48+.42*study_pressure)*contour
              +.44*study_relief*vWash;
  float mark=clamp(pencil+.62*study_tooth*grain,0.,1.);
  vec3 graphiteColor=mix(vec3(.91,.885,.812),vec3(.026,.028,.036),1.-pow(1.-mark,1.44));
  return graphiteColor*smoothstep(.0,.29,light);
}
`;

function paintLight(shader, ink, height) {
  shader.uniforms.formaInk = ink;
  shader.uniforms.inkHeight = { value: height };
  Object.assign(shader.uniforms, ink.controls);
  const uniforms = Object.keys(ink.controls)
    .map((key) => "uniform float " + key + ";")
    .join("\n");
  shader.vertexShader =
    `uniform float inkHeight;
    attribute float foldWash;
    varying float vWash;
    varying vec3 inkPoint;
    varying vec3 inkAxis;
    ` +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
        vWash=foldWash;
        inkPoint=position/inkHeight;
        inkAxis=abs(normal);`,
    );
  if (ink.study) {
    Object.assign(shader.uniforms, ink.study);
    shader.vertexShader =
      "attribute float studyRidge; varying float vRidge;\n" +
      shader.vertexShader.replace(
        "vWash=foldWash;",
        "vWash=foldWash; vRidge=studyRidge;",
      );
    shader.fragmentShader =
      "varying float vWash;\n" +
      uniforms +
      printShader +
      studyShader +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `outgoingLight=studyDrawing(outgoingLight,diffuseColor.rgb,normal,
         isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition));
      #include <opaque_fragment>`,
      );
    return;
  }
  shader.fragmentShader =
    "uniform float formaInk; varying float vWash;\n" +
    uniforms +
    printShader +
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
    float shadow=1.-smoothstep(.36,1.14,value);
    outgoingLight*=mix(vec3(1.045,1.,.96),vec3(.91,.78,1.04),shadow);
    outgoingLight*=1.-vec3(.52,.76,.68)*vWash*(.54+.46*formaInk)*ink_folds;
    outgoingLight*=1.-(.98*ink_shadows-.49)*shadow;
    outgoingLight*=1.+vec3(.52,.06,-.75)*(ink_warmth-.5);
    float gray=dot(outgoingLight,luminosity);
    outgoingLight=max(vec3(0.),mix(vec3(gray),outgoingLight,2.*ink_saturation));
    outgoingLight=printSurface(outgoingLight,shadow);
    // A colored rim on the light-facing silhouette, fading with the lamps.
    vec3 edgeHue=mix(vec3(.24,1.2,2.1),vec3(2.2,.3,1.15),smoothstep(-.6,.6,normal.x));
    outgoingLight+=edgeHue*ink_edge*ink_edge*(1.-smoothstep(.06,.64,edge))*min(light,1.)*.67;
    float contour=1.-smoothstep(.0,rim*(.4+1.2*ink_outline)+fwidth(edge),edge);
    outgoingLight*=mix(vec3(1.),vec3(.19,.11,.23),min(1.,contour*(.33+.67*formaInk)*2.*ink_outline));
    #include <opaque_fragment>`,
    );
}

// GLB viewers supply their own lighting. Carry the light-independent
// pigment wash in COLOR_0, preserving existing vertex contact shadows.
export function exportWash(atlas, json, append, body) {
  const g = atlas.washGeometry;
  if (!g) return;
  const part = json.meshes[0].primitives.find(
    (p) => json.materials[p.material].name === "Skin",
  );
  const { foldWash, restColor, color } = g.attributes;
  const base = restColor ?? color;
  const count = json.accessors[part.attributes.POSITION].count;
  const colors = new Float32Array(count * 3);
  const tint = [0.52, 0.76, 0.68];
  const folds = atlas.ink.controls.ink_folds.value;
  const strength = (0.54 + 0.46 * atlas.ink.value) * folds;
  function write(i, dest) {
    const depth = foldWash.getX(i) * strength;
    for (let c = 0; c < 3; c++)
      colors[3 * dest + c] =
        (base?.getComponent(i, c) ?? 1) * (1 - depth * tint[c]);
  }
  if (count === foldWash.count) {
    for (let i = 0; i < count; i++) write(i, i);
  } else {
    // Ara can compact the live mesh per material. Match triangle corners
    // back to the shared GLB vertex stream, as for teeth in volume.js.
    const a = json.accessors[part.indices],
      view = json.bufferViews[a.bufferView];
    if (a.count !== g.index.count) return;
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array }[
      a.componentType
    ];
    const packed = new Type(
      body.buffer,
      body.byteOffset + (view.byteOffset || 0) + (a.byteOffset || 0),
      a.count,
    );
    colors.fill(1);
    for (let j = 0; j < a.count; j++) write(g.index.getX(j), packed[j]);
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
    (fit.matte || hero.atlas.illustrated) &&
    new MeshLambertMaterial({
      name: "Skin",
      map: material.map,
      vertexColors: material.vertexColors,
    });
  if (matte && hero.atlas.illustrated) {
    const ink = hero.atlas.ink;
    if (!ink.controls) updateInk(ink, { stylization: ink.value });
    if (ink.study) matte.customProgramCacheKey = () => "forma-graphite-study";
    matte.onBeforeCompile = (shader) =>
      paintLight(shader, ink, hero.height ?? 1);
  }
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
    if (hero.atlas.illustrated) {
      o.geometry.setAttribute("foldWash", foldWash(o.geometry));
      if (hero.atlas.ink.study)
        o.geometry.setAttribute("studyRidge", foldWash(o.geometry, -1));
      hero.atlas.washGeometry = o.geometry;
    }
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
