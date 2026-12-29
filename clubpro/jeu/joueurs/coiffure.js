/* Coupes courtes en couches et matière des cheveux. */
import * as THREE from 'three';
import { points } from '../../scan/visage.js';
import { bord, lisi } from './calculs.js';
import { CARTE, tete } from './visage.js';

export const COUPES = {
  a: { haut: 0.03, cote: 0.012, av: 0.75, ar: 0, frise: 0, meche: 1, ligne: -0.03, grain: 520 },
  b: { haut: 0.024, cote: 0.013, av: 0, ar: 0, frise: 1, meche: 0.55, ligne: 0, grain: 430 },
  c: { haut: 0.013, cote: 0.0035, av: 0.25, ar: 0, frise: 0, meche: 0.7, ligne: 0, grain: 560 },
  d: { haut: 0.026, cote: 0.008, av: 0, ar: 0.8, frise: 0, meche: 0.9, ligne: 0.015, grain: 540 },
  r: { haut: 0.003, cote: 0.002, av: 0, ar: 0, frise: 0, meche: 0.3, ligne: 0, grain: 640 },
};

const GLS = `float lisi(float x,float a,float b,float p,float q){float t=clamp((x-a)/(b-a),0.,1.);return mix(p,q,t*t*(3.-2.*t));}
float bord(vec3 c){float f=degrees(atan(abs(c.x),c.z));return f<34.?lisi(f,0.,34.,1.10,1.12):f<54.?lisi(f,34.,54.,1.12,.98):f<70.?lisi(f,54.,70.,.98,.86):f<80.?lisi(f,70.,80.,.86,.52):f<100.?.52:f<135.?lisi(f,100.,135.,.52,.22):.22;}
float ha(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}`;

/* `tc` par sommet, et `cu` : 1 si le sommet peut porter des cheveux (oreilles et corps exclus) */
function reperer(g) {
  const P = g.attributes.position.array,
    U = g.attributes.uv.array,
    n = P.length / 3,
    L = points(P, CARTE),
    q = (i) => [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]],
    m = q(152),
    f = q(10),
    a = q(234),
    b = q(454),
    S = f[1] - m[1],
    c = [(a[0] + b[0]) / 2, m[1], (a[2] + b[2]) / 2 - 0.018],
    T = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const t = tete(U, i),
      o = t
        ? Math.min(
            ...[
              [0.845, 0.626],
              [0.845, 0.341],
            ].map((e) => Math.hypot(U[i * 2] - e[0], U[i * 2 + 1] - e[1])),
          )
        : 0;
    for (let k = 0; k < 3; k++) T[i * 4 + k] = t ? (P[i * 3 + k] - c[k]) / S : k === 1 ? -9 : 0;
    T[i * 4 + 3] = t ? Math.min(1, Math.max(0, (o - 0.03) / 0.01)) : 0;
  }
  g.setAttribute('tc', new THREE.BufferAttribute(T, 4));
  return S;
}

