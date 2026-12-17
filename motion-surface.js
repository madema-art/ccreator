import {
  motionContact,
  contactField,
  contactPass,
  contactWeights,
  anchorApron,
} from "./motion-contact.js";
import { MeshDepthMaterial, RGBADepthPacking, Vector3, Vector2 } from "three";

// Evaluate the same continuous displacement on skin, clothes and trims in
// bind space before skinning. A smooth falloff pins the neck, joints and feet.
const field = `
uniform float bodyHeight;
uniform vec3 inertia[8];
uniform vec3 seatSplit;
uniform vec2 apronDrape;
float band(float y, float a, float b, float c, float d) {
  return smoothstep(a,b,y)*(1.-smoothstep(c,d,y));
}
vec3 tissueOffset(vec3 p) {
  vec3 q=p/bodyHeight;
  float y=q.y, x=abs(q.x);
  if(y<.065 || y>.86) return vec3(0.);
  float front=smoothstep(-.018,.065,q.z);
  float away=smoothstep(.09,.166,x);
  float arm=band(y,.60,.67,.763,.835)*band(x,.096,.148,.207,.275);
  float core=1.-arm;
  float belly=band(y,.372,.49,.588,.70)*front*core;
  float chest=band(y,.56,.664,.744,.815)*front*core;
  float side=band(y,.42,.5,.617,.726)*away*core;
  float seat=band(y,.364,.463,.533,.645)*(1.-front)*core;
  float back=band(y,.519,.632,.736,.84)*(1.-front)*core;
  float thighs=band(y,.264,.342,.413,.505)*smoothstep(.005,.062,x);
  float calf=band(y,.065,.137,.208,.273);
  vec3 shift=belly*inertia[0]+chest*inertia[1]+side*inertia[2]+
    seat*inertia[3]+thighs*inertia[4]+arm*inertia[5]+calf*inertia[6]+back*inertia[7];
  shift/=max(1.,belly+chest+side+seat+thighs+arm+calf+back);
  // Outward roll under compression and a small counter-swing on rebound.
  float radial=clamp(q.z*13.,-1.,1.);
  shift.z-=.39*radial*shift.y;
  shift.x-=.26*clamp(q.x*10.,-1.,1.)*shift.y;
  // Feather the difference mode across the midline and into the hip.
  // Keep its lateral slope below one even at maximum compression.
  float lobe = smoothstep(-.046,.046,q.x)*2.-1.;
  shift+=seat*lobe*(1.-smoothstep(.109,.185,x))*
    (1.-smoothstep(-.058,-.008,q.z))*seatSplit;
  // Carry the projecting lip down and back over the crease as the hips
  // flex. Use the same bind-space envelope for the skin and fitted cloth.
  if (apronDrape.x>0. && q.z>.10 && y>.20 && y<.62 && x<.195) {
    float width=(1.-smoothstep(.078,.195,x))*smoothstep(.20,.365,y);
    float lip=smoothstep(.10,.230,q.z)*width;
    shift.y-=bodyHeight*apronDrape.x*lip*(1.-smoothstep(.405,.62,y));
    shift.z-=bodyHeight*apronDrape.y*lip*(1.-smoothstep(.389,.486,y));
  }
  return shift;
}
`;

function patch(material, uniforms) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey,
    original = key.call(material);
  const contact = !!uniforms.capsuleA;
  material.customProgramCacheKey = () =>
    original + (contact ? "-forma-contact" : "-forma-motion");
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    if (contact) {
      // The depth pass normally skips normals when displacement maps are
      // absent. Contact redistribution uses the skinned surface normal too.
      if (material.isMeshDepthMaterial)
        shader.vertexShader = shader.vertexShader.replace(
          "#ifdef USE_DISPLACEMENTMAP",
          "#if defined(USE_DISPLACEMENTMAP) || defined(USE_SKINNING)",
        );
      shader.vertexShader =
        contactField +
        shader.vertexShader.replace(
          "#include <skinning_vertex>",
          "#include <skinning_vertex>\n" + contactPass,
        );
    }
    shader.vertexShader =
      field +
      shader.vertexShader
        .replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        transformed+=tissueOffset(position);
      `,
        )
        .replace(
          "#include <beginnormal_vertex>",
          `
        #include <beginnormal_vertex>
        // Transport the normal using the deformed local tangent plane.
        vec3 basis=abs(normal.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.);
        vec3 u=normalize(cross(basis,normal))*.001;
        vec3 v=cross(normal,u);
        vec3 center=tissueOffset(position);
        objectNormal=normalize(cross(u+tissueOffset(position+u)-center,
                                    v+tissueOffset(position+v)-center));
      `,
        );
  };
  material.needsUpdate = true;
  return () => {
    material.onBeforeCompile = compile;
    material.customProgramCacheKey = key;
    material.needsUpdate = true;
  };
}

// Depth and color passes must agree, including the existing pore normal shader.
export function motionSurface(hero, offsets, { anchor = true } = {}) {
  const contact = motionContact(hero);
  const uniforms = {
    ...contact?.uniforms,
    bodyHeight: { value: hero.height },
    inertia: { value: offsets },
    seatSplit: { value: new Vector3() },
    apronDrape: { value: new Vector2() },
  };
  const materials = new Set(),
    restore = [];
  hero.scene.traverse((mesh) => {
    if (!mesh.isMesh || mesh === hero.salon || hero.finery?.includes(mesh))
      return;
    if (
      contact &&
      mesh.isSkinnedMesh &&
      !mesh.geometry.hasAttribute("contactWeights")
    ) {
      const release = anchor && anchorApron(mesh, hero.height);
      if (release) restore.push(release);
      const attr = contactWeights(mesh);
      if (attr) {
        const geo = mesh.geometry;
        geo.setAttribute("contactWeights", attr);
        restore.push(() => geo.deleteAttribute("contactWeights"));
      }
    }
    for (const material of [mesh.material].flat()) {
      if (materials.has(material)) continue;
      materials.add(material);
      restore.push(patch(material, uniforms));
    }
    if (mesh.castShadow) {
      const previous = mesh.customDepthMaterial;
      const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      patch(depth, uniforms);
      mesh.customDepthMaterial = depth;
      restore.push(() => {
        mesh.customDepthMaterial = previous;
        depth.dispose();
      });
    }
  });
  return {
    setMotion(state) {
      contact?.update(state);
      uniforms.inertia.value = state.offsets;
      uniforms.seatSplit.value = state.split;
      uniforms.apronDrape.value
        .copy(state.apron)
        .multiplyScalar(hero.apron?.apronFit ?? 0);
    },
    dispose() {
      restore.forEach((fn) => fn());
    },
  };
}
