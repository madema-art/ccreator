import * as T from "three";
// Each room has a sky and floor bounce, a wide emitter and a secondary
// practical. Values are linear HDR radiances, not display colors.
export const rooms = {
  "Photo studio": ["#435264", "#10141a", "#fff4e7", "#daeaff", -0.69, 0.46, 5],
  "Living room": ["#927969", "#30242b", "#ffcc97", "#ff9462", 0.88, 0.39, 3.8],
  "Dressing room": [
    "#85656a",
    "#241923",
    "#ffd9ae",
    "#fff2db",
    -0.48,
    0.18,
    4.6,
  ],
  "Daylight loft": [
    "#a6becc",
    "#484e5a",
    "#dff1ff",
    "#fff3cf",
    1.21,
    0.66,
    6.2,
  ],
  Nightclub: ["#28204b", "#0c0919", "#9574ff", "#ff3773", -0.93, 0.21, 7.4],
};
function environment(name) {
  const [a, b, key, rim, x, w, power] = rooms[name];
  const sky = new T.Color(a),
    ground = new T.Color(b),
    lamp = new T.Color(key),
    edge = new T.Color(rim),
    c = new T.Color();
  const width = 256,
    height = 128,
    pixels = new Uint16Array(width * height * 4);
  let index = 0;
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const u = (i / width - 0.5) * Math.PI * 2,
        y = j / height;
      c.copy(ground).lerp(sky, T.MathUtils.smoothstep(y, 0.24, 0.78));
      let panel = Math.abs(u - x) < w && y > 0.43 && y < 0.83;
      if (
        name === "Daylight loft" &&
        (Math.abs(u - x) < 0.018 || Math.abs(y - 0.62) < 0.009)
      )
        panel = false;
      if (name === "Dressing room")
        panel =
          Math.hypot(Math.abs(u) - 0.59, (((y * 27) % 2) - 1) * 0.13) < 0.092 &&
          y > 0.34 &&
          y < 0.72;
      if (panel) c.add(lamp.clone().multiplyScalar(power));
      if (Math.abs(u + 1.93 * x) < 0.16 && y > 0.32 && y < 0.69)
        c.add(edge.clone().multiplyScalar(power * 0.85));
      for (const value of [c.r, c.g, c.b, 1])
        pixels[index++] = T.DataUtils.toHalfFloat(value);
    }
  const map = new T.DataTexture(
    pixels,
    width,
    height,
    T.RGBAFormat,
    T.HalfFloatType,
  );
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  return map;
}
export const grades = {
  Neutral: [1, 1, 1],
  Warm: [1.09, 1, 0.9],
  Cool: [0.9, 1, 1.11],
  Film: [1.05, 0.99, 0.91],
  Mono: [1, 1, 1],
};
export function optics(renderer, scene, camera, orbit) {
  const render = () => renderer.render(scene, camera);
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  let previous = new T.FramebufferTexture(1, 1);
  const quad = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const shader = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      frameImage: { value: target.texture },
      historyImage: { value: previous },
      depthImage: { value: target.depthTexture },
      limits: { value: new T.Vector2(camera.near, camera.far) },
      pixel: { value: new T.Vector2() },
      controls: { value: new T.Vector4() },
      balance: { value: new T.Vector3() },
      grade: { value: 0 },
    },
    vertexShader: `varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 coord;
 uniform sampler2D depthImage,frameImage,historyImage;
 uniform vec2 limits,pixel;
 uniform vec3 balance;
 uniform vec4 controls;
 uniform float grade;
 float distanceAt(vec2 p){
 float d=texture2D(depthImage,p).x;
 return limits.x*limits.y/(limits.y-d*(limits.y-limits.x));
 }
 void main(){
 vec4 sampleColor=texture2D(frameImage,coord);
 float z=distanceAt(coord);
 float radius=controls.y*min(1.,abs(1.-controls.x/z));
 if(radius>.35){
 float count=1.;
 for(int i=0;i<16;i++){
 float a=float(i)*2.39996;
 vec2 p=coord+vec2(cos(a),sin(a))*pixel*sqrt((float(i)+.5)/16.)*radius;
 float weight=1.-smoothstep(.025,.14,abs(distanceAt(p)-z)/z);
 sampleColor+=texture2D(frameImage,p)*weight;
 count+=weight;
 }
 sampleColor/=count;
 }
 vec3 c=sampleColor.rgb*balance*controls.z;
 if(grade>1.5)c=vec3(dot(c,vec3(.2126,.7152,.0722)));
 else if(grade>.5)c=mix(vec3(.022,.03,.043),c*1.15/(1.+.31*c),.97)*(1.-.54*dot(coord-.5,coord-.5));
 gl_FragColor=vec4(c,sampleColor.a);
 #include <colorspace_fragment>
 if(controls.w>0.)gl_FragColor=mix(gl_FragColor,texture2D(historyImage,coord),controls.w);
 }`,
  });
  quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
  let map,
    room,
    history = false;
  return function draw(s, changed) {
    if (!s || s.quality === "Live") {
      history = false;
      render();
      return;
    }
    const old = [
      scene.environment,
      scene.environmentIntensity,
      scene.background,
      scene.backgroundBlurriness,
      scene.backgroundIntensity,
    ];
    try {
      if (hdr && s.bounce) {
        if (room !== s.room) {
          map?.dispose();
          map = environment(s.room);
          room = s.room;
        }
        scene.environment = map;
        scene.environmentIntensity = s.bounce * 0.005;
        if (s.backdrop) {
          scene.background = map;
          scene.backgroundBlurriness = 0.54;
          scene.backgroundIntensity = 0.53;
        }
      }
      const w = renderer.domElement.width,
        h = renderer.domElement.height;
      if (target.width !== w || target.height !== h) {
        history = false;
        target.setSize(w, h);
        previous.dispose();
        previous = new T.FramebufferTexture(w, h);
        shader.uniforms.historyImage.value = previous;
      }
      renderer.setRenderTarget(target);
      render();
      renderer.setRenderTarget(null);
      const u = shader.uniforms,
        cinema = s.quality === "Cinematic";
      u.pixel.value.set(1 / w, 1 / h);
      u.controls.value.set(
        Math.max(0.05, orbit.getDistance() - 0.08 + s.focus * 0.005),
        cinema ? s.aperture * 0.165 : 0,
        Math.pow(2, s.exposure / 50),
        cinema && history && !changed ? s.shutter * 0.005 : 0,
      );
      u.grade.value = s.grade === "Mono" ? 2 : s.grade === "Film" ? 1 : 0;
      u.balance.value.fromArray(grades[s.grade]);
      renderer.render(quad, lens);
      history = cinema && s.shutter > 0;
      if (history) renderer.copyFramebufferToTexture(previous);
    } finally {
      renderer.setRenderTarget(null);
      [
        scene.environment,
        scene.environmentIntensity,
        scene.background,
        scene.backgroundBlurriness,
        scene.backgroundIntensity,
      ] = old;
    }
  };
}
