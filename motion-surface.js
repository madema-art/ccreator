import { tissueDriver } from "./dynamics.js";
import {
  motionContact,
  contactField,
  contactPass,
  contactWeights,
  anchorApron,
} from "./motion-contact.js";
import {
  MeshDepthMaterial,
  RGBADepthPacking,
  Vector3,
  Vector4,
  Vector2,
  Matrix4,
  Box3,
} from "three";

// Evaluate the same continuous displacement on skin, clothes and trims in
// bind space before skinning. A smooth falloff pins the neck, joints and feet.
const field = `
#ifdef FORMA_ARM_RECOVERY
attribute vec2 armRecovery;
uniform vec2 armRelease;
#endif
uniform float bodyHeight;
uniform vec3 inertia[8];
uniform vec3 seatSplit;
uniform vec2 apronDrape, lapLoad;
// x fades out lap support. y scales the spread by the fitted body.
uniform vec2 supine;
#ifdef USE_SKINNING
attribute vec4 contactWeights;
#endif
float lapAt(float x){
  return mix(lapLoad.x,lapLoad.y,smoothstep(-.10,.10,x));
}
float band(float y, float a, float b, float c, float d) {
  return smoothstep(a,b,y)*(1.-smoothstep(c,d,y));
}
float foldReturn(vec3 q){
  return band(q.y,.285,.368,.465,.557)*(1.-smoothstep(.108,.205,abs(q.x)))*
    band(q.z,.047,.107,.172,.252);
}
#ifdef FORMA_NIGHTIE
uniform vec4 hemJoint[2], hemKnee[2];
uniform vec4 hemRange;
// The loose skirt is attached to the spine. Test each panel in its
// own local frame so rolling onto the back cannot reverse the lift.
// Gather the side over the rising thigh instead of stretching a tube
// across both knees. The waistband and rear seam remain anchored.
vec3 gatherHem(vec3 q){
  float fall=clamp((hemRange.x-q.y)/hemRange.y,0.,1.);
  vec2 dir=normalize(q.xz);
  float lift=0., gather=0.;
  for(int i=0;i<2;i++){
    vec3 hip=hemJoint[i].xyz;
    vec3 axis=hemKnee[i].xyz-hip;
    float reach=length(axis.xz);
    float flex=smoothstep(-.87,-.04,axis.y/max(length(axis),.001));
    vec2 ray=axis.xz/max(.001,reach);
    // Follow a whole column of fabric rather than bending each
    // pleat in opposite directions where the thigh crosses a ring.
    vec2 local=dir*hemRange.w-hip.xz;
    float along=dot(local,ray);
    float t=clamp(along/max(.001,reach),0.,1.);
    float r=mix(hemJoint[i].w,hemKnee[i].w,t);
    float gap=length(local-t*axis.xz);
    float overlap=(1.-smoothstep(.67,2.28,gap/r))*smoothstep(-.024,.046,along);
    float crest=hip.y+t*axis.y+r;
    float rise=clamp((crest-hemRange.x+hemRange.y)/hemRange.y,0.,.88);
    lift=max(lift,rise*overlap*flex);
    gather+=rise*flex*smoothstep(-.2,.8,ray.y);
  }
  // Draw the adjoining fabric up too. Under deep flexion the hem
  // bunches against the waist instead of fanning out over the knees.
  float front=gather*(.12+.17*smoothstep(-.86,.83,dir.y));
  float fold=(lift+(1.-lift)*front)*fall*(1.-hemRange.z);
  float side=abs(dir.x);
  float tuck=smoothstep(.30,.86,lift)*(1.-hemRange.z);
  return vec3((.003-.049*tuck)*dir.x,hemRange.y*(1.-.063*side),(.018-.04*tuck)*dir.y)*fold;
}
#endif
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
  // Allow a heavy lower fold to spread across the raised thighs. Round
  // the unsupported middle down toward the feet and let the sides ride
  // higher. Evaluate before skinning so normals and fitted layers follow.
  if(q.z>.08 && y>.24 && y<.68 && x<.265){
    float lower=band(y,.24,.381,.454,.68);
    float face=smoothstep(.08,.184,q.z)*(1.-smoothstep(.12,.255,x));
    float load=lapAt(q.x)*face*lower;
    float edge=smoothstep(.02,.205,x);
    shift+=bodyHeight*load*vec3((.023+.010*supine.x)*sin(clamp(q.x*10.,-1.57,1.57)),
      -.058+.036*edge,.012-.014*supine.x+.035*band(y,.37,.505,.59,.68)-.014*edge);
  }
  // Supine: flatten the projecting surface toward the spine, spread
  // the displaced volume across the flanks and unroll the standing lip
  // into the lower pelvis. The root leads the crest toward the feet.
  if(supine.y>0. && q.z>.045 && y>.295 && y<.69 && x<.27){
    float mass=band(y,.295,.398,.535,.69)*(1.-smoothstep(.15,.27,x));
    float surface=smoothstep(.045,.14,q.z);
    // Relax the steep return of the existing crease toward a sloped
    // surface. Only blend through the fold, preserving the outer dome.
    #ifdef USE_SKINNING
      // Keep the outer leg out of the gravity field as it rotates away.
      mass*=1.-smoothstep(.15,.92,dot(contactWeights,vec4(1.)));
    #endif
    float edge=smoothstep(.035,.192,x);
    float dz=q.z-.164;
    float slope=.385+.53*dz+.022*edge;
    float width=sin(clamp(q.x*10.,-1.57,1.57));
    float spread=(.038-.017*edge)*width*smoothstep(.059,.16,q.z);
    float unwind=.88*foldReturn(q)*(slope-y);
    unwind-=(.033-.017*edge)*surface*band(y,.31,.407,.46,.63);
    float sink=(.26+.09*edge)*surface*max(0.,q.z-.119);
    shift+=bodyHeight*supine.y*mass*vec3(spread,unwind,-sink);
  }
  #ifdef FORMA_NIGHTIE
    shift+=bodyHeight*gatherHem(q);
  #endif
  return shift;
}
`;

