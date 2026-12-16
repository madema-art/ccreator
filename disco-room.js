import * as T from "three";

// One cylindrical club wall and its virtual reflection, in dancer heights.
// Project onto the same radius from every viewing angle, even when orbiting.
// The real floor still writes depth, so the performer and pole occlude it.
const club = `
uniform float clock, pulse, energy, power;
uniform vec3 blue, pink;
uniform vec2 shadow;
uniform float height;
varying vec3 world;
const float pi=3.14159265;
float hash(vec2 v){return fract(sin(dot(v,vec2(117.19,283.7)))*43758.54);}
float neon(float d,float size){
  return .65*exp(-d*size)+.35*exp(-d*size*.15);
}
vec3 clubWall(vec3 p){
  float angle=atan(p.x,-p.z)/pi;
  float y=p.y;
  float x=angle*6.;
  float a=fract(x+.5)-.5;
  float side=sin(pi*x+clock*.37)*.5+.5;
  vec3 light=mix(blue,pink,side);
  vec3 shade=vec3(.006,.003,.018)+light*.05*exp(-abs(y-.7));
  float ring=length(vec2(a*2.78,(y-.58)));
  float arc=abs(ring-1.005);
  float band=min(arc,abs(arc-.094));
  float tube=neon(band,196.)*smoothstep(.46,.62,y);
  shade+= (.83*light+.09)*tube*(1.+pulse*.44);
  shade+= light*.15*exp(-arc*4.);
  // Staggered banks of LED equalizers on either side of each bay.
  float strip=floor(x*40.);
  float amp=.16+(.17+.44*energy)*(.5+.5*sin(strip*1.73+clock*2.7));
  float bar=1.-smoothstep(.13,.23,abs(fract(x*40.)-.5));
  bar*=1.-smoothstep(.31,.48,abs(fract(y*28.)-.5));
  bar*=smoothstep(.16,.36,abs(a))*smoothstep(.06,.15,y)*(1.-smoothstep(amp,amp+.06,y));
  shade+=bar*light*1.8;
  shade+=light*(.08+.42*pulse)*exp(-abs(y-.1)*8.);
  shade+=light*neon(abs(y-.06),150.);
  // Soft-edged moving shafts of light, with a bright lamp at each origin.
  for(int j=0;j<2;j++){
    float signX=j==0?1.:-1.;
    float dy=1.82-y;
    float dist=abs(a*2.78-signX*(.81-dy*(.36+.29*sin(clock*.86+signX*.92+floor(x+.5)*1.9))));
    float w=.03+.103*max(0.,dy);
    float beam=1.-smoothstep(.18,1.3,dist/w);
    float glow=length(vec2(dist,dy));
    vec3 tint=j==0?pink:blue;
    shade+=(.015+tint)*beam*(1.-smoothstep(.38,.5,abs(a)))*(.2+energy*.16)*smoothstep(-.01,.06,dy)*exp(-dy*.45);
    shade+=(tint+.28)*(1.-smoothstep(.38,.5,abs(a)))*(neon(glow,18.)+1.8*neon(glow,76.));
  }
  // Mirror-ball glints.
  vec2 uv=vec2(x*32.,y*12.);
  float h=hash(floor(uv));
  float r=length(fract(uv)-.5);
  shade+=step(.86,h)*exp(-r*16.)*(light+.32)*(.61+.53*sin(clock*1.8+h*372.));
  return shade*(.65+.35*power)* (1.-smoothstep(2.28,3.99,y));
}
void main(){
  vec3 eye=cameraPosition/height;
  vec3 ray=normalize(world-eye);
  bool floorHit=world.y<0.;
  vec2 d=ray.xz;
  float b=dot(eye.xz,d);
  float t=(sqrt(max(0.,b*b-dot(d,d)*(dot(eye.xz,eye.xz)-29.16)))-b)/max(dot(d,d),.00001);
  vec3 p=eye+ray*t;
  if(floorHit)p.y=-p.y;
  vec3 col=clubWall(p);
  if(floorHit){
    vec2 q=world.xz;
    float r=length(q);
    vec2 grid=abs(fract(q/.37+.5)-.5);
    vec2 aa=max(fwidth(q/.37),vec2(.0001));
    vec2 line=1.-smoothstep(vec2(.0),aa+.014,.5-grid);
    line*=min(vec2(1.),.016/aa);
    float seam=max(line.x,line.y);
    float angle=atan(q.x,-q.y);
    vec3 tint=mix(blue,pink,.5+.5*sin(angle*3.+clock*.37));
    float ring=min(abs(r-1.04),abs(r-1.08));
    float segments=smoothstep(.03,.09,fract(angle*12./pi+clock*.19));
    col=col*(.13+.27*smoothstep(.2,3.,r))+
        vec3(.012,.009,.027)+tint*(.016+.052*energy);
    col*=1.-seam*.65;
    col+=tint*(.075+.12*pulse)*exp(-abs(r-1.)*4.);
    col+=neon(ring,220.)*(tint+.13)*(.8+.7*segments);
    col+=tint*neon(abs(r-1.85),140.)*.64;
    col*=1.-.85*exp(-dot(q-shadow,q-shadow)*17.);
  }
  gl_FragColor=vec4(col*(.18+.82*power),1.);
  #include <colorspace_fragment>
}`;
export function discoRoom(scene, hero) {
  const h = hero.height;
  const hidden = scene.children.filter((o) => o.isLight && o.visible);
  hidden.forEach((o) => (o.visible = false));
  const group = new T.Group();
  group.scale.setScalar(h);
  scene.add(group);
  const uniforms = {
    blue: { value: new T.Color("#318aff") },
    pink: { value: new T.Color("#ff2586") },
    height: { value: h },
    clock: { value: 0 },
    pulse: { value: 0 },
    energy: { value: 0 },
    power: { value: 1 },
    shadow: { value: new T.Vector2() },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `varying vec3 world;
      void main(){world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: club,
  });
  const wall = new T.Mesh(
    new T.CylinderGeometry(5.4, 5.4, 6, 128, 1, true),
    material,
  );
  wall.geometry.translate(0, 3, 0);
  const floor = new T.Mesh(new T.CircleGeometry(5.405, 128), material);
  floor.geometry.rotateX(-Math.PI / 2);
  floor.geometry.translate(0, -0.003, 0);
  const sky = new T.Mesh(new T.CircleGeometry(5.405, 128), material);
  sky.geometry.rotateX(Math.PI / 2);
  sky.geometry.translate(0, 6, 0);
  group.add(wall, floor, sky);
  const ambient = new T.HemisphereLight(0xffedf9, 0xa191ff, 0.79);
  const key = new T.DirectionalLight(0xffebdb, 1.84);
  const left = new T.DirectionalLight(0xff308a);
  const right = new T.DirectionalLight(0x31cdff);
  group.add(ambient, key, left, right);
  const focus = new T.Vector3();
  const hip = hero.scene.getObjectByName("Hips");
  return {
    draw(beat, level, power, camera) {
      const pulse = Math.exp(-4 * (beat % 1));
      const time = beat * 0.47;
      uniforms.clock.value = time;
      uniforms.energy.value = level;
      uniforms.pulse.value = pulse;
      uniforms.power.value = power;
      (hip ?? hero.scene).getWorldPosition(focus);
      uniforms.shadow.value.set(focus.x / h, focus.z / h);
      key.position.copy(camera.position);
      key.position.y += 2 * h;
      key.position.x -= h;
      left.position.set(
        -3,
        1.7 + Math.sin(time),
        -1.4 + 2 * Math.cos(time * 0.76),
      );
      right.position.set(
        2.7,
        2 + Math.cos(time),
        -1.4 - 1.8 * Math.sin(time * 0.91),
      );
      left.intensity = power * (2.1 + 1.2 * level + 0.7 * pulse);
      right.intensity = power * (1.8 + 1.2 * level + 0.64 * pulse);
    },
    dispose() {
      hidden.forEach((o) => (o.visible = true));
      group.removeFromParent();
      for (const mesh of [wall, floor, sky]) mesh.geometry.dispose();
      material.dispose();
      for (const light of [key, left, right]) light.dispose();
    },
  };
}
