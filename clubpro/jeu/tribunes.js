/* Tribunes : gradins, sièges, toits, public et appareils photo. */
import * as THREE from 'three';
import { rnd } from './atelier.js';

/* assis : places déjà prises au bord du terrain, [x, y, z, orientation]. Ajoute à S les toits et le public. */
export function creerTribunes(scene, S, assis) {
  /* tribunes */
  const ROW = 16,
    D = 0.9,
    R = 0.56,
    conc = new THREE.MeshLambertMaterial({ color: 0x343a44 }),
    dark = new THREE.MeshLambertMaterial({ color: 0x181c22, side: THREE.DoubleSide }),
    pos = [...assis];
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
}