function patch(material, uniforms, hem, recovery, contactColor) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey,
    original = key.call(material);
  const contact = !!uniforms.capsuleA;
  material.customProgramCacheKey = () =>
    original +
    (contactColor ? "-fold-shadow" : "") +
    (recovery ? "-arm-recovery" : "") +
    (hem ? "-drape" : "") +
    (contact ? "-forma-contact" : "-forma-motion");
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    if (hem) Object.assign(shader.uniforms, hem.uniforms);
    if (contactColor) {
      // The stored contact shadow describes the folded standing mesh.
      // Let lighting on the new surface take over as the fold opens.
      shader.vertexShader = shader.vertexShader.replace(
        "#include <color_vertex>",
        `#include <color_vertex>
        #ifdef USE_COLOR
          vColor.rgb=mix(vColor.rgb,vec3(1.),.78*supine.y*foldReturn(position/bodyHeight));
        #endif`,
      );
    }
    if (contact && material.isMeshStandardMaterial) {
      const varying = "varying vec2 livePressure;\n";
      shader.vertexShader =
        varying +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        livePressure=vec2(0.);`,
        );
      shader.fragmentShader =
        varying +
        "uniform vec2 pressureDisplay;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        outgoingLight*=1.+vec3(.16,-.16,-.21)*pressureDisplay.x*livePressure.y;
        if(pressureDisplay.y>.5){
          vec3 heat=mix(vec3(.01,.78,.71),vec3(1.,.17,.025),livePressure.x);
          outgoingLight=mix(outgoingLight*.55,heat,smoothstep(.025,.44,livePressure.x)*.88);
        }
        #include <opaque_fragment>`,
        );
    }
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
          "#include <skinning_vertex>\n" +
            contactPass +
            (material.isMeshStandardMaterial
              ? `
          #ifdef USE_SKINNING
          float loadNow=smoothstep(.0004,.018,length(modelMatrix*vec4(transformed,1.)-vec4(contactPoint,1.))/bodyHeight);
          float trace=0.;
          for(int j=0;j<2;j++){
            float r=length(contactPoint-palmTrace[j].xyz)/max(.0001,palmTrace[j].w);
            trace=max(trace,(1.-smoothstep(.5,1.23,r))*(1.-contactWeights[j+2]));
          }
          livePressure=vec2(loadNow,max(loadNow,trace*.58));
          #endif`
              : ""),
        );
    }
    shader.vertexShader =
      (recovery ? "#define FORMA_ARM_RECOVERY\n" : "") +
      (hem ? "#define FORMA_NIGHTIE\n" : "") +
      field +
      shader.vertexShader
        .replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        #ifdef FORMA_ARM_RECOVERY
          transformed.xz+=armRecovery*(position.x<0.?armRelease.x:armRelease.y);
        #endif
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

