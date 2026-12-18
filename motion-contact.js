import {
  Matrix4,
  MathUtils,
  Quaternion,
  BufferAttribute,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { contactProfile, limbIndex, poleFraction } from "./contact-profile.js";

const vectors = (n) => ({
  value: Array.from({ length: n }, () => new Vector4()),
});
const point = (out, p, r) => out.set(p.x, p.y, p.z, r);

// The four components follow right/left leg and right/left arm. Using the
// actual skin weights also gives a smooth transition into the torso, even
// where a raised arm and a chest occupy the same space.
export function contactWeights(mesh) {
  const { geometry, skeleton } = mesh;
  const { skinWeight, skinIndex } = geometry.attributes;
  if (!skinWeight || !skinIndex || !skeleton) return;
  const groups = skeleton.bones.map((b) => limbIndex(b.name));
  const array = new Float32Array(skinWeight.count * 4);
  for (let i = 0; i < skinWeight.count; i++) {
    for (let j = 0; j < 4; j++) {
      const k = groups[skinIndex.getComponent(i, j)];
      if (k >= 0) array[i * 4 + k] += skinWeight.getComponent(i, j);
    }
  }
  return new BufferAttribute(array, 4);
}

// A hanging abdomen can lie below its hip joint. The generic skinning rig
// transfers part of this area to the legs, splitting the fold on high kicks.
// Transfer only that influence back to the pelvis for playback. All other
// bone weights and the original export attributes stay intact.
export function anchorApron(mesh, h) {
  const { geometry: g, skeleton } = mesh;
  const { position, skinIndex, skinWeight } = g.attributes;
  const hips = skeleton.bones.findIndex((b) => b.name === "Hips");
  if (hips < 0) return;
  const leg = skeleton.bones.map((b) => b.name.endsWith("UpLeg"));
  let joints, weights;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / h,
      z = position.getZ(i) / h;
    if (y < 0.315 || y > 0.56 || z < 0.122) continue;
    const amount =
      MathUtils.smoothstep(y, 0.315, 0.39) *
      MathUtils.smoothstep(z, 0.122, 0.171);
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j);
      if (!w || !leg[skinIndex.getComponent(i, j)]) continue;
      joints ??= skinIndex.clone();
      weights ??= skinWeight.clone();
      let dest = -1;
      for (let k = 0; k < 4; k++) {
        if (joints.getComponent(i, k) === hips || !weights.getComponent(i, k)) {
          dest = k;
          break;
        }
      }
      if (dest < 0) {
        // Four influences already in use. Redirect to the strongest
        // adjacent torso influence rather than dropping any weight.
        for (let k = 0; k < 4; k++) {
          if (
            !leg[joints.getComponent(i, k)] &&
            (dest < 0 ||
              weights.getComponent(i, k) > weights.getComponent(i, dest))
          )
            dest = k;
        }
        if (dest < 0) continue;
      } else joints.setComponent(i, dest, hips);
      weights.setComponent(i, dest, weights.getComponent(i, dest) + w * amount);
      weights.setComponent(i, j, w * (1 - amount));
    }
  }
  if (joints) {
    g.setAttribute("skinIndex", joints);
    g.setAttribute("skinWeight", weights);
    return () => {
      g.setAttribute("skinIndex", skinIndex);
      g.setAttribute("skinWeight", skinWeight);
    };
  }
}

