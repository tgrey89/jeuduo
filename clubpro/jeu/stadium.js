/* Stade de nuit : pelouse, buts et filets, panneaux LED, tribunes, public, projecteurs. */
import * as THREE from 'three';
const P = window.SIM.P;
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
const clampU = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
let sd = 11;
const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
/* ----- Pelouse : tout est calculé au pixel (bandes de tonte, lignes, usure), aucune grande image à charger ----- */
const PW = 57,
  PH = 82;
function bladeTex() {
  // brins vus de dessus, motif raccordable ; rouge : clarté, vert : hauteur, bleu : teinte sèche
  const N = 512,
    [c, g] = canvas(N, N);
  g.fillStyle = 'rgb(26,20,60)';
  g.fillRect(0, 0, N, N);
  g.lineCap = 'round';
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 6500; i++) {
      const x = rnd() * N,
        y = rnd() * N,
        a = rnd() * 6.28,
        l = 7 + rnd() * 13,
        h = (k * 70 + 30 + rnd() * 75) | 0,
        v = (50 + k * 48 + rnd() * 60) | 0,
        dry = rnd() < 0.09 ? 210 : (30 + rnd() * 70) | 0;
      g.strokeStyle = `rgb(${v},${h},${dry})`;
      g.lineWidth = 1.1 + rnd() * 1.1;
      for (const ox of [0, x < 20 ? N : x > N - 20 ? -N : 0])
        for (const oy of [0, y < 20 ? N : y > N - 20 ? -N : 0]) {
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo(
            x + ox + Math.cos(a) * l * 0.5 + rnd() * 3,
            y + oy + Math.sin(a) * l * 0.5,
            x + ox + Math.cos(a + 0.4) * l,
            y + oy + Math.sin(a + 0.4) * l,
          );
          g.stroke();
          if (!ox && !oy) continue;
        }
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}
function cloudTex() {
  // variations larges, motif raccordable
  const N = 256,
    [c, g] = canvas(N, N),
    im = g.createImageData(N, N),
    oct = [4, 8, 16, 32, 64].map((f) => {
      const a = new Float32Array(f * f);
      for (let i = 0; i < a.length; i++) a[i] = rnd();
      return [f, a];
    });
  for (let ch = 0; ch < 3; ch++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let v = 0,
          w = 0,
          p = 1;
        for (const [f, a] of oct) {
          const u = ((x / N) * f + ch * 1.7) % f,
            q = ((y / N) * f + ch * 2.3) % f,
            i = u | 0,
            j = q | 0,
            s = (t) => t * t * (3 - 2 * t),
            fu = s(u - i),
            fv = s(q - j),
            A = (m, n) => a[(n % f) * f + (m % f)];
          v +=
            p *
            ((A(i, j) * (1 - fu) + A(i + 1, j) * fu) * (1 - fv) + (A(i, j + 1) * (1 - fu) + A(i + 1, j + 1) * fu) * fv);
          w += p;
          p *= 0.55;
        }
        im.data[(y * N + x) * 4 + ch] = (v / w) * 255;
        im.data[(y * N + x) * 4 + 3] = 255;
      }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const GRASS_GLSL = `
float lnA(float d,float w){return 1.-smoothstep(.055,.055+w,abs(d));}
float pitchLines(vec2 p,float w){
  vec2 a=abs(p);float m=0.;
  if(a.x<22.56&&a.y<35.06){
    m=max(lnA(a.x-22.5,w),lnA(a.y-35.,w));m=max(m,lnA(p.y,w));m=max(m,lnA(length(p)-6.,w));m=max(m,1.-smoothstep(.13,.13+w,length(p)));
    if(a.y>21.9&&a.x<13.06)m=max(m,max(lnA(a.x-13.,w)*step(22.,a.y+.05),lnA(a.y-22.,w)));
    if(a.y>30.4&&a.x<6.06)m=max(m,max(lnA(a.x-6.,w)*step(30.5,a.y+.05),lnA(a.y-30.5,w)));
    vec2 s=vec2(p.x,a.y-26.);m=max(m,1.-smoothstep(.13,.13+w,length(s)));if(a.y<22.)m=max(m,lnA(length(s)-6.,w));
    m=max(m,lnA(length(a-vec2(22.5,35.))-1.,w));
  }return m;}
float mowDir(vec2 p){float k=1.4;return clamp(sin(p.y*3.14159/5.)*k*3.,-1.,1.);}
float wearAt(vec2 p){vec2 a=abs(p);float g=exp(-(pow(a.x/3.4,2.)+pow((a.y-33.6)/1.7,2.)));float s=.75*exp(-(pow(p.x/.9,2.)+pow((a.y-26.)/.8,2.)));float c=.35*exp(-dot(p,p)/3.);float t=.3*exp(-pow((a.x-23.6)/.5,2.));return max(max(g,s),max(c,t));}
float passage(vec2 p){vec2 a=abs(p);return clamp(.62*exp(-pow(p.x/9.,2.))*(.55+.45*smoothstep(34.,6.,a.y))+.55*exp(-(pow(a.x/8.5,2.)+pow((a.y-29.5)/5.,2.)))+.42*exp(-pow((a.x-20.2)/1.8,2.))*smoothstep(33.,18.,a.y)+.35*exp(-pow((length(p)-1.5)/2.4,2.)),0.,1.);}   // là où ça joue le plus : axe, surfaces, couloirs
vec3 grassColor(vec2 p,float light,float dry,vec3 cl,vec3 vdir){
  float m=mowDir(p),sheen=m*(vdir.x*.95+vdir.z*.4);                                              // l'herbe couchée vers nous paraît sombre, dans l'autre sens claire
  vec3 dk=vec3(.020,.050,.017),lt=vec3(.078,.150,.044);vec3 c=mix(dk,lt,light);
  c*=1.+.17*sheen+.055*m;c*=.91+.18*cl.r;c=mix(c,c*vec3(1.35,1.1,.75),smoothstep(.5,.85,cl.g)*.35);c=mix(c,vec3(.17,.15,.06)*(.4+light),dry*.45);return c;}
`;
/* Ballon actuel : blanc, larges virgules de couleur, coutures fines. */
export function ballTexture() {
  const W = 1024,
    H = 512,
    [c, g] = canvas(W, H),
    im = g.createImageData(W, H),
    f = (1 + Math.sqrt(5)) / 2,
    N = (v) => {
      const l = Math.hypot(...v);
      return v.map((x) => x / l);
    },
    A = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) A.push(N([0, a, b]), N([a, b, 0]), N([b, 0, a]));
  const st = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const th = (y / H) * Math.PI,
        ph = (x / W) * 2 * Math.PI,
        p = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
      let b1 = -2,
        b2 = -2,
        k = 0;
      A.forEach((a, i) => {
        const d = a[0] * p[0] + a[1] * p[1] + a[2] * p[2];
        if (d > b1) {
          b2 = b1;
          b1 = d;
          k = i;
        } else if (d > b2) b2 = d;
      });
      const a = A[k],
        r = Math.acos(Math.min(1, b1)),
        u = N(Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]),
        v = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]],
        an = Math.atan2(p[0] * v[0] + p[1] * v[1] + p[2] * v[2], p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) + r * 3.2;
      let q = ((((an / (2 * Math.PI)) * 3) % 1) + 1) % 1,
        w = Math.abs(q - 0.5) * 2,
        arm = st(0.3, 0.24, w) * st(0.12, 0.2, r) * st(0.6, 0.5, r),
        arm2 = st(0.5, 0.45, w) * st(0.4, 0.36, w) * 0;
      const seam = st(0.022, 0.006, b1 - b2);
      const col = k % 3 === 0 ? [206, 28, 54] : k % 3 === 1 ? [18, 62, 150] : [20, 24, 34];
      let R0 = 246,
        G0 = 247,
        B0 = 249;
      const dot = st(0.085, 0.075, r);
      for (const [m, C] of [
        [arm, col],
        [dot, [24, 28, 38]],
      ]) {
        R0 += (C[0] - R0) * m;
        G0 += (C[1] - G0) * m;
        B0 += (C[2] - B0) * m;
      }
      const sh = 1 - 0.5 * seam,
        i = (y * W + x) * 4;
      im.data[i] = R0 * sh;
      im.data[i + 1] = G0 * sh;
      im.data[i + 2] = B0 * sh;
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function buildStadium(scene, ads) {
  const S = { u: { t: { value: 0 }, ex: { value: 0 } }, nets: [], cages: [] };
  /* pelouse */
  const bt = bladeTex(),
    ct = cloudTex(),
    pm = new THREE.MeshLambertMaterial({ color: 0xffffff });
  pm.onBeforeCompile = (sh) => {
    sh.uniforms.bt = { value: bt };
    sh.uniforms.ct = { value: ct };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D bt,ct;varying vec3 vW;float gH;' + GRASS_GLSL)
      .replace(
        '#include <map_fragment>',
        `
      vec2 gp=vW.xz;vec3 vd=normalize(cameraPosition-vW);float fw=max(length(fwidth(gp))*.75,.004);
      vec3 b1=texture2D(bt,gp*1.35).rgb,b2=texture2D(bt,mat2(.8,-.6,.6,.8)*gp*.47+.37).rgb,cl=texture2D(ct,gp*.0135+.31).rgb,cf=texture2D(ct,gp*.13).rgb,cm=texture2D(ct,mat2(.9,-.43,.43,.9)*gp*.62).rgb;
      float near=1.-smoothstep(6.,34.,length(cameraPosition-vW));gH=mix(b2.g,b1.g,.6);
      float li=clamp((mix(b2.r,b1.r,.62)-.42)*(1.15+.9*near)+.46+(cf.r-.5)*.34+(cm.r-.5)*.42+(cm.b-.5)*.5,0.,1.);
      /* une vraie pelouse n'est jamais unie : l'herbe est fatiguée où l'on joue, plus dense ailleurs, avec des reprises de semis, des zones humides et des mottes arrachées */
      vec3 c1=cl,c2=texture2D(ct,mat2(.77,-.64,.64,.77)*gp*.047+.12).rgb;float pas=passage(gp),fat=smoothstep(.34,.92,pas*(.45+c2.r*.95)+(c1.g-.5)*.55);
      vec3 gc=grassColor(gp,li,smoothstep(.55,.8,mix(b1.b,b2.b,.4))+.35*smoothstep(.56,.72,cm.g),cl,vd);
      gc*=.84+.34*c1.r+(c2.g-.5)*.30;gc=mix(gc,gc*vec3(1.52,1.13,.92)+vec3(.010,.006,.002),fat*.74);gc=mix(gc,gc*vec3(.70,.86,.92),smoothstep(.55,.74,c1.b)*(1.-pas)*.72);gc=mix(gc,gc*vec3(1.22,1.10,.70),smoothstep(.56,.76,c2.b)*.58);
      {vec2 mg=gp*1.15,mi=floor(mg),mf=fract(mg)-.5;float h1=fract(sin(dot(mi,vec2(127.1,311.7)))*43758.5),h2=fract(h1*57.31),h3=fract(h1*191.7);float md=length((mf-vec2(h2-.5,h3-.5)*.6)*vec2(1.,1.5+h2));float mo=step(1.-(.018+.20*pas*pas),h1)*smoothstep(.17+.07*h3,.05,md+(b1.g-.5)*.12);gc=mix(gc,vec3(.090,.070,.036)*(.6+.8*b1.r),mo*.72);}   // mottes
      float we=max(wearAt(gp),.52*smoothstep(.72,1.,pas*(.6+.7*cf.b))),wm=smoothstep(.42,.8,we*(.55+cf.g*.9)+(.5-gH)*.35*we);gc=mix(gc,mix(vec3(.085,.062,.032),vec3(.15,.115,.06),b1.r),wm*.85);
      float lm=pitchLines(gp,fw)*(.72+.28*cf.b);lm*=mix(1.,smoothstep(.12,.42,gH+.1),near*.75);gc=mix(gc,vec3(.62,.66,.58)*(.72+.4*li),lm*.93);
      gc*=mix(1.,.62+.62*gH,near*.8);diffuseColor.rgb=gc;`,
      )
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.27,.30,.38);',
      );
  };
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pm);
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  scene.add(pitch);
  /* brins en relief : un tapis qui suit la caméra quand elle est basse */
  const NB = 5200,
    LB = 9,
    bg = new THREE.InstancedBufferGeometry();
  bg.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        -0.5, 0, 0, 0.5, 0, 0, 0.15, 1, 0.3, -0.3, 0, 0.8, 0.6, 0, 0.9, 0.9, 0.8, 1.3, -1.1, 0, -0.3, -0.2, 0, -0.5,
        -1.2, 0.9, -1,
      ],
      3,
    ),
  );
  {
    const o = new Float32Array(NB * 4);
    for (let i = 0; i < NB; i++) o.set([rnd() * LB, rnd() * LB, rnd() * 6.283, rnd()], i * 4);
    bg.setAttribute('sd', new THREE.InstancedBufferAttribute(o, 4));
    bg.instanceCount = NB;
  }
  const bm = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      c: { value: new THREE.Vector2() },
      t: S.u.t,
      ct: { value: ct },
      pl: { value: Array.from({ length: 6 }, () => new THREE.Vector2(99, 99)) },
      L: { value: 1 },
    },
    vertexShader:
      `attribute vec4 sd;uniform vec2 c;uniform float t;uniform sampler2D ct;uniform vec2 pl[6];varying vec3 vc;` +
      GRASS_GLSL +
      `
      void main(){vec2 g=c+mod(sd.xy-c+${(LB / 2).toFixed(1)},${LB.toFixed(1)})-${(LB / 2).toFixed(1)};float e=1.-smoothstep(${(LB * 0.34).toFixed(2)},${(LB * 0.49).toFixed(2)},length(g-c));
      float s=sin(sd.z),k=cos(sd.z);vec3 q=position;q.xz=mat2(k,-s,s,k)*q.xz;float w=wearAt(g);float h=(.022+.022*sd.w)*e*(1.-.8*w);
      vec3 wp=vec3(g.x+q.x*.011,q.y*h,g.y+q.z*.011);wp.x+=mowDir(g)*q.y*.014;wp.x+=sin(t*1.6+g.x*2.+g.y)*.003*q.y;
      vec3 vd=normalize(cameraPosition-wp);vec3 cl=texture2D(ct,g*.021).rgb;vc=grassColor(g,.34+.5*q.y+.3*(sd.w-.5),step(.93,sd.w),cl,vd);
      vc=mix(vc,vec3(.6,.64,.56),pitchLines(g,.02)*.85);float sh=1.;for(int i=0;i<6;i++){float d=length(g-pl[i]);sh=min(sh,.45+.55*smoothstep(.12,.55,d));}vc*=sh*(.65+.55*q.y);
      if(e*h<.002)wp=vec3(0.,-9.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `uniform float L;varying vec3 vc;void main(){gl_FragColor=vec4(vc*L,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  bm.uniforms.L.value = 3.5;
  const blades = new THREE.Mesh(bg, bm);
  blades.frustumCulled = false;
  blades.visible = false;
  scene.add(blades);
  S.blades = blades;
  S.bladeOK = true;
  const _f = new THREE.Vector3();
  S.grass = (cam, players) => {
    const on = S.bladeOK && cam.position.y < 6.5;
    blades.visible = on;
    if (!on) return;
    cam.getWorldDirection(_f);
    const l = Math.hypot(_f.x, _f.z) || 1,
      d = 2.6 + cam.position.y * 1.15;
    bm.uniforms.c.value.set(cam.position.x + (_f.x / l) * d, cam.position.z + (_f.z / l) * d);
    const u = bm.uniforms.pl.value;
    const cx = bm.uniforms.c.value.x,
      cz = bm.uniforms.c.value.y;
    let k = 0;
    for (const p of players) if (k < 6 && Math.abs(p.x - cx) < 5.5 && Math.abs(p.z - cz) < 5.5) u[k++].set(p.x, p.z);
    while (k < 6) u[k++].set(99, 99);
  };
  const out = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ color: 0x23272d }));
  out.rotation.x = -Math.PI / 2;
  out.position.y = -0.03;
  scene.add(out);
  /* buts */
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const [nc, ng] = canvas(64, 64);
  ng.strokeStyle = 'rgba(255,255,255,.95)';
  ng.lineWidth = 5;
  ng.strokeRect(0, 0, 64, 64);
  for (const s of [-1, 1]) {
    const G = new THREE.Group();
    G.position.z = s * P.HL;
    if (s > 0) G.rotation.y = Math.PI;
    scene.add(G);
    S.cages.push({ cage: G, s });
    const cyl = (r, l, x, y, z, rz, rx) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12), white);
      m.position.set(x, y, z);
      m.rotation.set(rx || 0, 0, rz || 0);
      m.castShadow = true;
      m.userData.poteau = r > 0.05 && !rz;
      G.add(m);
    };
    for (const q of [-1, 1]) {
      cyl(0.06, P.GH + 0.06, q * (P.GW / 2 + 0.06), P.GH / 2, 0);
      cyl(0.03, 2.0, q * (P.GW / 2 + 0.06), P.GH * 0.5, -1.75);
      cyl(0.03, 1.75, q * (P.GW / 2 + 0.06), 0.03, -0.87, 0, Math.PI / 2);
      cyl(0.03, 1.75, q * (P.GW / 2 + 0.06), P.GH, -0.87, 0, Math.PI / 2);
    }
    cyl(0.06, P.GW + 0.24, 0, P.GH + 0.06, 0, Math.PI / 2);
    cyl(0.03, P.GW + 0.12, 0, 0.03, -1.75, Math.PI / 2);
    cyl(0.03, P.GW + 0.12, 0, P.GH, -1.75, Math.PI / 2);
    const net = (w, h, seg, fn) => {
      const t = new THREE.CanvasTexture(nc);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(w * 7, h * 7);
      t.anisotropy = 4;
      const g = new THREE.PlaneGeometry(w, h, seg ? 24 : 1, seg ? 10 : 1),
        m = new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({
            map: t,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
      fn(m);
      G.add(m);
      return m;
    };
    const back = net(P.GW, P.GH, 1, (m) => m.position.set(0, P.GH / 2, -1.75));
    S.nets.push({ m: back, s, base: back.geometry.attributes.position.array.slice(), k: 0, x: 0, y: 0 });
    net(P.GW, 1.75, 0, (m) => {
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, P.GH, -0.875);
    });
    for (const q of [-1, 1])
      net(1.75, P.GH, 0, (m) => {
        m.rotation.y = Math.PI / 2;
        m.position.set(q * (P.GW / 2 + 0.05), P.GH / 2, -0.875);
      });
  }
  /* poteaux de corner */
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), white);
      p.position.set(x * P.HW, 0.75, z * P.HL);
      scene.add(p);
      const f = new THREE.Mesh(
        new THREE.PlaneGeometry(0.35, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xf2b705, side: THREE.DoubleSide }),
      );
      f.position.set(x * P.HW - x * 0.18, 1.36, z * P.HL);
      scene.add(f);
    }
  /* LED */
  const [ac, ag] = canvas(4096, 72),
    nA = ads.length;
  ads.forEach((a, i) => {
    // un annonceur tous les 10 m : fond sombre ou sobre, sigle et nom, comme de vrais bandeaux
    const w = 4096 / nA,
      x = i * w,
      H = 72,
      gr = ag.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, a.a);
    gr.addColorStop(1, a.b);
    ag.fillStyle = gr;
    ag.fillRect(x, 0, w + 1, H);
    ag.save();
    ag.beginPath();
    ag.rect(x, 0, w, H);
    ag.clip();
    ag.fillStyle = ag.strokeStyle = a.c;
    ag.lineWidth = 7;
    ag.font = (a.p || 800) + ' ' + (a.h || 40) + 'px "Barlow Condensed","Arial Narrow",Arial,sans-serif';
    try {
      ag.letterSpacing = (a.e || 1) + 'px';
    } catch (e) {}
    ag.textBaseline = 'middle';
    const L = ag.measureText(a.t).width,
      tt = L + (a.s ? 66 : 0),
      x0 = x + (w - tt) / 2,
      cx = x0 + 24,
      cy = H / 2;
    ag.beginPath();
    if (a.s === 'rond') {
      ag.arc(cx, cy, 18, 0, 7);
      ag.stroke();
      ag.beginPath();
      ag.arc(cx, cy, 7, 0, 7);
      ag.fill();
    } else if (a.s === 'onde') {
      for (const r of [8, 17, 26]) {
        ag.beginPath();
        ag.arc(cx - 12, cy + 12, r, -1.57, 0);
        ag.stroke();
      }
    } else if (a.s === 'toit') {
      ag.moveTo(cx - 22, cy + 4);
      ag.lineTo(cx, cy - 17);
      ag.lineTo(cx + 22, cy + 4);
      ag.stroke();
      ag.fillRect(cx - 13, cy + 5, 26, 14);
    } else if (a.s === 'epi') {
      for (let k = 0; k < 3; k++) {
        ag.beginPath();
        ag.ellipse(cx - 9, cy + 14 - k * 13, 10, 4.5, 0.7, 0, 7);
        ag.ellipse(cx + 9, cy + 14 - k * 13, 10, 4.5, -0.7, 0, 7);
        ag.fill();
      }
    } else if (a.s === 'barre') {
      for (let k = 0; k < 3; k++) ag.fillRect(cx - 20 + k * 15, cy + 17 - (k + 1) * 11, 10, (k + 1) * 11);
    }
    ag.fillText(a.t, x0 + (a.s ? 66 : 0), cy + 3);
    ag.restore();
  });
  ag.fillStyle = 'rgba(0,0,0,.16)';
  for (let y = 0; y < 72; y += 4) ag.fillRect(0, y, 4096, 1);
  for (let x = 0; x < 4096; x += 4) ag.fillRect(x, 0, 1, 72);
  ag.fillStyle = 'rgba(0,0,0,.5)';
  for (let x = 0; x < 4096; x += 136.5) ag.fillRect(x, 0, 2, 72); // trame des diodes, joints des dalles
  const board = (L, x, z, ry) => {
    const t = new THREE.CanvasTexture(ac);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = L / (10 * nA);
    t.anisotropy = 8;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(L, 0.95),
      new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.84, 0.84, 0.87) }),
    );
    m.position.set(x, 0.5, z);
    m.rotation.y = ry;
    scene.add(m);
    const b = new THREE.Mesh(new THREE.BoxGeometry(L, 1, 0.12), new THREE.MeshStandardMaterial({ color: 0x15181d }));
    b.position.set(x - Math.sin(ry) * 0.08, 0.5, z - Math.cos(ry) * 0.08);
    b.rotation.y = ry;
    scene.add(b);
    return t;
  };
  S.led = [
    board(57, 0, -39.6, 0),
    board(57, 0, 39.6, Math.PI),
    board(78, -27.2, 0, Math.PI / 2),
    board(78, 27.2, 0, -Math.PI / 2),
  ];
  /* tribunes */
  const ROW = 16,
    D = 0.9,
    R = 0.56,
    conc = new THREE.MeshLambertMaterial({ color: 0x343a44 }),
    dark = new THREE.MeshLambertMaterial({ color: 0x181c22, side: THREE.DoubleSide }),
    pos = [];
  const BX = new THREE.BoxGeometry(1, 1, 1),
    O3 = new THREE.Object3D(),
    steel = new THREE.MeshLambertMaterial({ color: 0x464e5a }),
    seats = [];
  S.toits = [];
  const stand = (L, x, z, ry) => {
    const G = new THREE.Group(),
      toit = new THREE.Group();
    G.add(toit);
    G.position.set(x, 0, z);
    G.rotation.y = ry;
    scene.add(G);
    G.updateMatrixWorld();
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    let d = 0,
      h = 1.1;
    sh.lineTo(0, h);
    for (let i = 0; i < ROW; i++) {
      d += D;
      sh.lineTo(d, h);
      h += R;
      sh.lineTo(d, h);
    }
    sh.lineTo(d + 2, h);
    sh.lineTo(d + 2, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(-L / 2, 0, 0);
    const m = new THREE.Mesh(g, conc);
    G.add(m);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(L + 2, 0.35, ROW * D + 3), dark);
    roof.position.set(0, h + 5.2, -(ROW * D) / 2 - 0.4);
    roof.rotation.x = 0.07;
    toit.add(roof);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(L + 2, h + 6), dark);
    wall.position.set(0, (h + 6) / 2, -ROW * D - 2);
    toit.add(wall);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(L, 0.25, 0.3),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.3, 6) }),
    );
    strip.position.set(0, h + 4.7, 1);
    toit.add(strip);
    for (let i = 0; i <= L / 6.5; i++) {
      const b = new THREE.Mesh(BX, steel);
      b.scale.set(0.22, 0.5, ROW * D + 3);
      b.position.set(-L / 2 + i * 6.5, h + 4.75, -(ROW * D) / 2 - 0.4);
      b.rotation.x = 0.07;
      toit.add(b);
      const q = new THREE.Mesh(BX, steel);
      q.scale.set(0.28, h + 5, 0.28);
      q.position.set(-L / 2 + i * 6.5, (h + 5) / 2, -ROW * D - 1.6);
      toit.add(q);
    }
    S.toits.push({ toit, tribune: G, hauteur: h + 4.5 });
    const rail = new THREE.Mesh(
      BX,
      new THREE.MeshStandardMaterial({ color: 0xb9c2cf, roughness: 0.4, metalness: 0.7 }),
    );
    rail.scale.set(L, 0.05, 0.05);
    rail.position.set(0, 1.95, 0.02);
    G.add(rail);
    for (let i = 0; i < ROW; i++) {
      O3.position.set(0, 1.1 + i * R + 0.3, -(i * D + 0.72));
      O3.rotation.set(-0.12, 0, 0);
      O3.scale.set(L - 0.6, 0.46, 0.06);
      O3.updateMatrix();
      seats.push(G.matrixWorld.clone().multiply(O3.matrix));
    }
    G.updateMatrixWorld();
    const c = Math.cos(ry),
      s = Math.sin(ry);
    for (let i = 0; i < ROW; i++)
      for (let k = 0; k < L / 0.62 - 1; k++) {
        const lx = -L / 2 + 0.5 + k * 0.62;
        if (Math.abs(((lx + L / 2) % 13) - 6.5) < 0.45 || rnd() < 0.07) continue;
        const lz = -(i * D + 0.55),
          y = 1.1 + i * R;
        pos.push([x + lx * c + lz * s, y + 0.42, z - lx * s + lz * c, ry]);
      }
  };
  /* bancs de touche : abri vitré, remplaçants assis, entraîneur debout dans sa zone */
  {
    const gl = new THREE.MeshLambertMaterial({
        color: 0xa9c0d6,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      }),
      fr = new THREE.MeshLambertMaterial({ color: 0x1b2029 });
    for (const c of [-9, 9]) {
      const B = (sx, sy, sz, x, y, z, m, rz) => {
        const b = new THREE.Mesh(BX, m);
        b.scale.set(sx, sy, sz);
        b.position.set(x, y, c + z);
        if (rz) b.rotation.z = rz;
        scene.add(b);
      };
      B(0.06, 1.7, 6.2, -26.45, 0.85, 0, gl);
      B(1.25, 0.05, 6.3, -25.9, 1.82, 0, gl, -0.16);
      B(1.2, 1.6, 0.05, -25.9, 0.8, -3.1, gl);
      B(1.2, 1.6, 0.05, -25.9, 0.8, 3.1, gl);
      B(0.5, 0.42, 6, -25.95, 0.21, 0, fr);
      B(0.07, 1.9, 0.07, -25.3, 0.95, -3.1, fr);
      B(0.07, 1.9, 0.07, -25.3, 0.95, 3.1, fr);
      for (let i = 0; i < 7; i++) pos.push([-25.85, 0.42, c - 2.4 + i * 0.8, Math.PI / 2]);
      pos.push([-24.1, 0.5, c + (c < 0 ? 2.2 : -2.2), Math.PI / 2]);
    }
  }
  stand(56, 0, -42, 0);
  stand(56, 0, 42, Math.PI);
  stand(82, -29.5, 0, Math.PI / 2);
  stand(82, 29.5, 0, -Math.PI / 2);
  const sm = new THREE.InstancedMesh(BX, new THREE.MeshLambertMaterial({ color: 0x7a1420 }), seats.length);
  seats.forEach((m, i) => sm.setMatrixAt(i, m));
  sm.frustumCulled = false;
  scene.add(sm);
  const cg = new THREE.InstancedBufferGeometry(),
    pl = (() => {
      const g = new THREE.PlaneGeometry(0.86, 1.44),
        u = g.attributes.uv;
      for (let i = 0; i < 4; i++) u.setX(i, 0.5 + (u.getX(i) - 0.5) * 0.717);
      return g;
    })();
  cg.index = pl.index;
  cg.setAttribute('position', pl.attributes.position);
  cg.setAttribute('uv', pl.attributes.uv);
  const n = pos.length,
    off = new Float32Array(n * 4),
    cell = new Float32Array(n * 4);
  pos.sort((a, b) => a[1] - b[1]);
  pos.forEach((p, i) => {
    off.set([p[0] + (rnd() - 0.5) * 0.16, p[1] + 0.22 + (rnd() - 0.5) * 0.1, p[2] + (rnd() - 0.5) * 0.16, p[3]], i * 4);
    const home = p[2] > -30 || p[0] < 0;
    cell.set(
      [
        home ? [0, 1, 2, 3, 6, 5, 0, 4][(rnd() * 8) | 0] : [2, 4, 5, 7, 4, 5][(rnd() * 6) | 0],
        rnd() * 6.28,
        rnd(),
        p[1],
      ],
      i * 4,
    );
  });
  cg.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
  cg.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 4));
  cg.instanceCount = n;
  const cm = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, tissu: { value: null }, t: S.u.t, ex: S.u.ex },
    vertexShader: `attribute vec4 off,cell;uniform float t,ex;varying vec2 vu,vk;varying vec3 vl;varying float vz;void main(){vk=fract(vec2(cell.z*41.7,cell.z*173.3+cell.y));float r=cell.z,b=t*(5.+r*3.)+cell.y;
      float up=step(1.05-ex*.95,fract(r*7.31+floor(t*.45+r*9.)*.37));float fl=step(.5,fract(r*13.7));vu=vec2((cell.x+mix(uv.x,1.-uv.x,fl))/8.,(uv.y+up)*.5);
      float h=clamp((cell.w-1.)/9.5,0.,1.);vl=mix(vec3(1.),vec3(.72,.8,1.),h)*(1.05-.5*h)*(.72+.5*r)*mix(vec3(1.),vec3(1.12,.95,.82),fract(r*5.3));
      float j=max(0.,sin(b))*ex*(.12+.3*up)+sin(t*1.1+cell.y)*.012;vec3 p=position*(.9+.2*fract(r*3.7));p.y+=j;p.x+=sin(t*.8+cell.y)*.02;float a=off.w;vec3 w=vec3(p.x*cos(a),p.y,-p.x*sin(a))+off.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);vz=gl_Position.w;}`,
    fragmentShader: `uniform sampler2D map,tissu;varying vec2 vu,vk;varying vec3 vl;varying float vz;void main(){vec4 c=texture2D(map,vu);if(c.a<.45)discard;vec3 o=c.rgb/c.a;float y=fract(vu.y*2.),lu=dot(o,vec3(.3,.59,.11));
      if(vk.x<.56){vec3 m=vk.y<.24?vec3(.055,.065,.095):vk.y<.44?vec3(.045,.045,.05):vk.y<.58?vec3(.20,.19,.175):vk.y<.70?vec3(.24,.20,.135):vk.y<.82?vec3(.07,.085,.055):vk.y<.92?vec3(.075,.115,.20):vec3(.42,.42,.43);o=mix(o,m*(.45+1.5*clamp(lu*1.3,0.,1.)),texture2D(tissu,vu).r/c.a);}   // manteaux et sweats d'un soir de match : tout le monde n'est pas en maillot
      vec3 q=o*vl*.74*(.42+.58*smoothstep(.02,.75,y));q=mix(vec3(dot(q,vec3(.3,.59,.11))),q,.80);q=mix(q,vec3(.030,.042,.075),smoothstep(40.,150.,vz)*.42);gl_FragColor=vec4(q,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  {
    const m = Math.min(360, n),
      fp = new Float32Array(m * 3),
      fs = new Float32Array(m);
    for (let i = 0; i < m; i++) {
      const p = pos[(i * 7919 + 13) % n];
      fp.set([p[0] + Math.sin(p[3]) * 0.4, p[1] + 0.62, p[2] + Math.cos(p[3]) * 0.4], i * 3);
      fs[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    g.setAttribute('sd', new THREE.BufferAttribute(fs, 1));
    const fm = new THREE.ShaderMaterial({
      uniforms: { t: S.u.t, ex: S.u.ex },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float sd;uniform float t,ex;varying float a;void main(){float c=floor(t*11.+sd*57.),h=fract(sin(c*12.9898+sd*78.233)*43758.5453);a=step(1.-(.0005+.09*ex*ex),h);vec4 mv=viewMatrix*vec4(position,1.);gl_PointSize=a*clamp(820./-mv.z,5.,34.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying float a;void main(){vec2 c=gl_PointCoord-.5;float r=length(c)*2.;if(a<.5||r>1.)discard;float k=pow(1.-r,1.6);gl_FragColor=vec4(vec3(1.,.97,.92)*(1.1*k+5.*smoothstep(.42,.18,r)),1.);}`,
    });
    const fl = new THREE.Points(g, fm);
    fl.frustumCulled = false;
    scene.add(fl);
    S.flashs = fl;
  } // appareils photo du public
  /* lueur des panneaux lumineux sur la pelouse */
  {
    const [c, g] = canvas(4, 64),
      r = g.createLinearGradient(0, 0, 0, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.3)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 4, 64);
    const t = new THREE.CanvasTexture(c),
      m = new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: new THREE.Color(0.05, 0.058, 0.075),
      });
    for (const [L, x, z, ry] of [
      [57, 0, -39.5, 0],
      [57, 0, 39.5, Math.PI],
      [78, -27.1, 0, Math.PI / 2],
      [78, 27.1, 0, -Math.PI / 2],
    ]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(L, 5.5).rotateX(-Math.PI / 2).translate(0, 0, 2.75), m);
      p.position.set(x, 0.02, z);
      p.rotation.y = ry;
      scene.add(p);
    }
  }
  const crowd = new THREE.Mesh(cg, cm);
  crowd.frustumCulled = false;
  crowd.visible = false;
  scene.add(crowd);
  S.crowd = n;
  S.setCrowd = (planches, col) => {
    if (S.planches) for (const p of Object.values(S.planches)) p.dispose();
    S.planches = planches;
    cm.uniforms.map.value = planches.image.texture;
    cm.uniforms.tissu.value = planches.tissu.texture;
    crowd.visible = true;
    sm.material.color.set(col).lerp(new THREE.Color(0x2a2f38), 0.45).multiplyScalar(0.2);
  };
  /* projecteurs */
  const [fc, fg] = canvas(128, 128),
    r = fg.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.12, 'rgba(240,246,255,.75)');
  r.addColorStop(0.4, 'rgba(170,200,255,.16)');
  r.addColorStop(1, 'rgba(120,160,255,0)');
  fg.fillStyle = r;
  fg.fillRect(0, 0, 128, 128);
  const ft = new THREE.CanvasTexture(fc);
  const [lc, lg] = canvas(112, 64);
  lg.fillStyle = '#090a0c';
  lg.fillRect(0, 0, 112, 64);
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 4; j++) {
      const q = lg.createRadialGradient(i * 16 + 8, j * 16 + 8, 1, i * 16 + 8, j * 16 + 8, 8);
      q.addColorStop(0, '#fff');
      q.addColorStop(0.55, '#cfd6e6');
      q.addColorStop(1, '#090a0c');
      lg.fillStyle = q;
      lg.fillRect(i * 16, j * 16, 16, 16);
    }
  const lampT = new THREE.CanvasTexture(lc);
  lampT.colorSpace = THREE.SRGBColorSpace;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 31, 8), dark);
      p.position.set(x * 48, 15.5, z * 58);
      scene.add(p);
      const h = new THREE.Mesh(
        new THREE.BoxGeometry(7, 4, 0.6),
        new THREE.MeshBasicMaterial({ map: lampT, color: new THREE.Color(16, 16.5, 18) }),
      );
      h.position.set(x * 48, 32, z * 58);
      h.lookAt(0, 0, 0);
      scene.add(h);
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      );
      sp.scale.set(46, 46, 1);
      sp.position.set(x * 47, 32, z * 57);
      scene.add(sp);
    }
  /* ciel */
  const [kc, kg] = canvas(4, 256),
    kr = kg.createLinearGradient(0, 0, 0, 256);
  kr.addColorStop(0, '#04060d');
  kr.addColorStop(0.3, '#0a1226');
  kr.addColorStop(0.47, '#24324f');
  kr.addColorStop(0.5, '#40506e');
  kr.addColorStop(1, '#141c2c');
  kg.fillStyle = kr;
  kg.fillRect(0, 0, 4, 256);
  const kt = new THREE.CanvasTexture(kc);
  kt.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(180, 20, 12),
    new THREE.MeshBasicMaterial({ map: kt, side: THREE.BackSide, fog: false }),
  );
  scene.add(sky);
  S.hit = (z, x, y) => {
    const q = S.nets[z < 0 ? 0 : 1];
    q.k = 1;
    q.x = z < 0 ? x : -x;
    q.y = y - P.GH / 2;
  };
  /* Caméra passée au-dessus d'un toit (vue tactique près du but) : ce toit, son mur et ses poteaux s'effacent. */
  const AVANCEE_TOIT = 1.2; // mètres, du pied de la tribune au bord du toit
  const vueLocale = new THREE.Vector3();
  S.degager = (camera) => {
    for (const { toit, tribune, hauteur } of S.toits) {
      tribune.worldToLocal(vueLocale.copy(camera.position));
      toit.visible = !(vueLocale.y > hauteur && vueLocale.z < AVANCEE_TOIT);
    }
  };
  /* Vue du gardien : la caméra est dans la cage, barre et filets passeraient devant l'écran. Les poteaux restent.
     cote : bout du terrain concerné (-1 ou 1), 0 pour tout montrer. */
  S.ouvrirCage = (cote) => {
    for (const { cage, s } of S.cages) for (const m of cage.children) m.visible = s !== cote || !!m.userData.poteau;
  };
  S.update = (dt, ex) => {
    S.u.t.value += dt;
    S.u.ex.value = ex;
    {
      const T = S.u.t.value / 9,
        k = Math.floor(T),
        u = clampU((T - k - 0.9) / 0.1);
      S.led.forEach((t, i) => (t.offset.x = (k + u * u * (3 - 2 * u) + i * 2) / nA));
    }
    for (const q of S.nets)
      if (q.k > 0) {
        q.k = Math.max(0, q.k - dt * 0.8);
        const a = q.m.geometry.attributes.position,
          b = q.base,
          w = q.k * q.k * (0.75 + 0.25 * Math.cos(q.k * 30));
        for (let i = 0; i < a.count; i++) {
          const dx = b[i * 3] - q.x,
            dy = b[i * 3 + 1] - q.y;
          a.array[i * 3 + 2] = -w * 0.75 * Math.exp(-(dx * dx + dy * dy) / 1.1);
        }
        a.needsUpdate = true;
      }
  };
  return S;
}
