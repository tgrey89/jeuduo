/* Fabrication de la forme du corps. */
import * as THREE from 'three';
import { points } from '../../scan/visage.js';
import { BI, D, arr } from './donnees.js';
import { OURLET } from './calculs.js';
import { modeler } from './silhouette.js';
import { ourler, trame } from './maillot.js';
import { chausser, cuisses } from './jambes.js';
import { greffer } from './greffe.js';
import { mains, miroir } from './mains.js';
import { reperer } from './coiffure.js';
import { CARTE, tete } from './visage.js';
import { epaissir } from './corpulence.js';
import { muscler } from './athlete.js';
import { retenir, tomber } from './tombe.js';
import { habiller } from './habiller.js';
import { draper } from './drape.js';

/* Positions stockées en 1/8000 m, normales en 1/127 : trois gabarits pour quatre visages sans alourdir le téléchargement. */
const dec = (a, s) => {
  const q = arr(a),
    f = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) f[i] = q[i] / s;
  return f;
};

/* Tenue du corps k, avant retouches : celle du corps de référence, ajustée à sa morphologie. */
function tenueDe(k) {
  const { kit, skin } = D.h.chars.a_s;
  if (k === 'a_s') return dec(kit, 8000);
  const ji = arr(D.h.parts.skin.ji);
  const exclus = new Set(D.h.bones.flatMap((os, i) => (/Hand|ForeArm|Head|Neck|Foot|Toe/.test(os) ? [i] : [])));
  const maille = arr(D.h.parts.kit.idx);
  return habiller(dec(kit, 8000), maille, dec(skin, 8000), dec(D.h.chars[k].skin, 8000), (i, j) => !exclus.has(ji[j * 4]));
}