export function motionContact(hero) {
  const fit = contactProfile(hero);
  if (!fit) return;
  const { limbs, radii, core, rig } = fit;
  const front = [new Vector3(), new Vector3()];
  const uniforms = {
    lapPad: vectors(2),
    lapLoad: { value: new Vector2() },
    supine: { value: new Vector2() },
    armRelease: { value: new Vector2() },
    palmAt: vectors(2),
    compliance: { value: hero.compliance ?? 0.5 },
    capsuleA: vectors(12),
    capsuleB: vectors(12),
    bendAt: vectors(7),
    bendIn: vectors(7),
    bendAlong: vectors(7),
    torsoContact: { value: new Vector4() },
    poleRadius: { value: 0 },
    poleFacing: { value: fit.normal },
    pelvisUp: { value: new Vector3() },
    pelvisAcross: { value: new Vector3() },
  };
  const chestUp = new Vector3(),
    pelvisFront = new Vector3();
  // A deep fold and a thick abdomen both contribute to the amount of
  // mobile tissue. A slim waist with the fold slider up has little to move.
  const depth = MathUtils.smoothstep(fit.foldDepth / hero.height, 0.128, 0.218);
  const drape = (hero.apron?.apronFit ?? 0) * depth;
  const mobility = Math.min(1, depth * (hero.apron?.softness ?? 1));
  const softness = 0.84 + 0.16 * uniforms.compliance.value;
  const padRadius = Math.min(0.105 * hero.height, 0.41 * fit.foldDepth);
  const rotation = new Quaternion(),
    pelvis = new Matrix4();
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  const first = new Vector3(),
    last = new Vector3(),
    inward = new Vector3();
  const at = (v, bone) => v.setFromMatrixPosition(bone.matrixWorld);
  function capsule(i, start, end, r, s) {
    point(uniforms.capsuleA.value[i], start, r);
    point(uniforms.capsuleB.value[i], end, s);
  }
  function fold(i, r) {
    first.subVectors(a, b).normalize();
    last.subVectors(c, b).normalize();
    inward.addVectors(first, last);
    // |u + v| / 2 = sin(flexion / 2). At extension the direction
    // is undefined so fade it out quadratically.
    const flex = 0.25 * inward.lengthSq();
    point(uniforms.bendAt.value[i], b, r);
    point(uniforms.bendIn.value[i], inward.normalize(), flex);
    point(uniforms.bendAlong.value[i], first.sub(last).normalize(), 0);
  }
  return {
    uniforms,
    update(state) {
      hero.scene.updateMatrixWorld(true);
      pelvis.multiplyMatrices(rig.Hips.matrixWorld, fit.hipInverse);
      uniforms.pelvisUp.value.setFromMatrixColumn(pelvis, 1).normalize();
      uniforms.pelvisAcross.value.setFromMatrixColumn(pelvis, 0).normalize();
      const up = uniforms.pelvisUp.value;
      pelvisFront.crossVectors(uniforms.pelvisAcross.value, up);
      // Gravity acts toward the spine when the pelvis faces up. This
      // response is independent of knee flexion, spread and leg thickness.
      const settle = MathUtils.smoothstep(pelvisFront.y, 0.32, 0.91);
      uniforms.supine.value.set(settle, settle * mobility);
      const gravity =
        (1 - settle) *
        0.72 *
        (0.63 + 0.37 * MathUtils.smoothstep(up.y, -0.92, -0.06));
      uniforms.poleRadius.value = state.sample ? hero.height * poleFraction : 0;
      // Measure elevation in the chest frame so a reclining body
      // doesn't relax both underarms just because it has tipped over.
      at(chestUp, rig.Neck).sub(at(a, rig.Spine2)).normalize();
      limbs.forEach(([root, mid, end], i) => {
        at(a, root);
        at(b, mid);
        at(c, end);
        const upper = radii[2 * i],
          lower = radii[2 * i + 1];
        const joint = 0.42 * upper + 0.48 * lower;
        // Trim near the socket. The connected tissue at the shoulder and
        // pelvis must not collide with its own torso.
        capsule(2 * i, first.lerpVectors(a, b, 0.26), b, upper, joint);
        capsule(2 * i + 1, b, c, lower, 0.66 * lower);
        fold(i, joint);
        if (i < 2) {
          // Measure each thigh in the pelvis frame. Abducting a straight
          // leg sideways alone should not move the front of the abdomen.
          const axis = first.subVectors(b, a).normalize();
          const bend = MathUtils.smoothstep(axis.dot(up), -0.76, -0.04);
          const under = MathUtils.smoothstep(axis.dot(pelvisFront), 0.09, 0.49);
          const fullness = MathUtils.smoothstep(
            upper / hero.height,
            0.043,
            0.096,
          );
          const load =
            drape *
            bend *
            under *
            gravity *
            softness *
            (0.55 + 0.45 * fullness);
          uniforms.lapLoad.value.setComponent(i, load);
          if (load > 0) {
            // Track the underside separately from the higher waist capsule.
            // These centers follow the same pelvic transform as the fold.
            last.set(
              (i ? 1 : -1) *
                (Math.max(0, fit.foldWidth - 0.72 * padRadius) +
                  0.022 * hero.height * load),
              (0.47 - 0.032 * load) * hero.height,
              fit.foldDepth -
                padRadius +
                (0.022 - 0.014 * settle) * hero.height * load,
            );

            if (state.offsets[0]) last.add(state.offsets[0]);
            last.applyMatrix4(pelvis);
            point(uniforms.lapPad.value[i], last, padRadius);
          }
          c.copy(b);
          b.copy(a);
          at(a, rig.Spine2);
          fold(4 + i, upper);
        } else {
          const elevation = first.subVectors(b, a).normalize().dot(chestUp);
          uniforms.armRelease.value.setComponent(
            i - 2,
            MathUtils.smoothstep(elevation, -0.64, 0.05),
          );
          const knuckle = rig[end.name + "Middle1"];
          if (knuckle) at(first, knuckle).lerp(c, 0.34);
          else first.lerpVectors(b, c, 1.18);
          point(
            uniforms.palmAt.value[i - 2],
            first,
            MathUtils.clamp(
              0.76 * lower,
              0.018 * hero.height,
              0.029 * hero.height,
            ),
          );
        }
      });
      at(a, rig.Hips);
      at(b, rig.Spine1);
      at(c, rig.Neck);
      fold(6, core[1].radius);
      core.forEach(({ bone, radius, left, right }, i) => {
        a.copy(left).applyMatrix4(bone.matrixWorld);
        b.copy(right).applyMatrix4(bone.matrixWorld);
        const shift = state.offsets[[3, 0, 1][i]];
        if (shift) {
          first.copy(shift).applyQuaternion(bone.getWorldQuaternion(rotation));
          a.add(first);
          b.add(first);
        }
        capsule(8 + i, a, b, radius, radius);
        if (i === 1 || i === 2) {
          // Track the facing surfaces, including independent inertial travel.
          front[i - 1]
            .lerpVectors(a, b, 0.5)
            .addScaledVector(
              first
                .set(0, 0, 1)
                .applyQuaternion(bone.getWorldQuaternion(rotation)),
              radius,
            );
        }
      });
      const along = first.subVectors(front[1], front[0]);
      // Only oppose closing motion beyond the standing separation.
      const compression = Math.max(0, fit.frontDistance - along.length());
      point(
        uniforms.torsoContact.value,
        along.normalize(),
        Math.min(0.026 * hero.height, compression),
      );
    },
  };
}

