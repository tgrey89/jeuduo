/* Pelouse : terrain, lignes, usure et brins en relief. */
import * as THREE from 'three';
import { canvas, rnd } from './atelier.js';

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

/* S : le stade ; reçoit blades, bladeOK et grass(caméra, joueurs) */
export function creerPelouse(scene, S) {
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
}
