import * as T from "three";

// One seamless 58 mm tile shared by all the studio skin materials. Store
// relief, pigment and roughness in linear channels so distant mip levels
// average back to a uniform surface. No noise is generated per frame.
function surfaceTile() {
  const size = 512;
  let seed = 617;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function noise(n) {
    const grid = Float32Array.from({ length: n * n }, () => random() - 0.5);
    const fade = (x) => x * x * (3 - 2 * x);
    return (u, v) => {
      const x = (u * n) / size,
        y = (v * n) / size,
        i = Math.floor(x),
        j = Math.floor(y);
      const a = j * n,
        b = ((j + 1) % n) * n,
        k = (i + 1) % n;
      return T.MathUtils.lerp(
        T.MathUtils.lerp(grid[a + i], grid[a + k], fade(x - i)),
        T.MathUtils.lerp(grid[b + i], grid[b + k], fade(x - i)),
        fade(y - j),
      );
    };
  }
  const broad = noise(9),
    small = noise(37),
    grain = noise(119);
  const pits = new Float32Array(size * size);
  for (let i = 0; i < 4100; i++) {
    const x = random() * size,
      y = random() * size,
      r = 0.77 + random() * 1.52,
      depth = 0.25 + random() * 0.39;
    for (let v = Math.floor(y) - 4; v <= y + 4; v++)
      for (let u = Math.floor(x) - 4; u <= x + 4; u++) {
        const q = ((u - x) ** 2 + (v - y) ** 2) / (r * r);
        pits[((v + size) % size) * size + ((u + size) % size)] +=
          depth * (1 - q * 0.72) * Math.exp(-q);
      }
  }
  const data = new Uint8ClampedArray(4 * size * size);
  for (let i = 0; i < size * size; i++) {
    const x = i % size,
      y = Math.floor(i / size);
    const s = small(x, y),
      f = grain(x, y),
      g = random() - 0.5;
    data[4 * i] = 255 * (0.52 + 0.22 * s + 0.36 * f + 0.17 * g - pits[i]);
    data[4 * i + 1] =
      255 *
      (0.5 +
        0.31 * broad(x, y) +
        0.4 * s +
        0.38 * f +
        0.22 * g -
        0.4 * pits[i]);
    data[4 * i + 2] =
      255 * (0.5 + 0.51 * s + 0.65 * f + 0.35 * g + 0.32 * pits[i]);
    data[4 * i + 3] = 255;
  }
  const tile = new T.DataTexture(new Uint8Array(data.buffer), size, size);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}
let tile;
const controls = new WeakMap();
export function previewGloss(material, value) {
  const uniform = controls.get(material)?.gloss;
  if (uniform) uniform.value = value;
}
export function skinDetail(material, pores, gloss = 0) {
  let amount = controls.get(material);
  if (amount) {
    amount.value = pores;
    amount.gloss.value = gloss;
    return;
  }
  amount = { value: pores, gloss: { value: gloss } };
  controls.set(material, amount);
  material.map.anisotropy = 8;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.detailTile = { value: (tile ??= surfaceTile()) };
    shader.uniforms.poreAmount = amount;
    shader.uniforms.lipGloss = amount.gloss;
    // Project in bind space. Skinning carries the pattern with the limbs,
    // and stretching of the low-resolution color atlas cannot smear it.
    const coords = "varying vec3 detailP, detailN;\n";
    shader.vertexShader =
      coords +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      detailP=position/.058;
      detailN=normal;
    `,
      );
    shader.fragmentShader =
      coords +
      `
      uniform sampler2D detailTile;
      uniform float poreAmount,lipGloss;
    ` +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
      #include <map_fragment>
      vec3 weights=detailN*detailN;
      weights*=weights;
      weights/=max(dot(weights,vec3(1.)),.00001);
      vec3 patchData=texture2D(detailTile,detailP.yz).rgb*weights.x+
        texture2D(detailTile,detailP.zx).rgb*weights.y+
        texture2D(detailTile,detailP.xy).rgb*weights.z-.5;
      float detailGain=1.+1.4*poreAmount;
      diffuseColor.rgb*=1.+vec3(.20,.28,.31)*patchData.g*detailGain;
    `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.24*patchData.b*detailGain,.25,1.);
      vec2 lipUV=(vMapUv*2048.-vec2(1861.,1058.))/vec2(29.,43.);
      float coat=(1.-smoothstep(.72,1.04,length(lipUV)))*lipGloss;
      roughnessFactor=mix(roughnessFactor,.17,coat);
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        // Softbox reflection on the curved lip surface moves with the view.
        vec3 lipR=reflect(-normalize(vViewPosition),normal);
        float glint=pow(max(0.,dot(lipR,normalize(vec3(-.25,.52,1.)))),30.)
          +pow(max(0.,dot(lipR,normalize(vec3(.46,.42,1.)))),55.);
        outgoingLight+=coat*coat*glint*vec3(.86,.79,.77);
        #include <opaque_fragment>`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
      #include <normal_fragment_maps>
      // Convert the filtered height field into a surface gradient. Bound
      // its slope near silhouettes where the tangent frame degenerates.
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 r1=cross(dy,normal),r2=cross(normal,dx);
      float det=dot(dx,r1);
      float heightM=patchData.r*.00017*detailGain;
      vec3 grad=sign(det)*(r1*dFdx(heightM)+r2*dFdy(heightM));
      normal=normalize(normal-grad/max(max(abs(det),1.e-11),length(grad)*2.5));
    `,
        );
  };
}