function geo(k, part) {
  const key = k + part;
  if (D.geo[key]) return D.geo[key];
  const { base } = D.h.chars[k];
  if (base) {
    D.geo[key] = epaissir(k, geo(base, part));
    if (part === 'kit') tomber(k, D.geo[key]);
    return D.geo[key];
  }
  const g = new THREE.BufferGeometry(),
    c = D.h.chars[k];
  let P, s;
  if (part === 'hair') {
    s = D.h.hair[k[0]];
    P = c.hair;
  } else {
    s = D.h.parts[part];
    P = [c[part], c[part + 'N']];
  }
  const P0 = part === 'kit' ? tenueDe(k) : dec(P[0], 8000);
  const N0 = dec(part === 'kit' ? D.h.chars.a_s.kitN : P[1], 127);
  if (part !== 'hair') modeler(k, part, P0, arr(s.ji), arr(s.jw), arr(s.uv));
  if (part === 'kit') {
    const ji = arr(s.ji);
    const jw = arr(s.jw);
    const brasOs = new Set(['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'].map(BI));
    const bras = (i) => [0, 1, 2, 3].reduce((t, z) => t + (brasOs.has(ji[i * 4 + z]) ? jw[i * 4 + z] / 255 : 0), 0);
    const hanche = c.joints[0][1];
    if (k === 'a_s') D.trame = trame(P0, arr(s.uv), arr(s.idx), bras, hanche);
    else geo('a_s', 'kit');
    ourler(P0, N0, arr(s.uv), arr(s.idx), D.trame, hanche);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P0, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N0, 3));
  const ombre = (part === 'kit' ? D.h.chars.a_s : c)[part + 'A'];
  g.setAttribute(
    'ao',
    ombre
      ? new THREE.BufferAttribute(arr(ombre), 1, true)
      : new THREE.BufferAttribute(new Uint8Array(P[0][1] / 3).fill(225), 1, true),
  );
  g.setAttribute('uv', new THREE.BufferAttribute(arr(s.uv), 2));
  g.setIndex(new THREE.BufferAttribute(arr(s.idx), 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(arr(s.ji).slice(), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(arr(s.jw).slice(), 4, true));
  if (s.idx0) {
    const l = new THREE.BufferGeometry();
    for (const a in g.attributes) l.setAttribute(a, g.attributes[a]);
    l.setIndex(new THREE.BufferAttribute(arr(s.idx0), 1));
    l.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
    g.userData.low = l;
  }
  if (part !== 'hair') {
    const ji = arr(s.ji),
      A = (g.attributes.ao.array = new Uint8Array(g.attributes.ao.array)),
      hd = BI('Head'),
      nk = BI('Neck');
    for (let i = 0; i < A.length; i++) {
      const b = ji[i * 4];
      if (b !== hd && b !== nk)
        A[i] = part === 'kit' ? 160 + A[i] * 0.37 : /Leg/.test(D.h.bones[b]) ? 178 + A[i] * 0.3 : 118 + A[i] * 0.54;
      else if (b === hd) A[i] = 66 + A[i] * 0.74;
    }
    lisser(A, g.index.array, ji, hd, part === 'kit' ? 9 : 5);
  } // creux adoucis hors du visage : la nuit, quatre mâts éclairent de partout
  if (part === 'skin') {
    mains(g, c.joints);
    miroir(g, c.joints);
  }
  if (part === 'skin' && c.skinA) {
    const A0 = arr(c.skinA),
      ji = arr(s.ji),
      P = g.attributes.position.array,
      N = g.attributes.normal.array;
    for (let i = 0; i < A0.length; i++)
      if (A0[i] < 105 && /Arm$|Shoulder|Spine|UpLeg/.test(D.h.bones[ji[i * 4]]))
        for (let k = 0; k < 3; k++) P[i * 3 + k] -= N[i * 3 + k] * 0.014;
    for (const S of ['Left', 'Right']) {
      const b = BI(S + 'Arm'),
        u = c.joints[b],
        e = c.joints[BI(S + 'ForeArm')],
        d = [0, 1, 2].map((k) => e[k] - u[k]),
        L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      for (let i = 0; i < A0.length; i++)
        if (ji[i * 4] === b || ji[i * 4 + 1] === b) {
          const t = [0, 1, 2].reduce((s, k) => s + (P[i * 3 + k] - u[k]) * d[k], 0) / L,
            f = Math.min(1, Math.max(0, (OURLET - 0.03 - t) / 0.1)) * 0.3;
          for (let k = 0; k < 3; k++) P[i * 3 + k] += (u[k] + d[k] * t - P[i * 3 + k]) * f;
        }
    }
  } // peau cachée par le tissu : rentrée, elle ne perce plus le maillot
  if (part === 'skin') {
    detendre(g);
    articuler(g, c.joints);
    affiner(g);
    greffer(g, c.joints, k[0] === 'f');
    cuisses(k, g);
    reperer(g);
    leger(g);
  }
  if (part === 'kit') chausser(k, g);
  if (part !== 'hair') muscler(k, g, part === 'kit');
  if (part === 'kit') {
    tomber(k, g);
    retenir(g);
    draper(g);
  }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
  return (D.geo[key] = g);
}

/* Occlusion par sommet : lissée sur le maillage, sinon chaque pli du tissu laisse une tache. La tête garde son détail. */
function lisser(A, ix, ji, hd, n) {
  const m = A.length,
    F = Float32Array.from(A),
    S = new Float32Array(m),
    C = new Uint16Array(m);
  while (n--) {
    S.fill(0);
    C.fill(0);
    for (let t = 0; t < ix.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = ix[t + k],
          b = ix[t + ((k + 1) % 3)];
        S[a] += F[b];
        S[b] += F[a];
        C[a]++;
        C[b]++;
      }
    for (let i = 0; i < m; i++) if (C[i] && ji[i * 4] !== hd) F[i] = F[i] * 0.4 + (S[i] / C[i]) * 0.6;
  }
  for (let i = 0; i < m; i++) A[i] = Math.min(255, F[i]);
}

/* Visage détendu : coins de la bouche remontés de 3 mm, sourcils un peu relevés à l'intérieur. */
function detendre(g) {
  const P = g.attributes.position.array,
    U = g.attributes.uv.array,
    L = points(P, CARTE);
  for (const [i, dy, r] of [
    [61, 0.0032, 0.013],
    [291, 0.0032, 0.013],
    [107, 0.0018, 0.014],
    [336, 0.0018, 0.014],
  ])
    for (let v = 0; v < P.length / 3; v++) {
      if (!tete(U, v)) continue;
      const d = Math.hypot(P[v * 3] - L[i * 3], P[v * 3 + 1] - L[i * 3 + 1], P[v * 3 + 2] - L[i * 3 + 2]);
      P[v * 3 + 1] += dy * Math.exp((-d * d) / (r * r));
    }
}

/* Coudes et genoux : passage progressif d'un os à l'autre, l'articulation s'arrondit au lieu de casser. */
function articuler(g, J) {
  const P = g.attributes.position.array,
    ji = g.attributes.skinIndex.array,
    jw = g.attributes.skinWeight.array;
  for (const S of ['Left', 'Right'])
    for (const [a, b, r] of [
      ['Arm', 'ForeArm', 0.06],
      ['UpLeg', 'Leg', 0.09],
    ]) {
      const A = BI(S + a),
        B = BI(S + b),
        u = J[B],
        o = J[A],
        d = [0, 1, 2].map((k) => u[k] - o[k]),
        l = Math.hypot(...d);
      for (let i = 0; i < P.length / 3; i++) {
        if (ji[i * 4] !== A && ji[i * 4] !== B) continue;
        const t = [0, 1, 2].reduce((s, k) => s + ((P[i * 3 + k] - u[k]) * d[k]) / l, 0);
        if (Math.abs(t) > r) continue;
        const x = (t / r + 1) / 2,
          w = x * x * (3 - 2 * x);
        ji.set([A, B, 0, 0], i * 4);
        jw.set([Math.round((1 - w) * 255), Math.round(w * 255), 0, 0], i * 4);
      }
    }
}

/* Peau quatre fois plus fine : chaque arête est coupée en deux et bombée selon les normales. Les sommets d'origine gardent leur numéro. */
function affiner(g) {
  const at = g.attributes,
    P = at.position.array,
    N = at.normal.array,
    U = at.uv.array,
    O = at.ao.array,
    I = at.skinIndex.array,
    W = at.skinWeight.array,
    ix = g.index.array,
    n0 = P.length / 3,
    p = [...P],
    n = [...N],
    u = [...U],
    o = [...O],
    si = [...I],
    sw = [...W],
    out = [],
    M = new Map();
  const mid = (a, b) => {
    const k0 = a < b ? a * 65536 + b : b * 65536 + a;
    if (M.has(k0)) return M.get(k0);
    const id = p.length / 3;
    let da = 0,
      db = 0;
    for (let c = 0; c < 3; c++) {
      const m = (P[a * 3 + c] + P[b * 3 + c]) / 2;
      da += (P[a * 3 + c] - m) * N[a * 3 + c];
      db += (P[b * 3 + c] - m) * N[b * 3 + c];
    }
    for (let c = 0; c < 3; c++)
      p.push((P[a * 3 + c] + P[b * 3 + c]) / 2 + 0.36 * (da * N[a * 3 + c] + db * N[b * 3 + c]));
    const q = [0, 1, 2].map((c) => N[a * 3 + c] + N[b * 3 + c]),
      l = Math.hypot(...q) || 1;
    n.push(...q.map((x) => x / l));
    u.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2);
    o.push((O[a] + O[b]) / 2);
    const w = {};
    for (const v of [a, b])
      for (let k = 0; k < 4; k++) if (W[v * 4 + k]) w[I[v * 4 + k]] = (w[I[v * 4 + k]] || 0) + W[v * 4 + k];
    const e = Object.entries(w)
        .sort((x, y) => y[1] - x[1])
        .slice(0, 4),
      s = e.reduce((x, y) => x + y[1], 0);
    for (let k = 0; k < 4; k++) {
      si.push(e[k] ? +e[k][0] : 0);
      sw.push(e[k] ? (e[k][1] / s) * 255 : 0);
    }
    M.set(k0, id);
    return id;
  };
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]],
      d = mid(a, b),
      e = mid(b, c),
      f = mid(c, a);
    out.push(a, d, f, d, b, e, f, e, c, d, e, f);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(u), 2));
  g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(o), 1, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(si), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(sw), 4, true));
  g.userData.idx0 = ix;
  g.setIndex(out);
}

/* ----- Cheveux -----
   Couches superposées au cuir chevelu, percées mèche par mèche : longueur, dégradé sur les côtés et bord irrégulier au lieu d'une coque.
   Repère de tête `tc` : origine au milieu des oreilles à hauteur du menton, unité = menton-haut du front. */
const leger = (g) => {
  const l = new THREE.BufferGeometry();
  for (const a in g.attributes) l.setAttribute(a, g.attributes[a]);
  l.setIndex(new THREE.BufferAttribute(g.userData.idx0, 1));
  l.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
  g.userData.low = l;
};

export { geo, leger };