// Supply the two independently moving thighs in the coordinates of
// the skirt. Keep the original mesh and bind-pose export untouched.
export function hemContact(mesh, h) {
  const lap = mesh?.morphTargetDictionary?.lap;
  if (lap === undefined || !mesh.geometry.attributes.position) return;
  const g = mesh.geometry;
  // Use the neutral waistband. The lap target rises above it in a squat.
  const box = new Box3().setFromBufferAttribute(g.attributes.position);
  const bounds = new Vector4(
    box.max.y / h,
    (box.max.y - box.min.y) / h,
    0,
    (box.max.x - box.min.x) / (2 * h),
  );
  const pair = () => ({ value: [new Vector4(), new Vector4()] });
  const uniforms = {
    hemRange: { value: bounds },
    hemJoint: pair(),
    hemKnee: pair(),
  };
  const inverse = new Matrix4(),
    local = new Vector3();
  function write(dst, src) {
    local.set(src.x, src.y, src.z).applyMatrix4(inverse).divideScalar(h);
    dst.set(local.x, local.y, local.z, src.w / h);
  }
  return {
    uniforms,
    update({ bendAt, capsuleB }) {
      inverse.copy(mesh.matrixWorld).invert();
      bounds.z = mesh.morphTargetInfluences[lap];
      for (let i = 0; i < 2; i++) {
        write(uniforms.hemJoint.value[i], bendAt.value[i + 4]);
        write(uniforms.hemKnee.value[i], capsuleB.value[2 * i]);
      }
    },
  };
}

// Depth and color passes must agree, including the existing pore normal shader.
export function motionSurface(hero, offsets, { anchor = true } = {}) {
  const contact = motionContact(hero);
  const uniforms = {
    lapLoad: { value: new Vector2() },
    supine: { value: new Vector2() },
    ...contact?.uniforms,
    pressureDisplay: { value: new Vector2() },
    palmTrace: { value: [new Vector4(), new Vector4()] },
    bodyHeight: { value: hero.height },
    inertia: { value: offsets },
    seatSplit: { value: new Vector3() },
    apronDrape: { value: new Vector2() },
  };
  const hem = contact && hemContact(hero.drape, hero.height);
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
    const recovery = contact && mesh.geometry.hasAttribute("armRecovery");
    const skirt = mesh === hero.drape && hem;
    for (const material of [mesh.material].flat()) {
      if (materials.has(material)) continue;
      materials.add(material);
      restore.push(
        patch(
          material,
          uniforms,
          skirt,
          recovery,
          mesh.geometry.hasAttribute("restColor"),
        ),
      );
    }
    if (mesh.castShadow) {
      const previous = mesh.customDepthMaterial;
      const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      patch(depth, uniforms, skirt, recovery);
      mesh.customDepthMaterial = depth;
      restore.push(() => {
        mesh.customDepthMaterial = previous;
        depth.dispose();
      });
    }
  });
  const advance = tissueDriver(hero, uniforms);
  let base = offsets;
  hero.liveMotion = (s, dt) => {
    advance(s, dt, base);
    uniforms.pressureDisplay.value.set(
      s && hero.liveDressed ? s.flush / 100 : 0,
      s?.heat ? 1 : 0,
    );
    if (uniforms.palmAt)
      uniforms.palmTrace.value.forEach((p, i) => {
        const next = uniforms.palmAt.value[i];
        p.lerp(next, p.w > 0 ? 1 - Math.exp(-dt * 6) : 1);
      });
  };
  return {
    setMotion(state) {
      contact?.update(state);
      hem?.update(uniforms);
      base = uniforms.inertia.value = state.offsets;
      uniforms.seatSplit.value = state.split;
      uniforms.apronDrape.value
        .copy(state.apron)
        .multiplyScalar(hero.apron?.apronFit ?? 0);
    },
    dispose() {
      delete hero.liveMotion;
      restore.forEach((fn) => fn());
    },
  };
}