function coiffer(g, k, NC) {
  // g : peau ; rend les couches de cheveux
  const s = COUPES[k],
    at = g.attributes,
    P = at.position.array,
    N = at.normal.array,
    T = at.tc.array,
    U = at.uv.array,
    I = at.skinIndex.array,
    W = at.skinWeight.array,
    ix = g.index.array,
    keep = [],
    M = new Map(),
    v = [];
  const d = (i) => T[i * 4 + 1] - bord([T[i * 4], T[i * 4 + 1], T[i * 4 + 2]]) - s.ligne;
  for (let t = 0; t < ix.length; t += 3) {
    const q = [ix[t], ix[t + 1], ix[t + 2]];
    if (q.every((i) => T[i * 4 + 3] > 0 && T[i * 4 + 1] > 0) && q.some((i) => d(i) > -0.05))
      for (const i of q) {
        if (!M.has(i)) {
          M.set(i, v.length);
          v.push(i);
        }
        keep.push(M.get(i));
      }
  }
  const n = v.length,
    p = new Float32Array(n * NC * 3),
    nn = new Float32Array(n * NC * 3),
    u = new Float32Array(n * NC * 2),
    tc = new Float32Array(n * NC * 4),
    h = new Float32Array(n * NC),
    si = new Uint8Array(n * NC * 4),
    sw = new Uint8Array(n * NC * 4),
    id = [];
  for (let l = 0; l < NC; l++) {
    const e = (l + 0.35) / (NC - 0.65),
      b = l * n;
    v.forEach((i, j) => {
      const y = T[i * 4 + 1],
        x = Math.abs(T[i * 4]),
        z = T[i * 4 + 2],
        top = lisi(y - 0.35 * x, 0.86, 1.12, 0, 1),
        edge = lisi(d(i), -0.02, 0.2, 0.12, 1),
        L = (s.cote + (s.haut - s.cote) * top) * edge,
        o = (b + j) * 3,
        c = e * e * L;
      const dir = [0, 0, 0];
      if (top) {
        dir[2] = (s.av - s.ar * 1.1) * top;
        dir[1] = -0.15 * top;
        dir[0] = s.av * 0.25 * top;
      }
      if (!s.frise) {
        dir[1] -= (1 - top) * 0.9;
      }
      for (let k = 0; k < 3; k++) {
        p[o + k] = P[i * 3 + k] + N[i * 3 + k] * (L * e + 0.0006) + dir[k] * c;
        nn[o + k] = N[i * 3 + k];
        tc[(b + j) * 4 + k] = T[i * 4 + k];
      }
      tc[(b + j) * 4 + 3] = T[i * 4 + 3];
      h[b + j] = e;
      u.set([U[i * 2], U[i * 2 + 1]], (b + j) * 2);
      for (let k = 0; k < 4; k++) {
        si[(b + j) * 4 + k] = I[i * 4 + k];
        sw[(b + j) * 4 + k] = W[i * 4 + k];
      }
    });
    for (const j of keep) id.push(b + j);
  }
  const o = new THREE.BufferGeometry();
  for (const [a, x, k, z] of [
    ['position', p, 3],
    ['normal', nn, 3],
    ['uv', u, 2],
    ['tc', tc, 4],
    ['hh', h, 1],
    ['skinIndex', si, 4],
    ['skinWeight', sw, 4, true],
  ])
    o.setAttribute(a, new THREE.BufferAttribute(x, k, !!z));
  o.setIndex(id);
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
  return o;
}

function poil(k, col, far) {
  // matière des couches
  const s = COUPES[k],
    m = far
      ? new THREE.MeshLambertMaterial({ color: col })
      : new THREE.MeshStandardMaterial({ color: col, roughness: 1, metalness: 0, envMapIntensity: 0.12 });
  m.onBeforeCompile = (q) => {
    q.vertexShader = q.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 tc;attribute float hh;varying vec4 vT;varying float vH;varying vec2 vDU;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=tc;vH=hh;vDU=uv;');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vT;varying float vH;varying vec2 vDU;' + GLS)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      {vec2 g=vDU*${s.grain.toFixed(1)};${s.frise > 0 ? 'g+=vec2(no(g*.21),no(g*.21+7.))*5.;' : 'g.x+=no(g*.05)*3.;'}
      float r=ha(floor(g)),mc=no(vDU*${(s.frise > 0 ? 120 : 70).toFixed(1)}),d=vT.y-bord(vT.xyz)-(${s.ligne.toFixed(3)})+(no(vDU*260.)-.5)*.05+(r-.5)*.03;
      float dens=smoothstep(-.02,.075,d)*vT.w;if(dens<.04||r>dens)discard;
      float lon=mix(1.,.35+.65*mc,${s.meche.toFixed(2)})*(.55+.45*ha(floor(g)+3.));if(vH>lon)discard;
      vec2 c=fract(g)-.5;if(dot(c,c)*4.>1.9*(1.-.45*vH/lon))discard;
      diffuseColor.rgb*=mix(.25,1.25,pow(vH,.9))*(.74+.52*ha(floor(g)+9.))*(.82+.36*mc);}`,
      );
  };
  m.customProgramCacheKey = () => 'poil' + k + (far ? 1 : 0);
  return m;
}

const CHEV = { a: 0x5a3f2a, b: 0x15110f, c: 0x33241a, d: 0x1a1512 };

export { CHEV, GLS, coiffer, poil, reperer };
