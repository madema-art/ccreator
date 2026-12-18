import { Vector3, Vector4, Quaternion } from "three";
// Roughness, grazing reflectance, weave frequency (per metre), mobility
export const fabrics = {
  Original: [0, 0, 0, 0],
  Cotton: [0.83, 0.035, 460, 0.5],
  Silk: [0.38, 0.24, 790, 0.95],
  Satin: [0.28, 0.31, 670, 0.73],
  Denim: [0.88, 0.022, 305, 0.17],
  Nylon: [0.47, 0.12, 570, 0.61],
  Leather: [0.4, 0.067, 140, 0.13],
  Spandex: [0.49, 0.14, 740, 0.08],
  Lace: [0.7, 0.14, 186, 0.78],
};
export function fullyDressed(hero) {
  const { top, bottom } = hero.params || {};
  const lower =
    hero.drape?.material.name === "Easter Sunday skirt" ? "skirt" : bottom;
  return !!(
    typeof top === "string" &&
    typeof bottom === "string" &&
    top &&
    bottom &&
    ![top, lower].some((k) => k === "none" || k.startsWith("bikini")) &&
    !hero.atlas?.chest &&
    !hero.atlas?.illustrated &&
    !hero.atlas?.fit?.matte
  );
}
const header = `
uniform vec4 liveSkin,liveDetail,liveEye,liveHair,liveWeave,liveFit;
`;
const skinMap = `
if(liveEye.x>0.){
 vec2 p=vMapUv*2048.-vec2(1721.,1058.);
 float faceZone=1.-smoothstep(.78,1.,length(p/vec2(247.,205.)));
 vec2 outer=vec2(p.x,abs(p.y)-103.);
 float fold=sin(.84*(outer.x+.13*outer.y)+1.2*patchData.g);
 float smileLines=exp(-dot(outer*vec2(.059,.04),outer*vec2(.059,.04)))*fold*fold;
 float furrow=exp(-pow(abs(p.x+80.)*.031,2.))*pow(max(0.,sin(.48*p.x+.00094*p.y*p.y)),6.);
 float clarity=1.-smoothstep(.6,3.,length(fwidth(p)));
 float expression=(smileLines+.58*furrow)*liveDetail.y*faceZone*clarity;
 float freckle=smoothstep(.19,.34,patchData.g+.23*patchData.r);
 vec3 skinMM=detailP*58.;
 float veins=sin(dot(skinMM,vec3(.13,.033,.051))+.65*sin(.38*skinMM.y)+.6*sin(.047*skinMM.x));
 float vessel=(1.-smoothstep(.0,.14,abs(veins)))*smoothstep(.08,.32,patchData.b);
 float striae=pow(max(0.,cos(.76*skinMM.x+.078*skinMM.y+sin(.16*skinMM.z))),9.)*smoothstep(.02,.28,patchData.r);
 diffuseColor.rgb*=1.-vec3(.13,.24,.28)*liveDetail.x*freckle
  -vec3(.24,.11,.05)*vessel*liveDetail.z -expression*.24
  +striae*(1.-faceZone)*liveDetail.w*.18 +patchData.g*.19*liveSkin.x;
}
`;
const skinLight = `
if(liveEye.x>0.){
 float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 float wrap=1.-facing;
 // First-order diffuse wrap and a warm thin-edge response.
 vec3 scatter=diffuseColor.rgb*(vec3(.135,.044,.019)+wrap*vec3(.29,.071,.031));
 outgoingLight+=liveSkin.y*(scatter-.11*reflectedLight.directDiffuse);
 outgoingLight+=liveSkin.w*pow(wrap,3.)*(.08+patchData.r*.065)*vec3(1.,.84,.69);
}
`;
function skin(sh) {
  // Skin detail supplies the bind-space tile. Other shader families do
  // not carry those varyings and must keep their own material intact.
  if (!sh.fragmentShader.includes("vec3 patchData=")) return;
  sh.fragmentShader =
    header +
    sh.fragmentShader
      .replace(
        "float detailGain=1.+1.4*poreAmount;",
        "float detailGain=1.+1.4*poreAmount+.75*liveSkin.x;",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        skinMap + "\n#include <roughnessmap_fragment>",
      )
      .replace(
        "float coat=",
        `float sebum=1.-smoothstep(.42,1.1,length((vMapUv*2048.-vec2(1744.,1058.))/vec2(129.,48.)));
 roughnessFactor=max(.23,roughnessFactor-liveSkin.z*(.07+.36*sebum));
 float coat=`,
      )
      .replace(
        "#include <opaque_fragment>",
        skinLight + "\n#include <opaque_fragment>",
      );
}
function eyes(sh) {
  sh.fragmentShader =
    header +
    sh.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
 #include <map_fragment>
 #ifdef USE_MAP
 if(liveEye.x>0.){
 vec2 c=vMapUv.x<.5?vec2(.293,.703):vec2(.705,.298);
 vec2 d=(vMapUv-c)/.118;
 float r=length(d),iris=1.-smoothstep(.93,1.02,r);
 vec3 viewDir=normalize(vViewPosition);
 vec3 eyeN=normalize(vNormal);
 // Bend a view ray through the cornea. Taper parallax at the limbus.
 vec3 ray=refract(-viewDir,eyeN,.7485);
 vec2 shift=vec2(dot(ray,normalize(dFdx(-vViewPosition))),dot(ray,normalize(dFdy(-vViewPosition))));
 vec2 sampleUV=vMapUv+.0028*iris*liveEye.z*shift
  +.118*d*(1.-smoothstep(.08,.98,r))*(.5-liveEye.y)*1.22;
 vec3 irisColor=texture2D(map,sampleUV).rgb;
 float fibers=sin(atan(d.y,d.x+.00001)*116.+r*6.);
 diffuseColor.rgb=mix(diffuseColor.rgb,irisColor*(1.+.12*fibers*(1.-smoothstep(.03,.11,fwidth(r)))),iris);
 diffuseColor.rgb*=1.-.32*smoothstep(.74,.93,r)*(1.-smoothstep(.93,1.06,r));
 }
 #endif
 `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,.14,liveEye.w);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
 vec3 reflectEye=reflect(-normalize(vViewPosition),normal);
 float shine=pow(max(0.,dot(reflectEye,normalize(vec3(-.38,.54,1.)))),115.);
 shine+=.37*pow(max(0.,dot(reflectEye,normalize(vec3(.55,.41,1.)))),182.);
 outgoingLight+=liveEye.w*shine;
 #include <opaque_fragment>`,
      );
}
function strands(sh, salon) {
  if (salon)
    sh.vertexShader =
      header +
      sh.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 float tip=uv.y*uv.y;
 vec3 sway=vec3(liveHair.x,0.,liveHair.y)*tip;
 // Constrain tip travel to the local tangent plane to avoid the scalp.
 transformed+=sway-normal*min(0.,dot(sway,normal));`,
      );
  sh.fragmentShader =
    header +
    sh.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,.29,liveHair.z);
 diffuseColor.rgb*=1.-liveHair.w*(1.-smoothstep(.02,.58,uvStrand));`.replace(
          "uvStrand",
          salon ? "strandV" : "1.",
        ),
      )
      .replace(
        "#include <opaque_fragment>",
        `
 float glimmer=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
 outgoingLight+=liveHair.z*glimmer*(.12+.08*diffuseColor.rgb);
 #include <opaque_fragment>`,
      );
  if (salon) {
    sh.vertexShader =
      "varying float strandV;\n" +
      sh.vertexShader.replace("float tip=", "strandV=uv.y;float tip=");
    sh.fragmentShader = "varying float strandV;\n" + sh.fragmentShader;
  }
}
function cloth(sh) {
  const wall = "varying vec3 yarn;\n";
  sh.vertexShader =
    header +
    wall +
    sh.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 yarn=position;
 float wave=sin(position.y*53.+liveFit.w*2.2+position.x*13.);
 transformed+=normal*(liveFit.x+liveFit.y*(.5+.5*wave)*liveWeave.w);`,
    );
  sh.fragmentShader =
    header +
    wall +
    sh.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 if(liveWeave.z>0.){
 vec2 thread=vec2(yarn.y+.26*yarn.x,yarn.x+.53*yarn.z)*liveWeave.z;
 float resolved=1.-smoothstep(.15,.65,length(fwidth(thread)));
 float weave=sin(thread.x*6.283)*cos(thread.y*6.283);
 roughnessFactor=clamp(liveWeave.x+.1*resolved*weave,.2,1.);
 diffuseColor.rgb*=1.+resolved*weave*.105;
 if(liveWeave.z==186.)diffuseColor.rgb*=.86+.14*sin(430.*yarn.y+2.*cos(355.*yarn.x));
 }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
 outgoingLight+=liveWeave.y*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.)*(.18+diffuseColor.rgb);
 #include <opaque_fragment>`,
      );
}
const attached = new WeakSet();
export function livingMaterials(hero) {
  const dressed = fullyDressed(hero);
  const u = Object.fromEntries(
    ["Skin", "Detail", "Eye", "Hair", "Weave", "Fit"].map((k) => [
      "live" + k,
      { value: new Vector4(0, 0, 0, 0) },
    ]),
  );
  function install(mesh) {
    const m = mesh.material;
    if (!mesh.isMesh || !m?.isMeshStandardMaterial || attached.has(m)) return;
    const name = m.name;
    const salon = mesh === hero.salon && !!mesh.geometry.attributes.uv;
    const fn =
      name === "Eyes" && m.map
        ? eyes
        : name === "Hair" || salon
          ? (sh) => strands(sh, salon)
          : name === "Skin" && dressed
            ? skin
            : dressed &&
                /fabric|shirt|trousers|tank top|shorts|skirt|blouse|jeans|pants|jacket|dress|sleeve|suit |garment|blazer|sweater|hoodie|peplum/i.test(
                  name,
                )
              ? cloth
              : null;
    if (!fn) return;
    const previous = m.onBeforeCompile,
      key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "-life-" + name + salon;
    m.onBeforeCompile = function (sh, r) {
      previous.call(this, sh, r);
      Object.assign(sh.uniforms, u);
      fn(sh);
    };
    attached.add(m);
    m.needsUpdate = true;
  }
  hero.scene.traverse(install);
  const head = hero.scene.getObjectByName("Head"),
    last = new Quaternion(),
    rot = new Quaternion(),
    lag = new Vector3();
  let started = false;
  return function update(s, t, dt, f, light) {
    if (hero.salon) install(hero.salon);
    if (!s) {
      for (const x of Object.values(u)) x.value.set(0, 0, 0, 0);
      return;
    }
    if (head) {
      head.getWorldQuaternion(rot);
      if (started && dt > 0) {
        const diff = last.clone().invert().multiply(rot);
        lag
          .multiplyScalar(Math.exp(-10 * dt))
          .addScaledVector(new Vector3(-diff.z, 0, diff.x), 0.056)
          .clampLength(0, 0.006);
      }
      last.copy(rot);
      started = true;
    }
    if (s.still) lag.set(0, 0, 0);
    const lift = Math.max(
      f?.values?.mouthSmile || 0,
      f?.values?.browInnerUp || 0,
    );
    u.liveSkin.value.set(
      s.micro / 100,
      s.wrap / 100,
      s.oil / 100,
      s.fuzz / 100,
    );
    u.liveDetail.value.set(
      s.spots / 100,
      (s.lines / 100) * (0.35 + lift),
      s.veins / 100,
      s.stretch / 100,
    );
    u.liveEye.value.set(
      1,
      Math.max(
        0,
        Math.min(
          1,
          s.pupil / 100 + 0.18 * (1 - light) + 0.035 * Math.sin(t * 1.5),
        ),
      ),
      s.depth / 100,
      s.wet / 100,
    );
    u.liveHair.value.set(
      ((lag.x + 0.0018 * Math.sin(t * 1.69)) * s.sway) / 100,
      ((lag.z + 0.001 * Math.cos(t * 1.42)) * s.sway) / 100,
      s.shine / 100,
      s.roots / 145,
    );
    u.liveWeave.value.fromArray(fabrics[s.fabric]);
    u.liveFit.value.set(s.ease * 0.000085, s.flutter * 0.000022, 0, t);
  };
}