// Applied after skinning in scene coordinates, so the same contact applies
// across different skeleton orientations, garments and shadow passes.
export const contactField = `
#ifdef USE_SKINNING
uniform vec4 palmAt[2],lapPad[2],palmTrace[2];
uniform float compliance;
uniform vec4 capsuleA[12], capsuleB[12];
uniform vec4 bendAt[7], bendIn[7], bendAlong[7];
uniform float poleRadius;
uniform vec3 poleFacing,pelvisUp,pelvisAcross;
uniform vec4 torsoContact;

// Each opposing surface gets one side of a common compression plane.
// Evaluate along the tapered limb at the vertex, not just at the joint.
// A thigh pushing up against the abdomen and the abdomen pushing back
// therefore agree on where to meet, even when one is much larger.
vec4 sectionAt(int i,vec3 p) {
  vec4 a=capsuleA[i],b=capsuleB[i];
  vec3 axis=b.xyz-a.xyz;
  return mix(a,b,clamp(dot(p-a.xyz,axis)/max(1.e-8,dot(axis,axis)),0.,1.));
}
void shareContact(inout vec3 p, inout vec3 n, vec4 a, vec4 b, float owner){
  if(abs(owner)<.01)return;
  vec3 delta=b.xyz-a.xyz;
  float span=length(delta), sum=a.w+b.w, r=min(a.w,b.w);
  if(span>sum+.15*r || span<.0001)return;
  vec3 axis=delta/span;
  // Smaller parts yield proportionally less. Fade through the ends
  // of the contact patch and near connected joints.
  vec3 middle=mix(a.xyz,b.xyz,a.w/sum);
  float d=dot(p-middle,axis);
  vec3 radial=p-middle-d*axis;
  float u=length(radial)/r;
  float load=smoothstep(-.13,.085,(sum-span)/r)*
             smoothstep(.17,.55,span/sum)*abs(owner);
  float patchWeight=load*(1.-smoothstep(.46,1.28,u))*
                 (1.-smoothstep(.48,1.12,abs(d)/r));
  if(patchWeight<=0.)return;
  vec3 toward=sign(owner)*axis;
  float intrusion=d*sign(owner);
  // Smooth positive part keeps a small amount of thickness at contact.
  float push=.5*(intrusion+sqrt(intrusion*intrusion+.000625*r*r));
  float dent=patchWeight*min(.57*r,push);
  p-=toward*dent;
  // Move displaced volume out along the rim. The response vanishes
  // into the same untouched surface on either side of the joint.
  float rim=smoothstep(.12,.78,u)*(1.-smoothstep(.8,1.35,u));
  p+=radial*(.21+.24*compliance)*rim*(dent/r+.045*patchWeight);
  float face=smoothstep(-.16,.55,dot(n,toward));
  n=mix(n,toward,.76*face*patchWeight*smoothstep(-.19,.04,intrusion/r));
}

vec3 poseContact(vec3 p, inout vec3 n) {
  vec4 w=contactWeights;
  float trunk=clamp(1.-dot(w,vec4(1.)),0.,1.);
  vec3 shift=vec3(0.);
  vec3 bindPoint=position/bodyHeight;
  float pad=trunk*(1.-smoothstep(.027,.083,abs(bindPoint.x)))*
    (1.-smoothstep(.04,.095,abs(bindPoint.y-.413)))*
    smoothstep(.009,.049,bindPoint.z)*(1.-smoothstep(.11,.178,bindPoint.z));
  float settledFold=supine.y*trunk*band(bindPoint.y,.302,.388,.51,.637)*
      smoothstep(.061,.139,bindPoint.z);
  // Round the outside of the hinge and gather the compressed material
  // into two shoulders either side of a narrow crease on the inside.
  for(int i=0;i<7;i++){
    float flex=bendIn[i].w;
    if(flex<.001) continue;
    float owner=i<4?w[i]:(i<6?w[i-4]+trunk:trunk);
    vec3 d=(p-bendAt[i].xyz)/bendAt[i].w;
    float amp=owner*flex*(1.-smoothstep(.56,2.6,dot(d,d)));
    // Do not imprint both hip creases across the middle of the pelvis.
    if(i==4||i==5)amp*=1.-max(.88*pad,settledFold);
    if(amp<=0.)continue;
    vec3 axis=bendAlong[i].xyz;
    vec3 dir=bendIn[i].xyz;
    float inner=smoothstep(-.18,.58,dot(d,dir));
    float t=dot(d,axis);
    float crease=exp(-28.*t*t);
    float bulge=exp(-4.*t*t);
    float height=mix(-.22*bulge,.18*bulge-.33*crease,inner);
    shift+=amp*bendAt[i].w*dir*height;
    float slope=mix(1.76*bulge,18.48*crease-1.44*bulge,inner)*t;
    n-=axis*(amp*slope*dot(dir,n));
  }
  // Linear skinning shortens the outer arc of a bent hip. Spread the
  // correction across the seat and proximal thigh, outside the narrow
  // joint crease. Weight each side by its own flexion and measured radius.
  float lateralHip=abs(bindPoint.x);
  float rear=(1.-smoothstep(-.075,-.008,bindPoint.z))*
    smoothstep(.001,.031,lateralHip)*(1.-smoothstep(.067,.216,lateralHip))*
    smoothstep(.275,.395,bindPoint.y)*(1.-smoothstep(.433,.605,bindPoint.y));
  if(rear>0.){
    for(int j=0;j<2;j++){
      float radius=bendAt[j+4].w;
      float load=smoothstep(.048,.097,radius/bodyHeight);
      float signX=sign(dot(bendAt[j+4].xyz-bendAt[5-j].xyz,pelvisAcross));
      float side=step(0.,bindPoint.x*signX);
      float influence=w[j]+side*trunk;
      float arc=rear*influence*load*bendIn[j+4].w;
      // Restore some medial volume as the thigh rolls outwards.
      float spread=smoothstep(.1,.63,abs(dot(bendIn[j+4].xyz,pelvisAcross)));
      float medial=spread*(1.-smoothstep(.05,.111,lateralHip));
      shift-=arc*radius*(.19*bendIn[j+4].xyz+.50*pelvisUp+
                            .26*medial*signX*pelvisAcross);
    }
  }
  float heightInBind=position.y/bodyHeight;
  float frontMask=trunk*smoothstep(.025,.095,position.z/bodyHeight)*
    (1.-smoothstep(.042,.115,abs(heightInBind-.645)));
  shift+=frontMask*torsoContact.xyz*torsoContact.w*
    (smoothstep(.612,.678,heightInBind)-.5);
  // A folded thigh supports the abdomen from below. Follow the pelvis
  // through rolls and inversions. Lift each side in proportion to how
  // much of the thigh is actually under this part of the overhang.
  float lip=trunk*smoothstep(.108,.188,bindPoint.z)*
    smoothstep(.31,.395,bindPoint.y)*(1.-smoothstep(.405,.702,bindPoint.y));
  if(lip>0.||pad>0.){
    vec3 forward=cross(pelvisAcross,pelvisUp);
    float load=0.,pressure=0.,squeeze=0.,folded=0.;
    for(int k=0;k<=2;k+=2){
      vec3 thigh=capsuleB[k].xyz-capsuleA[k].xyz;
      vec3 path=thigh/max(.0001,length(thigh));
      float reach=smoothstep(.17,.78,dot(path,forward));
      float rise=smoothstep(-.83,.04,dot(path,pelvisUp));
      float lateral=dot(capsuleA[k].xyz+.36*thigh-p,pelvisAcross);
      float support=1.-smoothstep(.3,1.95,abs(lateral)/capsuleA[k].w);
      float u=clamp(dot(p-capsuleA[k].xyz,path)/max(.0001,length(thigh)),0.,1.);
      vec4 nearLeg=mix(capsuleA[k],capsuleB[k],u);
      float gap=length(p-nearLeg.xyz)/max(.0001,nearLeg.w);
      float contact=1.-smoothstep(.56,1.22,gap);
      pressure+=contact;
      folded+=rise*reach*contact;
      squeeze+=contact*clamp(dot(nearLeg.xyz-p,pelvisAcross)/max(.0001,nearLeg.w),-1.,1.);
      load+=rise*reach*support*(1.-smoothstep(.52,1.62,gap));
    }
    // Redirect opposing thigh pressure into the free surface.
    shift+=bodyHeight*pad*(1.-settledFold)*(.008*(1.-exp(-pressure))*(forward-.45*pelvisUp)
      +.019*pelvisUp*(1.-exp(-folded))
      -.009*pelvisAcross*squeeze/(1.+pressure));
    // On the back, allow only local penetration correction below.
    float compression=(1.-exp(-1.6*load))*lip*(1.-.83*lapAt(bindPoint.x))*(1.-supine.x);
    shift+=bodyHeight*compression*(.052*pelvisUp+
      .011*forward+.014*pelvisAcross*clamp(bindPoint.x*11.,-1.,1.));
  }
  p+=shift;
  // Blend simultaneous contacts, so two neighbouring proxies cannot
  // double the push. A low ridge around each contact redistributes volume.
  vec3 correction=vec3(0.);
  vec3 flatten=vec3(0.);
  float total=0.;
  for(int i=0;i<12;i++){
    float weight;
    if(i<8){
      float own=w[i/2];
      weight=1.-smoothstep(.01,.62,own);
      if(i==0||i==2)weight*=1.-trunk*(1.-smoothstep(.49,.565,position.y/bodyHeight));
      if(i==4||i==6)weight*=1.-trunk*smoothstep(.738,.8,position.y/bodyHeight);
    }else{
      weight=1.-trunk;
      if(i==8)weight*=1.-(w.x+w.y);
      if(i==9)weight*=1.-(w.x+w.y)*smoothstep(.38,.495,position.y/bodyHeight);
      if(i==10)weight*=1.-(w.z+w.w)*smoothstep(.70,.79,position.y/bodyHeight);
    }
    if(weight<.001)continue;
    vec4 a=capsuleA[i],b=capsuleB[i];
    vec3 axis=b.xyz-a.xyz;
    float u=clamp(dot(p-a.xyz,axis)/max(1.e-8,dot(axis,axis)),0.,1.);
    vec4 center=mix(a,b,u);
    vec3 d=p-center.xyz;
    float radius=center.w;
    if(dot(d,d)>1.5*radius*radius)continue;
    float dist=length(d);
    vec3 normal=d/max(.0001,dist);
    float depth=1.-dist/radius;
    float response=weight*smoothstep(-.2,.12,depth);
    // Yield progressively as tissue compresses. Spread the displacement
    // along the limb instead of capping the dent at a hard threshold.
    float squeeze=.35*(1.-exp(-max(depth,0.)*2.65))*mix(1.,.83,compliance);
    // Use the same position field on both sides of a split UV/normal seam.
    vec3 sideways=axis*(.5-u)/max(length(axis),.0001);
    correction+=response*radius*(normal*squeeze-(.04+.105*compliance)*sideways*smoothstep(-.18,.24,depth));
    flatten-=normal*response*smoothstep(.0,.23,depth)*.72;
    total+=response;
  }
  // The wrist capsules stop before the palm. Add pressure under each
  // hand, excluding its own arm and attenuating around the boundary.
  for(int j=0;j<2;j++){
    vec4 palm=palmAt[j];
    vec3 d=p-palm.xyz;
    float dist=length(d);
    float r=dist/max(.0001,palm.w);
    float press=(1.-smoothstep(.02,.46,w[j+2]))*(1.-smoothstep(.62,1.22,r));
    vec3 away=d/max(.0001,dist);
    correction+=press*palm.w*away*(.36+.12*compliance)*(1.-r);
    flatten-=away*press*.51;
    total+=press;
  }
  p+=correction/max(1.,total);
  n+=flatten/max(1.,total);
  // Resolve the active pairs after inertia, hinge rounding and the
  // broad collision pass. Ignore the sockets where surfaces are joined.
  float bellyZone=trunk*smoothstep(.40,.52,bindPoint.y);
  float legZone=1.-smoothstep(.405,.49,bindPoint.y);
  float shoulder=1.-smoothstep(.69,.795,bindPoint.y);
  vec4 abdomen=sectionAt(9,p);
  for(int side=0;side<2;side++){
    float leg=w[side]*legZone;
    float arm=w[side+2];
    vec4 thigh=sectionAt(side*2,p);
    float folded=smoothstep(.12,.56,bendIn[side+4].w);
    shareContact(p,n,thigh,abdomen,folded*(leg-bellyZone));
    if(lapLoad[side]>0.){
      // Split pressure with the thigh, fading at the hip socket and
      // across the transition to the existing waist contact patch.
      float fold=trunk*band(bindPoint.y,.27,.37,.48,.58)*smoothstep(.08,.16,bindPoint.z);
      shareContact(p,n,thigh,lapPad[side],lapLoad[side]*(leg-fold));
    }
    if(arm+leg+trunk<.01)continue;
    vec4 forearm=sectionAt(5+side*2,p);
    shareContact(p,n,forearm,thigh,arm-leg);
    shareContact(p,n,forearm,abdomen,arm-trunk);
    shareContact(p,n,sectionAt(4+side*2,p),sectionAt(10,p),shoulder*(arm-trunk));
  }
  shareContact(p,n,sectionAt(0,p),sectionAt(2,p),legZone*(w.x-w.y));
  // Resolve remaining shallow pole and floor contacts last. Preserve a
  // small separation through the contact layer for fitted garments.
  if(poleRadius>0.){
    // Keep the trunk on one side even when spring travel or the thigh
    // lift crosses the pole axis. Pure radial projection splits a fold.
    float contact=max(lip,smoothstep(.13,.68,trunk));
    float tangent=abs(dot(p.xz,vec2(-poleFacing.z,poleFacing.x)));
    float plane=dot(p,poleFacing);
    float solve=contact*(1.-smoothstep(poleRadius,3.8*poleRadius,tangent));
    // Leave room for the chord between vertices on coarser triangles.
    float margin=mix(.012,.055,contact);
    p+=poleFacing*max(0.,poleRadius*(1.+margin)-plane)*solve;
    float r=length(p.xz);
    vec2 outward=p.xz/max(r,.00001);
    float overlap=poleRadius-r;
    float pressure=smoothstep(-.15*poleRadius,.27*poleRadius,overlap);
    float gather=(w.z+w.w)*(1.-smoothstep(1.18,1.65,r/poleRadius));
    p.xz+=outward*max(overlap+margin*poleRadius,min(0.,overlap)*.65*gather);
    n.xz-=outward*(.48*pressure);
  }
  // Flatten knees and hands gradually into the floor. Use the same
  // field for skin, clothes and shadow geometry.
  float band=bodyHeight*(.006+.01*compliance);
  float grounded=1.-smoothstep(0.,band,p.y);
  p.y=max(p.y,0.)*(1.-.62*grounded);
  n=mix(n,vec3(0.,-1.,0.),.65*grounded*max(0.,-n.y));
  return p;
}
#endif
`;
export const contactPass = `
#ifdef USE_SKINNING
  vec3 contactPoint=(modelMatrix*vec4(transformed,1.)).xyz;
  mat3 toWorld=mat3(modelMatrix);
  vec3 contactNormal=normalize(toWorld*objectNormal);
  transformed+=inverse(toWorld)*(poseContact(contactPoint,contactNormal)-contactPoint);
  #if defined(STANDARD) && !defined(FLAT_SHADED)
    vNormal=normalize(mat3(viewMatrix)*contactNormal);
  #endif
#endif
`;
