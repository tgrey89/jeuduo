/* Image finale : rendu en haute dynamique, halo des projecteurs, étalonnage télé, netteté. Si le téléphone ne sait pas faire, rendu direct. */
import * as THREE from 'three';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makePost(R) {
  const gl = R.getContext(),
    ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const S = { on: ok, bloom: true },
    sc = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  q.frustumCulled = false;
  sc.add(q);
  const opt = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  };
  const mk = (u, fs) =>
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: VS,
      fragmentShader: 'varying vec2 v;' + fs,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  let main,
    a,
    b,
    c,
    d,
    W = 0,
    H = 0;
  const bright = mk(
    { t: { value: null }, p: { value: new THREE.Vector2() } },
    `uniform sampler2D t;uniform vec2 p;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*p;vec3 c=min(texture2D(t,v+o).rgb,vec3(24.));float l=max(c.r,max(c.g,c.b)),k=1./(1.+l);s+=c*max(0.,l-1.05)/max(l,1e-4)*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,
  );
  const blur = mk(
    { t: { value: null }, p: { value: new THREE.Vector2() } },
    `uniform sampler2D t;uniform vec2 p;void main(){vec3 s=texture2D(t,v).rgb*.227;s+=(texture2D(t,v+p*1.385).rgb+texture2D(t,v-p*1.385).rgb)*.316;s+=(texture2D(t,v+p*3.231).rgb+texture2D(t,v-p*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}`,
  );
  const fin = mk(
    {
      t: { value: null },
      b1: { value: null },
      b2: { value: null },
      p: { value: new THREE.Vector2() },
      e: { value: 1 },
      g: { value: 0 },
      k: { value: 1 },
    },
    `uniform sampler2D t,b1,b2;uniform vec2 p;uniform float e,g,k;
    vec3 aces(vec3 x){x*=e;mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;vec3 a=x*(x+.0245786)-.000090537,c=x*(.983729*x+.432951)+.238081;return clamp(B*(a/c),0.,1.);}
    vec3 at(vec2 u){return texture2D(t,u).rgb;}
    void main(){vec2 q0=v-.5,ca=q0*dot(q0,q0)*.0028;vec3 c=vec3(at(v+ca).r,at(v).g,at(v-ca).b),bl=texture2D(b1,v).rgb*.75+texture2D(b2,v).rgb*.65;vec3 h=aces(c+bl*k);
      vec3 n=aces((at(v+vec2(p.x,0.))+at(v-vec2(p.x,0.))+at(v+vec2(0.,p.y))+at(v-vec2(0.,p.y)))*.25+bl*k);h=clamp(h+(h-n)*.42,0.,1.);
      float l=dot(h,vec3(.2126,.7152,.0722));h=mix(vec3(l),h,.97);h=mix(h,h*h*(3.-2.*h),.16);h+=vec3(-.003,.002,.010)*(1.-l)*(1.-l);h*=vec3(1.012,1.,.985);
      vec2 q=v-.5;h*=1.-dot(q,q)*.42;h=clamp(h,0.,1.);h=mix(h*12.92,1.055*pow(h,vec3(1./2.4))-.055,step(.0031308,h));
      h+=(fract(sin(dot(gl_FragCoord.xy+g,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(h,1.);}`,
  );
  const size = () => {
    const s = R.getDrawingBufferSize(new THREE.Vector2());
    if (s.x === W && s.y === H) return;
    W = s.x;
    H = s.y;
    for (const r of [main, a, b, c, d]) if (r) r.dispose();
    main = new THREE.WebGLRenderTarget(W, H, { ...opt, depthBuffer: true, samples: 4 });
    const w = Math.max(2, W >> 2),
      h = Math.max(2, H >> 2);
    a = new THREE.WebGLRenderTarget(w, h, opt);
    b = new THREE.WebGLRenderTarget(w, h, opt);
    c = new THREE.WebGLRenderTarget(w >> 2 || 1, h >> 2 || 1, opt);
    d = new THREE.WebGLRenderTarget(w >> 2 || 1, h >> 2 || 1, opt);
  };
  const pass = (m, to) => {
    q.material = m;
    R.setRenderTarget(to);
    R.render(sc, cam);
  };
  S.render = (scene, camera, T) => {
    if (!S.on) {
      R.setRenderTarget(null);
      R.render(scene, camera);
      return;
    }
    size();
    R.setRenderTarget(main);
    R.clear();
    R.render(scene, camera);
    const sh = R.shadowMap.autoUpdate;
    R.shadowMap.autoUpdate = false;
    if (S.bloom) {
      bright.uniforms.t.value = main.texture;
      bright.uniforms.p.value.set(1 / W, 1 / H);
      pass(bright, a);
      const bl = (x, y) => {
        for (let i = 0; i < 2; i++) {
          blur.uniforms.t.value = x.texture;
          blur.uniforms.p.value.set(1 / x.width, 0);
          pass(blur, y);
          blur.uniforms.t.value = y.texture;
          blur.uniforms.p.value.set(0, 1 / x.height);
          pass(blur, x);
        }
      };
      bl(a, b);
      blur.uniforms.t.value = a.texture;
      blur.uniforms.p.value.set(1 / a.width, 1 / a.height);
      pass(blur, c);
      bl(c, d);
    }
    const u = fin.uniforms;
    u.t.value = main.texture;
    u.b1.value = a.texture;
    u.b2.value = c.texture;
    u.p.value.set(1 / W, 1 / H);
    u.e.value = R.toneMappingExposure / 0.6;
    u.g.value = ((T * 60) % 97) | 0;
    u.k.value = S.bloom ? 1 : 0;
    pass(fin, null);
    R.shadowMap.autoUpdate = sh;
  };
  return S;
}
/* Lumière ambiante d'un stade de nuit : quatre mâts, bandeaux sous les toits, reflet vert de la pelouse. */
export function nightEnv(R) {
  const s = new THREE.Scene(),
    box = (w, h, x, y, z, c, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 1, 0);
      s.add(m);
    };
  s.background = new THREE.Color(0x0b1120);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(9, 5, x * 24, 17, z * 29, 0xf3f7ff, 42);
  for (const z of [-1, 1]) box(56, 1, 0, 13, z * 30, 0xeaf1ff, 7);
  for (const x of [-1, 1]) box(70, 1, x * 24, 13, 0, 0xeaf1ff, 7);
  for (const z of [-1, 1]) box(60, 9, 0, 5, z * 30, 0x3a3432, 1);
  for (const x of [-1, 1]) box(76, 9, x * 25, 5, 0, 0x3a3432, 1);
  const g = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.075, 0.13, 0.035) }),
  );
  g.rotation.x = -Math.PI / 2;
  g.position.y = -1.2;
  s.add(g);
  const p = new THREE.PMREMGenerator(R),
    t = p.fromScene(s, 0.035, 0.1, 100).texture;
  p.dispose();
  return t;
}
