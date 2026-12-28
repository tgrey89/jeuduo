/* Joueurs 3D : chargement des corps, textures de maillot, mélange des animations.
   Corps : MakeHuman (CC0). Mouvements : CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu). */
import * as THREE from 'three';
import { deformer, normales, points, sortir, teinte, JOUE, caler } from './scan/visage.js';
import { charge } from './scan/repere.js';
import { lireBase, Marche } from './mm.js';
import { STYLES, LONGS, meches, longues, matiereMeches } from './cheveux.js';
import {
  chargerTete,
  PRETE,
  habillerTete,
  poilTete,
  dessinerCils,
  couchesCheveux,
  normales as normalesTete,
  surPoints,
  formeDe,
} from './scan/tete.js';
const F32 = { i8: Int8Array, f32: Float32Array, u16: Uint16Array, u8: Uint8Array, i16: Int16Array };
let D = null,
  AN = null,
  TX = {},
  PAS = null;
const bin = async (u) => {
  const s = atob((await (await fetch(u)).json()).base64),
    y = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) y[i] = s.charCodeAt(i);
  const b = y.buffer;
  const n = new DataView(b).getUint32(0, true);
  return { h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, o: 4 + n };
};
const tex = (u, srgb) =>
  new Promise((ok, ko) =>
    new THREE.TextureLoader().load(
      u,
      (t) => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        ok(t);
      },
      undefined,
      ko,
    ),
  );
export async function loadPlayers(base = '', progress = () => {}) {
  await carteVisage(base);
  const names = ['skin_a.jpg', 'skin_b.jpg', 'skin_c.jpg', 'skin_d.jpg', 'kit_n.jpg', 'shoe.jpg'];
  let done = 0;
  const T = (p) =>
    p.then((v) => {
      progress(++done / (names.length + 2));
      return v;
    });
  const pas = charge('../pas.json', () => {}).catch((e) => {
    console.warn('pas', e);
    return null;
  });
  const r = await Promise.all([
    T(bin(base + 'players.json')),
    T(bin(base + 'anims.json')),
    ...names.map((n) => T(tex(base + 'tex/' + n, !/kit_n|shoe/.test(n)))),
  ]);
  D = r[0];
  const A = r[1];
  names.forEach((n, i) => (TX[n.split('.')[0]] = r[i + 2]));
  AN = {};
  for (const k in A.h.clips) {
    const c = A.h.clips[k];
    AN[k] = {
      ...c,
      q: new Int16Array(A.b, A.o + c.q, c.n * A.h.bones.length * 4),
      p: new Int16Array(A.b, A.o + c.p, c.n * 3),
    };
  }
  {
    const u = await pas;
    if (u) PAS = lireBase(u, D.h.bones, D.h.chars.a_s.joints);
  }
  D.geo = {};
}
const arr = (a) => new F32[a[2]](D.b, D.o + a[0], a[1]);
const BI = (n) => D.h.bones.indexOf(n);
/* Carrure : les épaules sont ramenées à une largeur d'athlète (environ 50 cm), le bras suit d'un bloc. Manches ajustées et plus longues, bras dessinés. */
const _mz = new THREE.Vector3(),
  lisse = (x, a, b) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  OURLET = 0.7;
function carrure(k) {
  const c = D.h.chars[k];
  if (c.car) return c.car;
  const jx = c.joints[BI('LeftArm')][0],
    K = (c.car = {
      jx,
      d: jx * (k[0] === 'f' ? 0.2 : 0.135),
      y0: c.joints[BI('Spine')][1],
      y1: c.joints[BI('Spine2')][1],
    });
  for (const S of ['Left', 'Right'])
    for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
      const j = c.joints[BI(S + b)];
      j[0] -= Math.sign(j[0]) * K.d * (b === 'Shoulder' ? lisse(Math.abs(j[0]), 0.05, jx) : 1);
    }
  return K;
}
/* Bas du corps : short au-dessus du genou et moins large, cuisses et mollets dessinés, chaussettes montées sous le genou, chaussure basse à crampons. t : 0 hanche, 1 genou (cuisse) ; 0 genou, 1 cheville (jambe). */
const HS = 0.6;
function jambes(k, part, P, U, ji, jw) {
  const c = D.h.chars[k],
    n = P.length / 3;
  for (const S of ['Left', 'Right']) {
    const q = S === 'Left' ? 1 : -1,
      A = BI(S + 'UpLeg'),
      G = BI(S + 'Leg'),
      F = BI(S + 'Foot'),
      O = BI(S + 'ToeBase'),
      u = c.joints[A],
      e = c.joints[G],
      f = c.joints[F],
      L = u[1] - e[1],
      M = e[1] - f[1],
      Kj = (M / 0.441) * ({ v: 0.96, s: 1, p: 1.05 }[k[2]] || 1);
    for (let i = 0; i < n; i++) {
      const o = i * 3,
        x = U[i * 2],
        y = U[i * 2 + 1];
      if (P[o] * q < 0 || (P[o] === 0 && q < 0) || ji[i * 4] === BI(S + 'Hand') || P[o + 1] > u[1] + 0.05) continue;
      const t = (u[1] - P[o + 1]) / L,
        w = (e[1] - P[o + 1]) / M;
      if (part === 'kit') {
        if ((y < 0.31 && x > 0.69) || (x > 0.8 && y < 0.585)) continue; // chaussettes et chaussures : refaites dans chausser()
        if (y >= 0.585 || t < -0.1) continue; // short
        const t2 = t < 0.12 ? t : Math.min(HS, 0.12 + ((t - 0.12) * (HS - 0.12)) / 0.74),
          ax = u[0] + (e[0] - u[0]) * Math.max(0, t),
          az = u[2] + (e[2] - u[2]) * Math.max(0, t),
          bx = u[0] + (e[0] - u[0]) * Math.max(0, t2),
          bz = u[2] + (e[2] - u[2]) * Math.max(0, t2),
          m = lisse(t, 0.12, 0.45),
          dx = P[o] - ax,
          dz = P[o + 2] - az,
          R = Math.hypot(dx, dz) || 1,
          but = (0.106 * L) / 0.43,
          g = 1 + (Math.min(1.1, but / R) - 1) * m * 0.85;
        {
          const mi = lisse(Math.abs(P[o]), 0.0, 0.03);
          P[o] += (bx + dx * g - P[o]) * mi;
          P[o] = q * Math.max(P[o] * q, 0.004 * mi);
        }
        P[o + 2] = bz + dz * g;
        P[o + 1] = u[1] - t2 * L;
        {
          const mb = lisse(t2, 0.16, 0.34);
          if (mb > 0) {
            const Kc = (M / 0.441) * ({ v: 0.95, s: 1, p: 1.07 }[k[2]] || 1),
              h = Math.max(0.36, t2),
              cz = bz + inter(TOUR, h)[3] * Kc,
              X = (P[o] - bx) * q,
              Z = P[o + 2] - cz,
              R1 = Math.hypot(X, Z) || 1,
              Q = forme(h, (Math.atan2(X, Z) * 57.2958 + 360) % 360),
              mn = Math.hypot(Q[0], Q[1] - inter(TOUR, h)[3]) * Kc + 0.013 + 0.007 * lisse(t2, 0.4, HS);
            if (R1 < mn) {
              const f = 1 + (mn / R1 - 1) * mb;
              P[o] = q * Math.max(0.003, q * bx + X * f);
              P[o + 2] = cz + Z * f;
            }
          }
        } // le tissu passe toujours autour de la cuisse
        for (let z = 0; z < 4; z++) if (ji[i * 4 + z] === G) ji[i * 4 + z] = A;
      } else if (x < 0.858 || y < 0.862) {
        if (w < -0.02 && t > 0.3) {
          const t2 = 1 - (1 - t) * 1.75,
            a = [0, 2].map((z) => u[z] + (e[z] - u[z]) * t),
            b = [0, 2].map((z) => u[z] + (e[z] - u[z]) * t2),
            g = 1 + 0.2 * (1 - lisse(t2, 0.62, 0.98)) - 0.55 * (1 - lisse(t2, 0.42, 0.62));
          P[o] = b[0] + (P[o] - a[0]) * g;
          P[o + 2] = b[1] + (P[o + 2] - a[1]) * g;
          P[o + 1] = u[1] - t2 * L;
        } // cuisse : prolongée sous le short, épaissie vers le haut
        else if (w >= -0.02 && w < 1.05) {
          const b = inter(TOUR, 1 + w),
            m = lisse(w, -0.02, 0.04),
            X0 = e[0] + (f[0] - e[0]) * w,
            Z0 = e[2] + (f[2] - e[2]) * w + b[3] * Kj,
            dx = P[o] - X0,
            dz = P[o + 2] - Z0,
            R = Math.hypot(dx / (b[1] * Kj), dz / (b[2] * Kj)),
            lim = 0.98 - 0.16 * lisse(w, 0.02, 0.07),
            g = R > lim ? 1 + (lim / R - 1) * m : 1;
          P[o] = X0 + dx * g;
          P[o + 2] = Z0 + dz * g;
        } // mollet contenu dans la chaussette
      }
    }
  }
}
function modeler(k, part, P, ji, jw, U) {
  const c = D.h.chars[k],
    K = carrure(k),
    n = P.length / 3,
    T = [0, 1, 2];
  jambes(k, part, P, U, ji, jw);
  for (const S of ['Left', 'Right']) {
    const q = S === 'Left' ? 1 : -1,
      A = BI(S + 'Arm'),
      F = BI(S + 'ForeArm'),
      H = BI(S + 'Hand'),
      u = c.joints[A],
      e = c.joints[F],
      h = c.joints[H],
      d = T.map((i) => e[i] - u[i]),
      L = Math.hypot(...d),
      g = T.map((i) => h[i] - e[i]),
      M = Math.hypot(...g);
    for (let i = 0; i < 3; i++) {
      d[i] /= L;
      g[i] /= M;
    }
    const mq = new THREE.Quaternion(),
      mv = new THREE.Vector3(),
      mg = new THREE.Vector3().fromArray(g);
    if (part === 'skin') {
      for (let i = 0; i < n; i++)
        if (ji[i * 4] === H && jw[i * 4] > 200)
          mv.add(_mz.set(P[i * 3] - h[0] - q * K.d, P[i * 3 + 1] - h[1], P[i * 3 + 2] - h[2]));
      mq.slerp(new THREE.Quaternion().setFromUnitVectors(mv.normalize(), mg), 0.8);
    }
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      if (P[o] * q <= 0) continue;
      let a = 0,
        wa = 0,
        wh = 0;
      for (let z = 0; z < 4; z++) {
        const b = ji[i * 4 + z],
          w = jw[i * 4 + z] / 255;
        if (b === A) wa += w;
        if (b === A || b === F || b === H) a += w;
        if (b === H) wh += w;
      }
      P[o] -= q * K.d * (a + (1 - a) * lisse(P[o] * q, 0.05, K.jx) * lisse(P[o + 1], K.y0, K.y1));
      if (a < 0.02) continue;
      const v = T.map((z) => P[o + z] - u[z]),
        t = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / L;
      if (part === 'kit') {
        if (wa < 0.05) continue;
        if (t > 0.2 && wa > 0.2) {
          const w = wa + (1 - wa) * lisse(t, 0.2, 0.42);
          if (w > wa + 0.004) {
            let k = 0,
              z1 = 0;
            for (let z = 0; z < 4; z++)
              if (ji[i * 4 + z] !== A) {
                jw[i * 4 + z] = Math.round((jw[i * 4 + z] * (1 - w)) / (1 - wa));
                k += jw[i * 4 + z];
              } else z1 = z;
            jw[i * 4 + z1] = 255 - k;
            wa = w;
          }
        }
        const t2 = t + (OURLET - 0.6) * lisse(t, 0.12, 0.58),
          rx = T.map((z) => v[z] - d[z] * t * L),
          R = Math.hypot(...rx) || 1,
          but = L * (0.232 + 0.02 * lisse(t, 0.05, 0.45)),
          f = 1 + (Math.min(1, but / R) - 1) * wa * lisse(t, -0.25, 0.15);
        for (let z = 0; z < 3; z++) P[o + z] = u[z] + d[z] * t2 * L + rx[z] * f;
        continue;
      } // manche : longueur, puis tour de bras
      const y = T.map((z) => P[o + z] - e[z]),
        s2 = (y[0] * g[0] + y[1] * g[1] + y[2] * g[2]) / M;
      if (wh > 0.02) {
        _mz.set(P[o] - h[0], P[o + 1] - h[1], P[o + 2] - h[2]);
        const m0 = _mz.toArray();
        _mz.applyQuaternion(mq).multiplyScalar(0.9);
        const m1 = _mz.toArray();
        for (let z = 0; z < 3; z++) P[o + z] = h[z] + m0[z] + (m1[z] - m0[z]) * wh;
        if (wh > 0.5) continue;
      }
      if (s2 > 0) {
        const f = (k[0] === 'f' ? 0.04 : 0.13) * Math.exp(-(((s2 - 0.24) / 0.2) ** 2)) - 0.02 * lisse(s2, 0.7, 1);
        for (let z = 0; z < 3; z++) P[o + z] += (y[z] - g[z] * s2 * M) * f;
      } // avant-bras : masse près du coude, poignet fin
      else if (t > 0.3) {
        const f = (k[0] === 'f' ? 0.02 : 0.09) * Math.exp(-(((t - 0.66) / 0.2) ** 2));
        for (let z = 0; z < 3; z++) P[o + z] += (v[z] - d[z] * t * L) * f;
      }
    }
  }
  taille(k, P, ji, jw);
}
/* Silhouette féminine : taille marquée, buste plus fin, cuisses un peu allégées. */
function taille(k, P, ji, jw) {
  if (k[0] !== 'f') return;
  const J = D.h.chars[k].joints,
    W = J[BI('Spine1')],
    yW = W[1] - 0.015,
    C = J[BI('Spine2')][1] + 0.05,
    H = J[BI('LeftUpLeg')],
    G = J[BI('LeftLeg')],
    br = new Set(['Left', 'Right'].flatMap((s) => ['Arm', 'ForeArm', 'Hand'].map((b) => BI(s + b))));
  for (let i = 0; i < P.length / 3; i++) {
    let a = 0;
    for (let z = 0; z < 4; z++) if (br.has(ji[i * 4 + z])) a += jw[i * 4 + z] / 255;
    const y = P[i * 3 + 1],
      m = (1 - a) * lisse(y, H[1] - 0.1, H[1] + 0.02);
    if (m > 0) {
      const f = 0.17 * Math.exp(-(((y - yW) / 0.085) ** 2)) + 0.07 * Math.exp(-(((y - C) / 0.1) ** 2));
      P[i * 3] *= 1 - f * m;
      P[i * 3 + 2] = W[2] + (P[i * 3 + 2] - W[2]) * (1 - f * 0.75 * m);
    }
    if (y < H[1] - 0.04 && y > 0.12 && !a) {
      const q = P[i * 3] > 0 ? 1 : -1,
        t = Math.min(1, Math.max(0, (H[1] - y) / (H[1] - G[1]))),
        cx = q * (H[0] + (G[0] - H[0]) * t),
        e = 0.075 * lisse(H[1] - 0.04 - y, 0, 0.12) * lisse(y, 0.12, 0.22);
      P[i * 3] += (cx - P[i * 3]) * e;
      P[i * 3 + 2] += (H[2] - P[i * 3 + 2]) * e * 0.8;
    }
  }
}
/* Chaussettes et crampons : construits ici, sections par sections, à la place des modèles d'origine (chaussures de ville). */
const inter = (T, x) => {
  let i = 1;
  while (i < T.length - 1 && x > T[i][0]) i++;
  const a = T[i - 1],
    b = T[i],
    f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))),
    t = f * f * (3 - 2 * f);
  return a.map((v, k) => (k ? v + (b[k] - v) * (0.5 * f + 0.5 * t) : 0));
};
/* Jambe sculptée. h : 0 hanche, 1 genou, 2 cheville. an : 0 devant, +90 côté extérieur, 180 derrière. Rayons d'un athlète (cuisse 56 cm de tour, mollet 40, cheville 22), puis chaque muscle en relief. */
const TOUR = [
  [0.36, 0.09, 0.094, 0.006],
  [0.55, 0.089, 0.093, 0.01],
  [0.68, 0.082, 0.087, 0.01],
  [0.8, 0.072, 0.077, 0.007],
  [0.9, 0.0625, 0.067, 0.003],
  [1, 0.0575, 0.061, -0.001],
  [1.08, 0.0545, 0.056, -0.006],
  [1.18, 0.0565, 0.061, -0.013],
  [1.27, 0.058, 0.0635, -0.017],
  [1.36, 0.0555, 0.06, -0.016],
  [1.47, 0.048, 0.052, -0.011],
  [1.6, 0.0395, 0.043, -0.005],
  [1.75, 0.0325, 0.0365, -0.001],
  [1.88, 0.031, 0.037, 0],
  [2.03, 0.0325, 0.04, 0.004],
];
const MUSC = [
  [58, 0.68, 34, 0.12, 0.011],
  [-46, 0.835, 25, 0.06, 0.0135],
  [4, 0.68, 17, 0.13, 0.006],
  [22, 0.82, 13, 0.1, -0.0065],
  [-14, 0.8, 12, 0.1, -0.0055],
  [140, 0.64, 30, 0.15, 0.0075],
  [-140, 0.64, 30, 0.15, 0.0075],
  [180, 0.72, 14, 0.18, -0.0065],
  [142, 0.94, 17, 0.07, 0.0045],
  [-142, 0.94, 17, 0.07, 0.005],
  [180, 1.0, 26, 0.055, -0.0055],
  [0, 0.995, 25, 0.034, 0.0115],
  [52, 0.99, 18, 0.045, -0.0055],
  [-52, 0.99, 18, 0.045, -0.005],
  [0, 0.925, 30, 0.022, -0.0035],
  [0, 1.105, 15, 0.028, 0.005],
  [-62, 1.03, 20, 0.04, 0.0035],
  [-146, 1.275, 34, 0.08, 0.013],
  [146, 1.235, 30, 0.075, 0.0095],
  [180, 1.27, 11, 0.09, -0.0045],
  [-100, 1.42, 28, 0.05, -0.0025],
  [98, 1.36, 24, 0.12, 0.003],
  [0, 1.45, 46, 0.2, 0.0025],
  [90, 1.76, 30, 0.1, -0.002],
  [-90, 1.76, 30, 0.1, -0.002],
  [180, 1.8, 18, 0.12, 0.0025],
  [96, 1.975, 20, 0.03, 0.0035],
  [-92, 1.965, 20, 0.03, 0.0045],
];
function forme(h, an) {
  const b = inter(TOUR, h);
  let m = 0;
  for (const [a, c, sa, sh, e] of MUSC) {
    const z = (h - c) / sh;
    if (z > 3 || z < -3) continue;
    const d = (((an - a + 540) % 360) - 180) / sa;
    if (d > 3 || d < -3) continue;
    m += e * Math.exp(-(d * d + z * z) * 0.5 * 1.4);
  }
  const A = an / 57.2958,
    sn = Math.sin(A),
    cs = Math.cos(A),
    R = 1 / Math.hypot(sn / b[1], cs / b[2]) + m;
  return [sn * R, cs * R + b[3], m];
}
const plie = (d) => lisse(d, -0.075, 0.075); // part du tibia autour du genou, d en mètres sous l'articulation
const PIED = [
  [0, 0.016, 0.062, 0.02],
  [0.04, 0.027, 0.08, 0.016],
  [0.12, 0.0345, 0.088, 0.013],
  [0.25, 0.0345, 0.086, 0.013],
  [0.38, 0.034, 0.076, 0.014],
  [0.52, 0.039, 0.064, 0.013],
  [0.66, 0.0455, 0.054, 0.012],
  [0.78, 0.0455, 0.047, 0.013],
  [0.88, 0.039, 0.04, 0.016],
  [0.95, 0.028, 0.034, 0.02],
  [1, 0.012, 0.027, 0.025],
];
/* Atelier : ajoute des surfaces à un maillage existant (sommets, normales calculées, poids), en deux niveaux de détail. */
function atelier(g, garde, lo0) {
  const at = g.attributes,
    P = [...at.position.array],
    N = [...at.normal.array],
    U = [...at.uv.array],
    O = [...at.ao.array],
    I = [...at.skinIndex.array],
    W = [...at.skinWeight.array],
    n0 = P.length / 3,
    tri = (a) => {
      const o = [];
      for (let t = 0; t < a.length; t += 3)
        if (garde(a[t], U, I) || garde(a[t + 1], U, I) || garde(a[t + 2], U, I)) o.push(a[t], a[t + 1], a[t + 2]);
      return o;
    },
    hi = tri(g.index.array),
    lo = lo0 ? tri(lo0) : null;
  const v = (p, n, u, ao, j) => {
    P.push(...p);
    N.push(...n);
    U.push(...u);
    O.push(ao);
    const q = [0, 0, 0, 0],
      w = [0, 0, 0, 0];
    j.forEach(([b, x], z) => {
      q[z] = b;
      w[z] = Math.round(x * 255);
    });
    I.push(...q);
    W.push(...w);
    return P.length / 3 - 1;
  };
  const nappe = (R, C, f, flip) => {
    const b = P.length / 3,
      Q = [];
    for (let i = 0; i < R; i++) for (let j = 0; j <= C; j++) Q.push(f(i, j / C));
    const at_ = (i, j) => Q[Math.min(R - 1, Math.max(0, i)) * (C + 1) + j].p;
    for (let i = 0; i < R; i++)
      for (let j = 0; j <= C; j++) {
        const a = at_(i - 1, j),
          d = at_(i + 1, j),
          e = at_(i, j === 0 ? C - 1 : j - 1),
          h = at_(i, j === C ? 1 : j + 1),
          x = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
          y = [h[0] - e[0], h[1] - e[1], h[2] - e[2]],
          m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]],
          l = (Math.hypot(...m) || 1) * (flip ? -1 : 1),
          z = Q[i * (C + 1) + j];
        v(z.p, z.n || m.map((t) => t / l), z.u, z.ao, z.w);
      }
    const idx = (o, pi, pj) => {
      for (let i = 0; i < R - 1; i += pi)
        for (let j = 0; j < C; j += pj) {
          const i2 = Math.min(R - 1, i + pi),
            A = b + i * (C + 1) + j,
            B = A + pj,
            E = b + i2 * (C + 1) + j,
            F = E + pj;
          flip ? o.push(A, B, E, B, F, E) : o.push(A, E, B, B, E, F);
        }
    };
    idx(hi, 1, 1);
    if (lo) idx(lo, 2, 2);
  };
  const fin = () => {
    const f = (n, A, T, k, z) => g.setAttribute(n, new THREE.BufferAttribute(new T(A), k, !!z));
    f('position', P, Float32Array, 3);
    f('normal', N, Float32Array, 3);
    f('uv', U, Float32Array, 2);
    f('ao', O, Uint8Array, 1, 1);
    f('skinIndex', I, Uint8Array, 4);
    f('skinWeight', W, Uint8Array, 4, 1);
    g.setIndex(hi);
    if (lo) g.userData.idx0 = new Uint16Array(lo);
  };
  return { P, v, nappe, hi, lo, fin };
}
/* Cuisse, genou et haut du mollet, à la place du tube d'origine (quatre anneaux de huit points). */
function cuisses(k, g) {
  const c = D.h.chars[k],
    A = atelier(
      g,
      (i, U, I) =>
        !(/UpLeg|Leg$/.test(D.h.bones[I[i * 4]]) && U[i * 2] < 0.64 && U[i * 2 + 1] < 0.375 && U[i * 2 + 1] > 0.215),
      g.userData.idx0,
    ),
    kb = { v: 0.95, s: 1, p: 1.07 }[k[2]] || 1;
  for (const S of ['Left', 'Right']) {
    const q = S === 'Left' ? 1 : -1,
      UL = BI(S + 'UpLeg'),
      G = BI(S + 'Leg'),
      u = c.joints[UL],
      e = c.joints[G],
      f = c.joints[BI(S + 'Foot')],
      L = u[1] - e[1],
      M = e[1] - f[1],
      K = (M / 0.441) * kb,
      H = [
        0.4, 0.48, 0.55, 0.61, 0.66, 0.71, 0.755, 0.8, 0.84, 0.875, 0.91, 0.94, 0.965, 0.99, 1.015, 1.04, 1.07, 1.1,
        1.14, 1.18,
      ];
    A.nappe(
      20,
      28,
      (i, a) => {
        const h = H[i],
          F = forme(h, a * 360),
          t = Math.min(1, h),
          w = Math.max(0, h - 1),
          r = h < 0.5 ? 0.86 : h < 0.56 ? 0.93 : h > 1.09 ? 0.94 : 1,
          d = h < 1 ? (h - 1) * L : w * M,
          j = plie(d),
          x = u[0] + (e[0] - u[0]) * t + (f[0] - e[0]) * w,
          z = u[2] + (e[2] - u[2]) * t + (f[2] - e[2]) * w,
          m = Math.abs(a * 2 - 1);
        return {
          p: [x + q * F[0] * K * r, e[1] - d, z + F[1] * K * r],
          u: [0.5 + 0.095 * m, 0.42 - (0.19 * (h - 0.4)) / 0.78],
          ao: Math.round(Math.max(150, Math.min(250, 224 + F[2] * 6500))),
          w: [
            [UL, 1 - j],
            [G, j],
          ],
        };
      },
      q < 0,
    );
  }
  A.fin();
}
function chausser(k, g) {
  const c = D.h.chars[k],
    A = atelier(
      g,
      (i, U) => {
        const x = U[i * 2],
          y = U[i * 2 + 1];
        return !((y < 0.31 && x > 0.69) || (x > 0.8 && y < 0.585));
      },
      g.userData.low && g.userData.low.index.array,
    ),
    { P, v, nappe, hi } = A,
    kb = { v: 0.96, s: 1, p: 1.05 }[k[2]] || 1;
  for (const S of ['Left', 'Right']) {
    const q = S === 'Left' ? 1 : -1,
      G = BI(S + 'Leg'),
      F = BI(S + 'Foot'),
      T = BI(S + 'ToeBase'),
      UL = BI(S + 'UpLeg'),
      e = c.joints[G],
      f = c.joints[F],
      t = c.joints[T],
      M = e[1] - f[1],
      K = (M / 0.441) * kb;
    /* chaussette : bord replié, mollet, cheville */
    const RW = [
      0.08, 0.06, 0.068, 0.1, 0.14, 0.18, 0.22, 0.26, 0.3, 0.345, 0.39, 0.44, 0.5, 0.57, 0.65, 0.73, 0.81, 0.89, 0.96,
      1.03,
    ];
    nappe(
      20,
      24,
      (i, a) => {
        const w = RW[i],
          Q = forme(1 + w, a * 360),
          ep = (i === 0 ? -0.003 : i < 3 ? 0.0032 : 0.0022) + 0.0012 * Math.sin(w * 95) * lisse(w, 0.74, 0.88),
          sn = Math.sin(a * 6.28318),
          cs = Math.cos(a * 6.28318),
          kj = ({ v: 0.95, s: 1, p: 1.07 }[k[2]] * M) / 0.441,
          x = e[0] + (f[0] - e[0]) * w,
          z = e[2] + (f[2] - e[2]) * w,
          wk = plie(w * M),
          wf = lisse(w, 0.84, 1.06);
        return {
          p: [x + q * (Q[0] * kj + sn * ep), e[1] - w * M, z + Q[1] * kj + cs * ep],
          u: [0.82 + 0.08 * a, 0.555 - 0.19 * Math.max(0, Math.min(1, (w - 0.057) / 0.97))],
          ao: i === 0 ? 90 : Math.round(Math.min(250, 226 + Q[2] * 2600 - 55 * lisse(w, 0.85, 1.03))),
          w: [
            [G, wk * (1 - wf)],
            [UL, (1 - wk) * (1 - wf)],
            [F, wf],
          ],
        };
      },
      q < 0,
    );
    /* chaussure : du talon à la pointe */
    const dx = t[0] - f[0],
      dz = t[2] - f[2],
      dl = Math.hypot(dx, dz) || 1,
      ax = dx / dl,
      az = dz / dl,
      Lg = ((0.283 * K) / kb) * (0.5 + 0.5 * kb),
      z0 = (-0.068 * K) / kb,
      St = [0, 0.02, 0.05, 0.1, 0.17, 0.25, 0.33, 0.42, 0.52, 0.61, 0.7, 0.78, 0.85, 0.91, 0.96, 0.985, 1],
      at2 = (s0, x) => [f[0] + ax * (z0 + s0 * Lg) + az * x, f[2] + az * (z0 + s0 * Lg) - ax * x];
    nappe(
      17,
      18,
      (i, a) => {
        const s0 = St[i],
          b = inter(PIED, s0),
          bo = i === 0 || i === 16 ? 0.25 : 1,
          an = a * 6.28318,
          cs = Math.cos(an),
          sn = Math.sin(an),
          arc = 0.0055 * Math.sin(Math.PI * Math.min(1, s0 * 1.5)) * q,
          ha = b[2] * (K * 0.5 + 0.5),
          ba = b[3],
          mi = ba + (ha - ba) * 0.36,
          x = Math.sign(sn) * Math.pow(Math.abs(sn), 0.82) * b[1] * bo * (0.6 + 0.4 * kb) - arc,
          yy =
            cs > 0
              ? mi + (ha - mi) * Math.pow(cs, 0.85) * (bo < 1 ? 0.6 : 1)
              : mi + (mi - ba) * -Math.pow(-cs, 0.45) * (bo < 1 ? 0.7 : 1),
          [X0, Z0] = at2(s0, x),
          wt = lisse((s0 * Lg + z0) / dl, 0.72, 1.2);
        return {
          p: [X0, yy, Z0],
          u: [0.7 + 0.28 * s0, 0.02 + 0.28 * a],
          ao: cs < -0.3 ? 120 : Math.round(236 - 70 * Math.max(0, cs) * lisse(s0, 0.42, 0.2)),
          w: [
            [F, 1 - wt],
            [T, wt],
          ],
        };
      },
      true,
    );
    /* crampons */
    for (const [s0, x] of [
      [0.1, 0.018],
      [0.1, -0.018],
      [0.22, 0.018],
      [0.22, -0.018],
      [0.6, 0.032],
      [0.6, -0.032],
      [0.72, 0.033],
      [0.72, -0.033],
      [0.72, 0],
      [0.86, 0.022],
      [0.86, -0.022],
    ]) {
      const h = inter(PIED, s0)[3] + 0.004,
        b = P.length / 3,
        [X0, Z0] = at2(s0, x),
        wt = lisse((s0 * Lg + z0) / dl, 0.72, 1.2);
      for (let z = 0; z < 6; z++) {
        const an = z * 1.0472,
          cs = Math.cos(an),
          sn = Math.sin(an);
        for (const [y, rr] of [
          [h, 0.0065],
          [0, 0.0045],
        ])
          v([X0 + cs * rr, y, Z0 + sn * rr], [cs, 0, sn], [0.715, 0.16], 110, [
            [F, 1 - wt],
            [T, wt],
          ]);
      }
      for (let z = 0; z < 6; z++) {
        const A = b + z * 2,
          B = b + ((z + 1) % 6) * 2;
        hi.push(A, A + 1, B, B, A + 1, B + 1);
      }
      for (let z = 1; z < 5; z++) hi.push(b + 1, b + 1 + z * 2, b + 3 + z * 2);
    }
  }
  A.fin();
  if (A.lo) leger(g);
}
/* Positions stockées en 1/8000 m, normales en 1/127 : trois gabarits pour quatre visages sans alourdir le téléchargement. */
const dec = (a, s) => {
  const q = arr(a),
    f = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) f[i] = q[i] / s;
  return f;
};
function geo(k, part) {
  const key = k + part;
  if (D.geo[key]) return D.geo[key];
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
  const P0 = dec(P[0], 8000);
  if (part !== 'hair') modeler(k, part, P0, arr(s.ji), arr(s.jw), arr(s.uv));
  g.setAttribute('position', new THREE.BufferAttribute(P0, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(dec(P[1], 127), 3));
  g.setAttribute(
    'ao',
    c[part + 'A']
      ? new THREE.BufferAttribute(arr(c[part + 'A']), 1, true)
      : new THREE.BufferAttribute(new Uint8Array(P[0][1] / 3).fill(225), 1, true),
  );
  g.setAttribute('uv', new THREE.BufferAttribute(arr(s.uv), 2));
  g.setIndex(new THREE.BufferAttribute(arr(s.idx), 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(arr(s.ji), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(arr(s.jw), 4, true));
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
        A[i] = part === 'skin' && /Leg/.test(D.h.bones[b]) ? 178 + A[i] * 0.3 : 118 + A[i] * 0.54;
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
    cuisses(k, g);
    reperer(g);
    leger(g);
  }
  if (part === 'kit') chausser(k, g);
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
/* Mains : doigts repliés comme en course, pouce posé dessus. Trois articulations, rotation progressive autour de l'axe des phalanges. */
/* Main gauche : copie en miroir de la droite, sommet à sommet (l'originale avait les doigts pliés à l'envers). */
const MIROIR =
  't3.8k,t4.jc,t5.ja,t6.8l,t7.j9,t8.8o,t9.j8,ta.8q,tb.8s,tc.j6,td.8u,te.8x,tf.8w,tg.8v,th.8y,ti.8z,tj.90,tk.91,tl.92,tm.93,tn.94,to.95,tp.96,tq.97,tr.98,ts.hc,tt.9a,tu.a4,tv.9c,tw.a2,tx.9e,ty.9f,tz.9g,u0.9n,u1.9o,u2.9j,u3.9s,u4.9l,u5.9m,u6.9p,u7.9o,u8.9n,u9.9r,ua.9j,ub.9t,uc.9s,ud.9v,ue.9l,uf.9w,ug.9x,uh.9y,ui.9z,uj.a0,uk.a2,ul.9e,um.9c,un.a4,uo.9a,up.a6,uq.a9,ur.a8,us.a7,ut.aa,uu.ab,uv.ac,uw.ad,ux.ae,uy.af,uz.ag,v0.ah,v1.ai,v2.aj,v3.ak,v4.al,v5.am,v6.an,v7.ao,v8.b2,v9.b4,va.ar,vb.ak,vc.al,vd.as,ve.am,vf.av,vg.an,vh.ax,vi.ao,vj.az,vk.b2,vl.b1,vm.b4,vn.b3,vo.b5,vp.b6,vq.b7,vr.b8,vs.b9,vt.ba,vu.bb,vv.bp,vw.bd,vx.be,vy.bf,vz.bg,w0.bh,w1.bi,w2.bh,w3.bi,w4.bg,w5.bf,w6.be,w7.bd,w8.bp,w9.bq,wa.bt,wb.bs,wc.br,wd.bv,we.bu,wf.bw,wg.bx,wh.bz,wi.by,wj.c0,wk.c1,wl.c2,wm.c3,wn.c4,wo.c5,wp.c6,wq.cp,wr.c8,ws.ct,wt.cv,wu.cb,wv.cc,ww.cd,wx.ce,wy.d7,wz.d8,x0.ch,x1.ci,x2.cl,x3.c5,x4.c4,x5.cm,x6.c6,x7.co,x8.cp,x9.cq,xa.c8,xb.cs,xc.ct,xd.cu,xe.cv,xf.cw,xg.cx,xh.cy,xi.cz,xj.d0,xk.d1,xl.d2,xm.cc,xn.cb,xo.cd,xp.ce,xq.d7,xr.d8,xs.ch,xt.da,xu.dd,xv.dc,xw.db,xx.de,xy.df,xz.dg,y0.dh,y1.di,y2.dj,y3.dk,y4.dl,y5.dm,y6.dn,y7.do,y8.dr,y9.dq,ya.dp,yb.ds,yc.dt,yd.du,ye.dv,yf.dw,yg.dx,yh.dy,yi.dz,yj.e0,yk.e1,yl.e2,ym.e3,yn.f3,yo.f4,yp.e6,yq.e7,yr.f7,ys.ej,yt.ea,yu.eb,yv.en,yw.ed,yx.ee,yy.et,yz.eg,z0.ej,z1.ea,z2.eh,z3.ek,z4.eb,z5.em,z6.en,z7.eo,z8.ed,z9.eq,za.ee,zb.es,zc.et,zd.eu,ze.ev,zf.ew,zg.ex,zh.ey,zi.ez,zj.f0,zk.e2,zl.e3,zm.f3,zn.f4,zo.e6,zp.e7,zq.f7,zr.f8,zs.f9,zt.fa,zu.fb,zv.fc,zw.fd,zx.fe,zy.ff,zz.fg,100.g2,101.fi,102.g4,103.g5,104.fl,105.fm,106.fn,107.fo,108.fp,109.fq,10a.fr,10b.fs,10c.ft,10d.fu,10e.fv,10f.fw,10g.fx,10h.fy,10i.fz,10j.g2,10k.fi,10l.g4,10m.g5,10n.fl,10o.g7,10p.j4,10q.g8,10r.ga,10s.gb,111.gk,112.gu,113.gm,114.gs,115.go,116.gq,117.gq,118.gr,119.gs,11a.gt,11b.gu,11c.gv,11d.gw,11e.gx,11f.hd,11g.gz,11h.h0,11i.h1,11j.h2,11k.h3,11l.h4,11m.h5,11n.h6,11o.h7,11p.gw,11q.h8,11r.ha,11s.hd,11t.hc,11u.98,11v.he,11w.9g,11x.9f,11y.hf,11z.hi,120.hj,121.hf,122.hl,123.jb,124.hn,125.hv,126.hp,127.hq,128.hr,129.hs,12a.ht,12b.hu,12c.hv,12d.hw,12e.hx,12f.hy,12g.hz,12h.i0,12i.i1,12j.i2,12k.i3,12l.i4,12m.i5,12n.i6,12o.i8,12p.i8,12q.ic,12r.ia,12s.i5,12t.ic,13k.jb,13l.j4,13m.hj,13n.j6,13p.j8,13q.j9,13r.ja,13s.jb,13t.jc,13u.ja,13v.h6'
    .split(',')
    .map((x) => x.split('.').map((y) => parseInt(y, 36)));
function miroir(g, J) {
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    I = g.attributes.skinIndex.array,
    W = g.attributes.skinWeight.array,
    l = J[BI('LeftHand')],
    r = J[BI('RightHand')],
    H = BI('RightHand');
  for (const [a, b] of MIROIR) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (I[b * 4 + k] === H) w += W[b * 4 + k] / 255;
    const q = [l[0] - (P[b * 3] - r[0]), l[1] + P[b * 3 + 1] - r[1], l[2] + P[b * 3 + 2] - r[2]],
      m = [-N[b * 3], N[b * 3 + 1], N[b * 3 + 2]];
    for (let k = 0; k < 3; k++) {
      P[a * 3 + k] += (q[k] - P[a * 3 + k]) * w;
      N[a * 3 + k] += (m[k] - N[a * 3 + k]) * w;
    }
  }
}
function mains(g, J) {
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    ji = g.attributes.skinIndex.array,
    v = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    o = new THREE.Vector3();
  for (const S of ['Right']) {
    const b = BI(S + 'Hand'),
      w = new THREE.Vector3().fromArray(J[b]),
      l = [];
    for (let i = 0; i < P.length / 3; i++) if (ji[i * 4] === b) l.push(i);
    const d = w
        .clone()
        .sub(new THREE.Vector3().fromArray(J[BI(S + 'ForeArm')]))
        .normalize(),
      a = new THREE.Vector3();
    let n = 0,
      L = 0;
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      L = Math.max(L, v.dot(d));
    }
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      if (v.dot(d) > L * 0.72) {
        a.add(v);
        n++;
      }
    }
    a.normalize();
    /* pouce : partie large et proche du poignet ; paume = doigts x pouce (main gauche), l'inverse à droite */
    const t = new THREE.Vector3();
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      const s = v.dot(a);
      v.addScaledVector(a, -s);
      if (s > L * 0.3 && s < L * 0.6 && v.length() > L * 0.3) t.add(v);
    }
    t.normalize();
    const p = a
      .clone()
      .cross(t)
      .multiplyScalar(S === 'Left' ? 1 : -1)
      .normalize();
    J.paume = p;
    t.crossVectors(p, a)
      .multiplyScalar(S === 'Left' ? 1 : -1)
      .normalize();
    const ax = a.clone().cross(p).normalize(),
      J3 = [
        [0.5, 0.42],
        [0.69, 0.5],
        [0.84, 0.3],
      ];
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      const s = v.dot(a) / L,
        e = v.dot(t) / L;
      o.fromArray(N, i * 3);
      if ((e > 0.24 && s < 0.68) || e > 0.3) {
        const k = Math.min(1, Math.max(0, (e - 0.22) / 0.14));
        q.setFromAxisAngle(a, (S === 'Left' ? 1 : -1) * 0.55 * k);
        v.applyQuaternion(q);
        o.applyQuaternion(q);
      } else
        for (let k = 2; k >= 0; k--) {
          const [c, g0] = J3[k],
            c1 = c - Math.max(0, -e - 0.05) * 0.3,
            f = Math.min(1, Math.max(0, (s - c1 + 0.05) / 0.1));
          if (!f) continue;
          q.setFromAxisAngle(ax, g0 * f * f * (3 - 2 * f));
          v.addScaledVector(a, -c1 * L);
          v.applyQuaternion(q);
          v.addScaledVector(a, c1 * L);
          o.applyQuaternion(q);
        }
      v.add(w).toArray(P, i * 3);
      o.toArray(N, i * 3);
    }
  }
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
const lisi = (x, a, b, p, q) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return p + (q - p) * t * t * (3 - 2 * t);
  },
  bord = (c) => {
    const f = Math.atan2(Math.abs(c[0]), c[2]) * 57.2958;
    return f < 34
      ? lisi(f, 0, 34, 1.1, 1.12)
      : f < 54
        ? lisi(f, 34, 54, 1.12, 0.98)
        : f < 70
          ? lisi(f, 54, 70, 0.98, 0.86)
          : f < 80
            ? lisi(f, 70, 80, 0.86, 0.52)
            : f < 100
              ? 0.52
              : f < 135
                ? lisi(f, 100, 135, 0.52, 0.22)
                : 0.22;
  };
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
/* ----- Visage scanné -----
   Une fiche {id, F: points rangés, img: peau dépliée (canvas ou image), ton: [r,v,b], cote, yeux, cheveux: 'a'..'d' ou '' (rasé), teinte: [r,v,b] ou null, clair: -1..1}
   devient une peau, un maillage par gabarit et une couleur de cheveux. */
export const CADRE = [0.62, 0.13, 0.36, 0.75]; // rectangle de la tête sur le patron (fractions, y vers le bas)
let CARTE = null,
  FRONT = null;
export const carteVisage = async (base = '') => {
  if (!CARTE) {
    const i = new Image();
    i.src = base + 'scan/front.jpg';
    const [c] = await Promise.all([fetch(base + 'scan/carte.json').then((r) => r.json()), i.decode()]);
    FRONT = i;
    CARTE = c;
  }
  return CARTE;
};
const tete = (u, i) => u[i * 2] > 0.636 && u[i * 2 + 1] > 0.14 && u[i * 2 + 1] < 0.83,
  oeil = (u) => (i) => (u[i * 2] > 0.858 && u[i * 2 + 1] > 0.862 ? 1 : 0);
/* Repères utiles au scan : tête de référence du gabarit `k`. */
export function teteRef(k = 'a_s') {
  const g = geo(k, 'skin'),
    u = g.attributes.uv.array,
    pos = g.attributes.position.array,
    all = g.index.array,
    idx = [];
  for (let t = 0; t < all.length; t += 3)
    if (tete(u, all[t]) && tete(u, all[t + 1]) && tete(u, all[t + 2])) idx.push(all[t], all[t + 1], all[t + 2]);
  const xo = oeil(u);
  return {
    pos,
    uv: u,
    idx,
    tous: all,
    L: points(pos, CARTE),
    zone: (i) => tete(u, i),
    oeil: (i) => (xo(i) ? (pos[i * 3] < 0.002 ? 1 : 2) : 0),
  };
}
const lum3 = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11,
  joues = {};
const imgData = (im, n) => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, n, n);
  return g.getImageData(0, 0, n, n);
};
function joue(k) {
  if (joues[k]) return joues[k];
  const d = imgData(TX['skin_' + k].image, 512),
    r = teteRef(),
    c = JOUE.map((i) => {
      let u = 0,
        v = 0;
      for (let q = 0; q < 3; q++) {
        const s = CARTE.tri[i * 3 + q],
          w = CARTE.poids[i * 3 + q] / 1000;
        u += r.uv[s * 2] * w;
        v += r.uv[s * 2 + 1] * w;
      }
      return teinte(d, u * 512, (1 - v) * 512, 3);
    });
  return (joues[k] = [0, 1, 2].map((q) => c.map((a) => a[q]).sort((a, b) => a - b)[3]));
}
/* Balance des blancs : une peau reste dans une bande étroite de rapports rouge/vert et bleu/vert ; on y ramène la photo entière. */
const balance = (t) => {
  const g = Math.max(1, t[1]),
    s = Math.min(1, Math.max(0, (lum3(t) - 50) / 110)),
    r = Math.min(1.72 - 0.34 * s, Math.max(1.31, t[0] / g)),
    b = Math.min(0.8, Math.max(0.6, t[2] / g)),
    q = [r * g, g, b * g],
    k = lum3(t) / lum3(q);
  return q.map((x, i) => (x * k) / Math.max(1, t[i]));
};
function peauScan(f0) {
  const wb = balance(f0.ton),
    f = { ...f0, ton: f0.ton.map((x, i) => x * wb[i]) };
  const S = f.cote || 2048,
    cl = Math.min(1, 176 / lum3(f.ton)) * (1 + (f.clair || 0) * 0.25),
    k = 'abcd'
      .split('')
      .sort((a, b) => Math.abs(lum3(joue(a)) - lum3(f.ton)) - Math.abs(lum3(joue(b)) - lum3(f.ton)))[0],
    b = joue(k),
    nu = document.createElement('canvas'),
    nx = ((nu.width = nu.height = 1024), nu.getContext('2d', { willReadFrequently: true }));
  nx.drawImage(TX['skin_' + k].image, 0, 0, 1024, 1024);
  nx.drawImage(FRONT, 'abcd'.indexOf(k) * 100, 0, 100, 180, 790, 440, 100, 180);
  const d = nx.getImageData(0, 0, 1024, 1024),
    y = d.data,
    g = [0, 1, 2].map((c) => (f.ton[c] / b[c]) * cl);
  for (let i = 0; i < y.length; i += 4) {
    y[i] *= g[0];
    y[i + 1] *= g[1];
    y[i + 2] *= g[2];
  }
  const q = document.createElement('canvas');
  q.width = q.height = 1024;
  q.getContext('2d').putImageData(d, 0, 0);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(q, 0, 0, S, S);
  const e = TX['skin_' + (f.yeux === 'd' || (f.yeux === 'p' && f.ib) ? 'd' : 'a')].image,
    n = e.width;
  x.drawImage(e, n * 0.858, 0, n * 0.142, n * 0.138, S * 0.858, 0, S * 0.142, S * 0.138);
  if (f.yeuxImg && f.yeux === 'p') x.drawImage(f.yeuxImg, S * 0.858, 0, S * 0.142, S * 0.138);
  if (f.img) {
    const w = CADRE[2] * S,
      h = CADRE[3] * S,
      t = document.createElement('canvas');
    t.width = f.img.width;
    t.height = f.img.height;
    const z = t.getContext('2d', { willReadFrequently: true });
    z.drawImage(f.img, 0, 0);
    {
      const a = z.getImageData(0, 0, t.width, t.height),
        q = a.data;
      for (let i = 0; i < q.length; i += 4) {
        q[i] *= wb[0];
        q[i + 1] *= wb[1];
        q[i + 2] *= wb[2];
      }
      z.putImageData(a, 0, 0);
    }
    if (cl !== 1) {
      z.globalCompositeOperation = 'source-atop';
      z.fillStyle = cl > 1 ? `rgba(255,255,255,${Math.min(0.3, (cl - 1) * 0.6)})` : `rgba(0,0,0,${1 - cl})`;
      z.fillRect(0, 0, t.width, t.height);
    }
    x.drawImage(t, CADRE[0] * S, CADRE[1] * S, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/* ----- Tête réaliste (scan 2) : elle remplace la tête et le cou du gabarit ----- */
const COUPE2 = {
  g: { haut: 0.95, cote: 0.7, av: 0, ar: 0, frise: 1 },
  c: { haut: 1.3, cote: 0.36, av: 0.3, ar: 0 },
  a: { haut: 2.9, cote: 1.1, av: 0.8, ar: 0 },
  d: { haut: 2.4, cote: 0.75, av: 0, ar: 0.8 },
  b: { haut: 4.2, cote: 3.4, av: 0, ar: 0, frise: 1 },
  '': { haut: 0.12, cote: 0.1, av: 0, ar: 0 },
};
export const chargeTete = () => chargerTete(charge, new URL('scan/', import.meta.url).href);
function tete2(f) {
  const wb = balance(f.ton),
    t2 = f.ton.map((x, i) => x * wb[i]),
    cl = Math.min(1, 176 / lum3(t2)) * (1 + (f.clair || 0) * 0.25),
    k = f.cheveux || '',
    t = f.teinte || [60, 46, 36],
    auto = !f.tk || f.tk === 'auto',
    tr = t.map((x, i) => (auto ? Math.max(14, x) * wb[i] * Math.max(1, cl * 0.95) : Math.max(14, x))),
    ir = f.yeux === 'd' ? [88, 118, 142] : f.yeux === 'a' ? [92, 62, 40] : f.ir,
    H = habillerTete(
      f,
      wb.map((x) => x * cl),
      tr,
      k ? { i: 0.5, t: 0.22, m: 0.6, u: 0.85 }[k] || 1 : 0.34,
      ir,
    );
  const map = new THREE.CanvasTexture(H.c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const col = new THREE.Color().setRGB(...tr.map((x) => Math.pow(x / 255, 2.2) * (auto ? 1.9 : 1.35))),
    dt = new THREE.DataTexture(H.t, H.g, H.g, THREE.RedFormat);
  dt.magFilter = dt.minFilter = THREE.LinearFilter;
  dt.needsUpdate = true;
  const lg = !!LONGS[k],
    fem = f.sexe === 'f';
  const cc = document.createElement('canvas');
  cc.width = cc.height = 256;
  cc.getContext('2d').putImageData(new ImageData(dessinerCils(256), 256, 256), 0, 0);
  const ct = new THREE.CanvasTexture(cc);
  ct.colorSpace = THREE.SRGBColorSpace;
  ct.anisotropy = 4;
  const mt = Object.assign(new THREE.MeshStandardMaterial({ map, roughness: 0.52, metalness: 0 }), {
    userData: { tete: true },
  });
  return {
    f,
    h: fem ? 'f' : 'a',
    k,
    lg,
    g: {},
    H,
    map2: map,
    dt,
    ct,
    cils: new THREE.MeshBasicMaterial({
      map: ct,
      color: 0x8a8a8a,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    peau: dress(
      new THREE.MeshStandardMaterial({
        map: peauScan({ cote: 1024, ...f, img: null, yeuxImg: null, yeux: 'a' }),
        roughness: 0.5,
        metalness: 0,
      }),
      'skin',
      false,
      racine('r', col),
    ),
    tete: dress(mt, 'skin', false, null),
    poil:
      STYLES[k] || lg
        ? [matiereMeches(THREE, col, false, lg), matiereMeches(THREE, col, true, lg)]
        : [
            poilTete(THREE, dt, col, false, k === 'b' || k === 'g'),
            poilTete(THREE, dt, col, true, k === 'b' || k === 'g'),
          ],
  };
}
/* Visages des autres joueurs : images générées (jeu SFHQ, licence MIT), aucune vraie personne. */
const AUTRES = [];
export async function chargeVisages() {
  try {
    const u = new URL('visages/', import.meta.url).href,
      im = (s) =>
        new Promise((ok, ko) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = ko;
          i.src = s;
        }),
      [L] = await Promise.all([fetch(u + 'visages.json').then((r) => r.json()), chargeTete()]);
    const V = await Promise.all(
      L.map(async (f, i) => ({
        ...f,
        forme: { c: f.c, e: f.e },
        cote: 512,
        tk: 'p',
        img: await im(u + 'v' + i + '.jpg'),
        dens: await im(f.dens),
      })),
    );
    AUTRES.push(
      ...V.map((f) => {
        const v = tete2(f);
        v.bot = true;
        return v;
      }),
    );
  } catch (e) {
    console.warn('visages', e);
  }
}
export const autre = (i) => (AUTRES.length ? AUTRES[i % AUTRES.length] : null);
function geoTete(v, bk) {
  if (v.g[bk]) return v.g[bk];
  const { M, C: C2, oe, cl } = PRETE,
    s = geo(bk, 'skin'),
    r = teteRef(bk),
    J = D.h.chars[bk].joints,
    T = caler(surPoints(M.pos, C2), r.L),
    P0 = (v.P0 = v.P0 || formeDe(v.f.forme)),
    n = M.n,
    pos = new Float32Array(n * 3),
    R = T.R;
  for (let i = 0; i < n; i++)
    for (let d = 0; d < 3; d++)
      pos[i * 3 + d] = T.s * (R[d][0] * P0[i * 3] + R[d][1] * P0[i * 3 + 1] + R[d][2] * P0[i * 3 + 2]) + T.t[d];
  const hd = BI('Head'),
    nk = BI('Neck'),
    s2 = BI('Spine2'),
    yN = J[nk][1],
    yH = J[hd][1],
    col = yN - 0.035;
  /* au ras du col, le cou prend la largeur de celui du corps : rien ne traverse le maillot */
  {
    const bp = s.attributes.position.array,
      bj = s.attributes.skinIndex.array,
      A = 24,
      H = 12,
      y0 = yN - 0.09,
      dy = 0.015,
      tb = new Float32Array(A * H),
      nb = new Uint16Array(A * H),
      ax = (y) => J[nk][2] + ((J[hd][2] - J[nk][2]) * (y - yN)) / (yH - yN);
    for (let i = 0; i < bp.length / 3; i++) {
      const y = bp[i * 3 + 1],
        h = Math.round((y - y0) / dy);
      if (
        h < 0 ||
        h >= H ||
        Math.abs(bp[i * 3]) > 0.12 ||
        !(
          bj[i * 4] === nk ||
          bj[i * 4] === hd ||
          bj[i * 4] === s2 ||
          bj[i * 4] === BI('Spine1') ||
          /Shoulder/.test(D.h.bones[bj[i * 4]])
        )
      )
        continue;
      const x = bp[i * 3],
        z = bp[i * 3 + 2] - ax(y),
        t = Math.round((Math.atan2(x, z) / 6.28318 + 1) * A) % A;
      tb[h * A + t] += Math.min(0.12, Math.hypot(x, z));
      nb[h * A + t]++;
    }
    for (let q = 0; q < A * H; q++) if (nb[q]) tb[q] /= nb[q];
    for (let k = 0; k < 12; k++)
      for (let h = 0; h < H; h++)
        for (let t = 0; t < A; t++) {
          const o = h * A + t;
          if (nb[o]) continue;
          let u = 0,
            c = 0;
          for (const [a, b] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            const g = h + a;
            if (g < 0 || g >= H) continue;
            const e = g * A + ((t + b + A) % A);
            if (tb[e]) {
              u += tb[e];
              c++;
            }
          }
          if (c) tb[o] = u / c;
        }
    const lit2 = (t, h) => {
      t = ((t % A) + A) % A;
      h = Math.min(H - 1.01, Math.max(0, h));
      const a = Math.floor(t),
        b = Math.floor(h),
        u = t - a,
        v = h - b,
        q = (i, j) => tb[j * A + (i % A)];
      return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v;
    };
    for (let i = 0; i < n; i++) {
      const y = pos[i * 3 + 1],
        z = pos[i * 3 + 2] - ax(y),
        x = pos[i * 3],
        k =
          lisi(y, yN + 0.012, yN + 0.06, 1, 0) *
          lisi(P0[i * 3 + 1] + 0.25 * Math.max(0, P0[i * 3 + 2]), -7.4, -9.2, 0, 1);
      if (k <= 0) continue;
      const l = Math.hypot(x, z) || 1,
        c = Math.min(l, lit2((Math.atan2(x, z) / 6.28318) * A, (y - y0) / dy) - 0.0035),
        m = l + (c - l) * k;
      pos[i * 3] = (x / l) * m;
      pos[i * 3 + 2] = ax(y) + (z / l) * m;
    }
  }
  const N = normalesTete(M, pos, M.peau),
    NY = normalesTete(M, pos, oe),
    oeS = new Set(oe),
    ao = new Uint8Array(n),
    si = new Uint8Array(n * 4),
    sw = new Uint8Array(n * 4),
    tc = new Float32Array(n * 4);
  const zo = (PRETE.zo = PRETE.zo || imgData(PRETE.zones, 128).data);
  for (let i = 0; i < n; i++) {
    const y = pos[i * 3 + 1],
      z = pos[i * 3 + 2] - J[hd][2],
      w = lisi(y + Math.max(0, z) * 0.55, yH - 0.045, yH + 0.015, 0, 1),
      q = lisi(y, yN - 0.02, yN + 0.035, 0, 1);
    si.set([hd, nk, s2, 0], i * 4);
    const a = Math.round(255 * w),
      b = Math.round((255 - a) * q);
    sw.set([a, b, 255 - a - b, 0], i * 4);
    ao[i] = oeS.has(i)
      ? 255
      : Math.round(
          60 +
            190 *
              Math.min(
                1,
                zo[
                  (Math.min(127, ((1 - M.uv[i * 2 + 1]) * 128) | 0) * 128 + Math.min(127, (M.uv[i * 2] * 128) | 0)) * 4
                ] / 140,
              ),
        );
  }
  const mk = (ix) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(M.uv, 2));
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    g.setAttribute('tc', new THREE.BufferAttribute(tc, 4));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
    return g;
  };
  const nn = Float32Array.from(N);
  for (const i of oeS) for (let k = 0; k < 3; k++) nn[i * 3 + k] = NY[i * 3 + k];
  const at = new THREE.BufferAttribute(nn, 3),
    bas = (t) => {
      const o = [];
      for (let i = 0; i < t.length; i += 3)
        if (Math.max(pos[t[i] * 3 + 1], pos[t[i + 1] * 3 + 1], pos[t[i + 2] * 3 + 1]) > col - 0.04)
          o.push(t[i], t[i + 1], t[i + 2]);
      return o;
    };
  const h = mk(new Uint16Array([...bas(v.bot ? M.moy : M.peau), ...oe])),
    l = mk(new Uint16Array([...bas(M.bas), ...oe.filter((_, i) => i % 1 === 0)]));
  h.setAttribute('normal', at);
  l.setAttribute('normal', at);
  /* battement de paupières et sourire */
  const mo = (noms) => {
      const o = new Float32Array(n * 3),
        N3 = n * 3;
      for (const [m, w] of noms) {
        const k = M.ex.indexOf(m),
          q = M.exS[k] * w * T.s;
        for (let i = 0; i < n; i++) {
          const a = M.exp[k * N3 + i * 3] * q,
            b = M.exp[k * N3 + i * 3 + 1] * q,
            c = M.exp[k * N3 + i * 3 + 2] * q;
          for (let d = 0; d < 3; d++) o[i * 3 + d] += R[d][0] * a + R[d][1] * b + R[d][2] * c;
        }
      }
      return new THREE.BufferAttribute(o, 3);
    },
    ms = [
      mo([
        ['eyeBlink_L', 1],
        ['eyeBlink_R', 1],
      ]),
      mo([
        ['mouthSmile_L', 0.75],
        ['mouthSmile_R', 0.75],
        ['cheekSquint_L', 0.5],
        ['cheekSquint_R', 0.5],
      ]),
    ];
  h.morphAttributes.position = ms;
  h.morphTargetsRelative = true;
  h.userData.low = l;
  const ci = mk(M.cils);
  ci.setAttribute('normal', at);
  ci.setAttribute('uv', new THREE.BufferAttribute(cl, 2));
  ci.morphAttributes.position = ms;
  ci.morphTargetsRelative = true;
  ci.userData.low = new THREE.BufferGeometry();
  /* cheveux, calculés à l'échelle du modèle */
  const Nm = normalesTete(M, P0, M.peau),
    cp = COUPE2[v.k],
    coque = (nc, ix) => {
      const q = couchesCheveux(M, P0, Nm, v.H.D, v.H.g, cp, nc, ix),
        m = q.h.length,
        p = new Float32Array(m * 3),
        w = new Float32Array(m * 3),
        a = new Uint8Array(m * 4),
        b = new Uint8Array(m * 4);
      for (let i = 0; i < m; i++) {
        for (let d = 0; d < 3; d++) {
          p[i * 3 + d] =
            T.s * (R[d][0] * q.pos[i * 3] + R[d][1] * q.pos[i * 3 + 1] + R[d][2] * q.pos[i * 3 + 2]) + T.t[d];
          w[i * 3 + d] = R[d][0] * q.nor[i * 3] + R[d][1] * q.nor[i * 3 + 1] + R[d][2] * q.nor[i * 3 + 2];
        }
        for (let k = 0; k < 4; k++) {
          a[i * 4 + k] = si[q.src[i] * 4 + k];
          b[i * 4 + k] = sw[q.src[i] * 4 + k];
        }
      }
      const g = new THREE.BufferGeometry();
      for (const [k, x, z, o] of [
        ['position', p, 3],
        ['normal', w, 3],
        ['uv', q.uv, 2],
        ['hh', q.h, 1],
        ['skinIndex', a, 4],
        ['skinWeight', b, 4, true],
      ])
        g.setAttribute(k, new THREE.BufferAttribute(x, z, !!o));
      g.setIndex(q.idx);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
      return g;
    },
    st = STYLES[v.k] || LONGS[v.k];
  let hc;
  if (st) {
    const Lp = surPoints(pos, C2),
      S = Lp[10 * 3 + 1] - Lp[152 * 3 + 1],
      cx = [0, Lp[152 * 3 + 1], (Lp[234 * 3 + 2] + Lp[454 * 3 + 2]) / 2 - 0.018],
      tt = new Float32Array(n * 4),
      G = v.H.g,
      De = v.H.D,
      de = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      for (let d = 0; d < 3; d++) tt[i * 4 + d] = (pos[i * 3 + d] - cx[d]) / S;
      de[i] =
        M.uv[i * 2 + 1] < 0.28
          ? 0
          : De[Math.min(G - 1, ((1 - M.uv[i * 2 + 1]) * G) | 0) * G + Math.min(G - 1, (M.uv[i * 2] * G) | 0)];
    }
    const o = { pos, nor: N, tc: tt, idx: M.moy, dens: (i) => de[i], c0: cx, yh: yH, yn: yN };
    if (LONGS[v.k]) {
      const a = s.attributes.position.array,
        b = geo(bk, 'kit').attributes.position.array,
        q = (o.corps = new Float32Array(a.length + b.length));
      q.set(a);
      q.set(b, a.length);
    }
    hc = geoMeches(o, v.k, S / 18.5, v.bot ? 0.6 : 1, si, sw);
    hc.userData.low = geoMeches(o, v.k, S / 18.5, 0.12, si, sw);
  } else if (v.k) {
    hc = coque(14, M.moy);
    hc.userData.low = coque(5, M.bas);
  } else {
    hc = new THREE.BufferGeometry();
    hc.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    hc.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4));
    hc.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(12), 4, true));
    hc.setDrawRange(0, 0);
    hc.userData.low = hc;
  }
  if (v.k)
    for (let i = 0; i < n; i++)
      if (M.uv[i * 2 + 1] > 0.28) {
        const G = v.H.g,
          q = v.H.D[Math.min(G - 1, ((1 - M.uv[i * 2 + 1]) * G) | 0) * G + Math.min(G - 1, (M.uv[i * 2] * G) | 0)];
        ao[i] *= 1 - (v.lg ? 0.74 : 0.62) * q;
      }
  /* corps sans sa tête : repérée par la texture ET par la place, sinon l'avant-bras gauche, qui déborde sur cette zone de texture, partait avec */
  const o = new THREE.BufferGeometry(),
    U = s.attributes.uv.array,
    bp = s.attributes.position.array,
    hc0 = (i) =>
      (horsCorps(U, i) && Math.abs(bp[i * 3]) < 0.16) || (bp[i * 3 + 1] > yN - 0.055 && Math.abs(bp[i * 3]) < 0.12),
    sans = (ix) => {
      const q = [];
      for (let t = 0; t < ix.length; t += 3)
        if (!(hc0(ix[t]) && hc0(ix[t + 1]) && hc0(ix[t + 2]))) q.push(ix[t], ix[t + 1], ix[t + 2]);
      return n0(q, U.length / 2);
    };
  for (const a in s.attributes) o.setAttribute(a, s.attributes[a]);
  o.setIndex(sans(s.index.array));
  o.boundingSphere = s.boundingSphere;
  o.userData.idx0 = sans(s.userData.idx0).array;
  leger(o);
  return (v.g[bk] = [o, hc, h, ci]);
}
const n0 = (q, n) => new THREE.BufferAttribute(n > 65535 ? new Uint32Array(q) : new Uint16Array(q), 1),
  horsCorps = (u, i) => tete(u, i) || (u[i * 2] > 0.858 && u[i * 2 + 1] > 0.862);
export function preparer(f) {
  if (f.m === 2) return tete2(f);
  const h = f.cheveux || 'a',
    k = f.cheveux || 'r',
    t = f.teinte || [60, 46, 36],
    col = new THREE.Color().setRGB(
      ...t.map((x) => Math.pow(Math.max(14, x) / 255, 2.2) * (f.tk && f.tk !== 'auto' ? 1 : 0.8)),
    );
  return {
    f,
    h,
    k,
    pts: sortir(f.F),
    g: {},
    peau: dress(
      new THREE.MeshStandardMaterial({ map: peauScan(f), roughness: 0.5, metalness: 0 }),
      'skin',
      false,
      racine(k, col),
    ),
    poil: [poil(k, col), poil(k, col, true)],
  };
}
export function jeter(v) {
  if (!v) return;
  if (v.tete) {
    v.map2.dispose();
    v.dt.dispose();
    v.ct.dispose();
    v.cils.dispose();
    v.tete.dispose();
    const q = farMat[v.tete.uuid];
    if (q) {
      q.dispose();
      delete farMat[v.tete.uuid];
    }
  }
  v.peau.map.dispose();
  v.peau.dispose();
  v.poil.forEach((m) => m.dispose());
  for (const k in v.g)
    for (const g of v.g[k]) {
      if (g.userData.low) g.userData.low.dispose();
      g.dispose();
    }
  for (const m of [v.peau, v.gants]) {
    if (!m) continue;
    if (m === v.gants) m.dispose();
    const q = farMat[m.uuid];
    if (q) {
      q.dispose();
      delete farMat[m.uuid];
    }
  }
}
function geoScan(v, bk) {
  if (v.g[bk]) return v.g[bk];
  if (v.tete) return geoTete(v, bk);
  const r = teteRef(bk),
    s = geo(bk, 'skin'),
    d = deformer(v.pts, r.pos, CARTE, r.zone, r.oeil),
    N = normales(d.pos, r.idx, r.pos),
    n = new Float32Array(s.attributes.normal.array);
  for (let i = 0; i < n.length / 3; i++)
    if (r.zone(i) && (N[i * 3] || N[i * 3 + 1] || N[i * 3 + 2])) n.set(N.subarray(i * 3, i * 3 + 3), i * 3);
  const o = new THREE.BufferGeometry();
  for (const a in s.attributes) o.setAttribute(a, s.attributes[a].clone());
  o.attributes.position.array.set(d.pos);
  o.attributes.normal.array.set(n);
  o.setIndex(s.index.clone());
  o.boundingSphere = s.boundingSphere;
  o.userData.idx0 = s.userData.idx0;
  reperer(o);
  leger(o);
  const h = coiffer(o, v.k, v.k === 'r' ? 4 : 15);
  h.userData.low = coiffer(o, v.k, v.k === 'r' ? 2 : 5);
  return (v.g[bk] = [o, h]);
}
/* ----- Maillot : dessiné sur le patron du t-shirt ----- */
let shoeImg = null;
export function kitTexture(k) {
  const S = 1024,
    Z = k.small ? 640 : 1024,
    cv = document.createElement('canvas');
  cv.width = cv.height = Z;
  const g = cv.getContext('2d');
  g.scale(Z / S, Z / S);
  g.fillStyle = k.shirt;
  g.fillRect(0, 0, S, S * 0.42);
  if (k.pat === 'cerceaux') {
    g.fillStyle = k.mot;
    for (let y = 0; y < 4; y++) g.fillRect(0, (0.05 + y * 0.094) * S, S * 0.715, 0.045 * S);
  }
  if (k.pat === 'moitie') {
    g.fillStyle = k.mot;
    g.fillRect(0.165 * S, 0, 0.397 * S, S * 0.42);
  }
  if (k.stripes) {
    g.fillStyle = k.stripes;
    for (let x = 0; x < 8; x++) g.fillRect((x * 0.094 + 0.018) * S, 0, 0.044 * S, S * 0.42);
  }
  if (k.sash) {
    g.save();
    g.strokeStyle = k.sash;
    g.lineWidth = 70;
    g.beginPath();
    g.moveTo(0.4 * S, 0.02 * S);
    g.lineTo(0.74 * S, 0.4 * S);
    g.stroke();
    g.restore();
  }
  g.fillStyle = k.sleeve || k.shirt;
  g.fillRect(0.715 * S, 0, 0.285 * S, S * 0.42);
  if (!k.small) {
    // motif sublimé ton sur ton, dégradé, empiècements sur les flancs
    g.save();
    g.beginPath();
    g.rect(0, 0, S, S * 0.385);
    g.clip();
    g.globalAlpha = 0.085;
    g.strokeStyle = '#000';
    g.lineWidth = 5;
    for (let x = -420; x < S + 420; x += 17) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 150, S * 0.2);
      g.lineTo(x, S * 0.4);
      g.stroke();
    }
    g.globalAlpha = 0.055;
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    for (let x = -412; x < S + 420; x += 17) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 150, S * 0.2);
      g.lineTo(x, S * 0.4);
      g.stroke();
    }
    const d = g.createLinearGradient(0, 0, 0, S * 0.4);
    d.addColorStop(0, 'rgba(255,255,255,.07)');
    d.addColorStop(0.45, 'rgba(0,0,0,0)');
    d.addColorStop(1, 'rgba(0,0,0,.20)');
    g.globalAlpha = 1;
    g.fillStyle = d;
    g.fillRect(0, 0, S * 0.715, S * 0.4);
    g.fillStyle = 'rgba(0,0,0,.24)';
    for (const [x, q] of [
      [0.012, 1],
      [0.342, -1],
      [0.418, 1],
      [0.702, -1],
    ]) {
      g.beginPath();
      g.moveTo(x * S, 0.185 * S);
      g.quadraticCurveTo((x + q * 0.04) * S, 0.27 * S, (x + q * 0.03) * S, 0.4 * S);
      g.lineTo(x * S, 0.4 * S);
      g.fill();
    }
    g.restore();
  }
  g.strokeStyle = k.trim;
  g.lineWidth = 9; // liserés : bas de maillot, col, manches
  g.fillStyle = k.trim;
  g.fillRect(0, 0.385 * S, 0.715 * S, 0.012 * S);
  g.beginPath();
  g.ellipse(0.562 * S, 0.028 * S, 0.055 * S, 0.036 * S, 0, 0, Math.PI);
  g.stroke();
  g.beginPath();
  g.ellipse(0.165 * S, 0.02 * S, 0.055 * S, 0.018 * S, 0, 0, Math.PI);
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = k.num;
  g.font = '800 30px "Arial Narrow",Arial,sans-serif';
  g.fillText((k.name || '').toUpperCase().slice(0, 12), 0.167 * S, 0.108 * S);
  g.font = '900 168px "Arial Narrow",Impact,Arial,sans-serif';
  if (k.edge) {
    g.strokeStyle = k.edge;
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.strokeText(String(k.number), 0.167 * S, 0.282 * S);
  }
  g.fillText(String(k.number), 0.167 * S, 0.282 * S);
  g.font = '800 38px "Barlow Condensed","Arial Narrow",Arial,sans-serif';
  try {
    g.letterSpacing = '2px';
  } catch (e) {}
  g.fillText(k.sponsor || '', 0.562 * S, 0.205 * S);
  try {
    g.letterSpacing = '0px';
  } catch (e) {}
  g.font = '800 27px "Barlow Condensed","Arial Narrow",Arial,sans-serif';
  g.fillText(String(k.number), 0.505 * S, 0.124 * S);
  {
    const x = 0.611 * S,
      y = 0.113 * S;
    const ec = (r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x - r, y - r * 1.05);
      g.quadraticCurveTo(x, y - r * 1.35, x + r, y - r * 1.05);
      g.lineTo(x + r, y + r * 0.2);
      g.quadraticCurveTo(x + r * 0.8, y + r * 1.0, x, y + r * 1.45);
      g.quadraticCurveTo(x - r * 0.8, y + r * 1.0, x - r, y + r * 0.2);
      g.fill();
    };
    ec(15, k.num);
    ec(12.6, k.shirt);
    g.save();
    g.globalAlpha = 0.9;
    g.fillStyle = k.trim;
    g.fillRect(x - 2.2, y - 13, 4.4, 28);
    g.fillRect(x - 12, y - 4, 24, 4);
    g.restore();
    g.fillStyle = k.num;
    g.beginPath();
    g.arc(x, y - 1.5, 4.6, 0, 7);
    g.fill();
  }
  g.fillStyle = k.shorts;
  g.fillRect(0, 0.42 * S, 0.8 * S, 0.58 * S);
  g.fillStyle = k.socks;
  g.fillRect(0.8 * S, 0.42 * S, 0.2 * S, 0.25 * S);
  g.fillStyle = k.trim;
  g.fillRect(0.8 * S, 0.455 * S, 0.2 * S, 0.012 * S);
  g.fillRect(0.8 * S, 0.477 * S, 0.2 * S, 0.008 * S);
  /* chaussure dépliée : u talon-pointe, v tour du pied (0 et 1 dessus, .5 semelle) */
  {
    const X = (u) => (0.7 + 0.28 * u) * S,
      Y = (v) => (1 - (0.02 + 0.28 * v)) * S;
    g.fillStyle = k.boots;
    g.fillRect(0.69 * S, 0.69 * S, 0.31 * S, 0.31 * S);
    const lum = new THREE.Color(k.boots).getHSL({}).l,
      enc = lum > 0.35 ? 'rgba(12,14,20,' : 'rgba(245,247,250,';
    g.fillStyle = enc + '.9)';
    g.fillRect(X(-0.03), Y(0.635), 0.32 * S, Y(0.365) - Y(0.635));
    g.fillStyle = k.boots;
    g.fillRect(X(-0.03), Y(0.6), 0.32 * S, Y(0.4) - Y(0.6));
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(X(-0.03), Y(0.6), 0.32 * S, Y(0.4) - Y(0.6)); // semelle
    for (const m of [0, 1]) {
      const V = (v) => Y(m ? 1 - v : v);
      g.fillStyle = enc + '.88)';
      g.beginPath();
      g.moveTo(X(0.02), V(0.3));
      g.lineTo(X(0.3), V(0.16));
      g.lineTo(X(0.42), V(0.17));
      g.lineTo(X(0.18), V(0.345));
      g.lineTo(X(0.02), V(0.345));
      g.fill(); // flèche latérale
      g.strokeStyle = enc + '.30)';
      g.lineWidth = 2;
      for (let u = 0.5; u < 0.96; u += 0.055) {
        g.beginPath();
        g.moveTo(X(u), V(0.05));
        g.lineTo(X(u + 0.03), V(0.3));
        g.stroke();
      } // nervures de frappe
      g.strokeStyle = enc + '.85)';
      g.lineWidth = 4;
      for (let u = 0.36; u < 0.6; u += 0.05) {
        g.beginPath();
        g.moveTo(X(u), V(0));
        g.lineTo(X(u + 0.012), V(0.075));
        g.stroke();
      } // lacets
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(X(0.04), Math.min(V(0), V(0.05)), X(0.33) - X(0.04), Math.abs(V(0.05) - V(0)));
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/* Matières : occlusion des creux, tissu (maille et reflet rasant), peau (lumière qui diffuse sous la surface, grain, transpiration). */
function dress(m, kind, far, rac) {
  const gt = kind === 'skin' && m.userData.gant,
    te = !!m.userData.tete;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float ao;varying float vAO;varying vec2 vDU;' +
          (kind === 'skin' ? 'attribute vec4 tc;varying vec4 vT;' : ''),
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAO=ao;vDU=uv;' +
          (kind === 'skin' ? 'vT=tc;' : '') +
          (gt
            ? `vGt=(abs(float(skinIndex.x)-${BI('LeftHand')}.)<.5||abs(float(skinIndex.x)-${BI('RightHand')}.)<.5)?skinWeight.x:0.;`
            : ''),
      );
    if (gt) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGt;');
    if (rac) sh.uniforms.rac = { value: rac.c };
    let f = sh.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying float vAO;varying vec2 vDU;' +
        (kind === 'skin' ? 'varying vec4 vT;uniform vec3 rac;' + GLS : ''),
    );
    if (kind === 'skin')
      f = f.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      bool oeil=${te ? 'vDU.x<.25&&vDU.y<.25' : 'vDU.x>.858&&vDU.y>.862'};if(vT.y>.1&&!oeil){float d=vT.y-bord(vT.xyz)-(${(rac ? rac.l : 0).toFixed(3)})+(no(vDU*260.)-.5)*.05;float k=smoothstep(-.03,.07,d)*vT.w*(.72+.28*ha(floor(vDU*620.)));diffuseColor.rgb=mix(diffuseColor.rgb,rac*.5,k*${(rac ? rac.k : 0.9).toFixed(2)});}`,
      );
    if (gt)
      f = f.replace('#include <common>', '#include <common>\nvarying float vGt;').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if(vGt>.42){float q=fract(vDU.y*70.);diffuseColor.rgb=mix(vec3(.90,.91,.93),vec3(.86,.16,.07),step(.62,fract((vDU.x+vDU.y)*26.)))*(.88+.12*step(.3,q));if(vGt<.62)diffuseColor.rgb=vec3(.05,.055,.07);}`,
      ); // gants du gardien
    if (kind === 'kit')
      f = f.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      {vec2 k=vDU*vec2(420.,470.);float fw=fwidth(k.x)+fwidth(k.y),z=clamp(1.-fw*.9,0.,1.);float d=smoothstep(.16,.34,length(fract(vec2(k.x+.5*mod(floor(k.y),2.),k.y))-.5));if(vDU.y>.31)diffuseColor.rgb*=mix(1.,.74+.26*d,z);}`,
      );
    if (kind === 'skin')
      f = f.replace(
        '#include <roughnessmap_fragment>',
        `float gr=fract(sin(dot(floor(vDU*900.),vec2(12.99,78.23)))*43758.5);float roughnessFactor=roughness+(gr-.5)*.16*clamp(1.-fwidth(vDU.x)*600.,0.,1.);if(oeil)roughnessFactor=.12;`,
      );
    if (kind === 'kit') {
      sh.uniforms.pl = { value: TX.kit_n };
      f = f.replace('#include <common>', '#include <common>\nuniform sampler2D pl;float kC=1.;').replace(
        '#include <normal_fragment_maps>',
        `
      {vec3 kp=texture2D(pl,vDU).xyz;kC=clamp(1.+(kp.z-.64)*${far ? '.8' : '.95'},.30,1.3);
      #ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 mapN=vec3((kp.xy*2.-1.)*normalScale,0.);mapN.z=sqrt(max(.06,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);
      #endif
      }`,
      );
    }
    f = f.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      float vA=${kind === 'skin' ? 'oeil?1.:vAO' : 'vAO'},aO=vA*vA;reflectedLight.indirectDiffuse*=aO;reflectedLight.indirectSpecular*=aO;reflectedLight.directDiffuse*=mix(.45,1.,vA);reflectedLight.directSpecular*=vA;
      float nV=saturate(dot(normal,geometryViewDir));${far ? 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.27,.30,.37)*aO;' : ''}` +
        {
          kit: `reflectedLight.directDiffuse*=kC;reflectedLight.indirectDiffuse*=kC*kC;reflectedLight.indirectDiffuse+=(diffuseColor.rgb*.75+.02)*pow(1.-nV,3.5)*.9*aO;`,
          skin: `float nL=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse*=.88;if(vT.y<-5.)reflectedLight.indirectDiffuse*=.80;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.42,.16,.08)*directionalLights[0].color*.085*smoothstep(-.4,.08,nL)*smoothstep(.55,.02,nL)*vAO;reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.36,.29,.25)*pow(1.-nV,3.)*aO;if(oeil)reflectedLight.indirectDiffuse+=diffuseColor.rgb*.30;`,
          hair: `reflectedLight.indirectDiffuse+=vec3(.035,.03,.026)*pow(1.-nV,2.);`,
        }[kind],
    );
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () =>
    'd' + kind + (gt ? 'g' : '') + (te ? 't' : '') + (far ? 1 : 0) + (rac ? rac.l + '_' + rac.k : '');
  m.userData.rac = rac;
  return m;
}
/* Version légère pour les joueurs éloignés : même texture, éclairage simple. */
const farMat = {},
  far = (m, kind) =>
    (farMat[m.uuid] =
      farMat[m.uuid] ||
      dress(
        Object.assign(
          new THREE.MeshLambertMaterial({ map: m.map, color: m.color, alphaTest: m.alphaTest, side: m.side }),
          { userData: { gant: m.userData.gant, tete: m.userData.tete } },
        ),
        kind,
        true,
        m.userData.rac,
      ));
const skinMat = {};
const racine = (k, col) => ({ c: new THREE.Color(col), l: COUPES[k].ligne, k: k === 'r' ? 0.5 : 0.92 });
export function skinMaterial(k, tint, gant) {
  if (k === 'f') k = 'c';
  const id = k + (tint || '') + (gant ? 'g' : '');
  return (skinMat[id] =
    skinMat[id] ||
    dress(
      Object.assign(
        new THREE.MeshStandardMaterial({
          map: TX['skin_' + k],
          roughness: 0.54,
          metalness: 0,
          color: tint || (k === 'a' || k === 'd' ? 0xeedccf : 0xffffff),
        }),
        { userData: { gant: !!gant } },
      ),
      'skin',
      false,
      racine(k, CHEV[k]),
    ));
}
const poils = {};
function hairMaterial(k, col) {
  const id = k + (col || ''),
    q = STYLES[k] && new THREE.Color(col || CHEV[k]).multiplyScalar(1.5);
  return (poils[id] = poils[id] ||
    (q ? [matiereMeches(THREE, q), matiereMeches(THREE, q, true)] : 0) || [
      poil(k, col || CHEV[k]),
      poil(k, col || CHEV[k], true),
    ]);
}
/* Géométrie des mèches, attachée au squelette. */
function geoMeches(o, k, ech, part, si, sw) {
  const lg = LONGS[k],
    q = lg ? longues(o, lg, ech, part) : meches(o, STYLES[k], ech, part),
    m = q.h.length,
    a = new Uint8Array(m * 4),
    b = new Uint8Array(m * 4),
    g = new THREE.BufferGeometry();
  for (let i = 0; i < m; i++) {
    if (lg) {
      /* sous la mâchoire, la chevelure repose sur le cou puis le dos */ const y = q.pos[i * 3 + 1],
        c = lisi(y, o.yh - (lg.long && lg.long < 25 ? 0.15 : 0.11), o.yh - 0.02, 0, 1),
        t = lisi(y, o.yn - 0.06, o.yn + 0.05, 0, 1),
        x = q.src[i] < 0 ? Math.max(c, 0.55) : c;
      a[i * 4] = BI('Head');
      a[i * 4 + 1] = BI('Neck');
      a[i * 4 + 2] = BI('Spine2');
      const w = Math.round(255 * x),
        n = Math.round((255 - w) * t);
      b[i * 4] = w;
      b[i * 4 + 1] = n;
      b[i * 4 + 2] = 255 - w - n;
      continue;
    }
    for (let k = 0; k < 4; k++) {
      a[i * 4 + k] = si[q.src[i] * 4 + k];
      b[i * 4 + k] = sw[q.src[i] * 4 + k];
    }
  }
  if (q.bal) g.setAttribute('hb', new THREE.BufferAttribute(q.bal, 1));
  for (const [k, x, z, o] of [
    ['position', q.pos, 3],
    ['normal', q.nor, 3],
    ['tg', q.tan, 3],
    ['uv', q.uv, 2],
    ['hh', q.h, 1],
    ['hv', q.v, 1],
    ['skinIndex', a, 4],
    ['skinWeight', b, 4, true],
  ])
    g.setAttribute(k, new THREE.BufferAttribute(x, z, !!o));
  g.setIndex(q.idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
  return g;
}
function mechesCorps(g, k, part) {
  const at = g.attributes,
    T = at.tc.array,
    s = COUPES[k],
    dens = (i) =>
      T[i * 4 + 1] <= 0.1
        ? 0
        : lisi(T[i * 4 + 1] - bord([T[i * 4], T[i * 4 + 1], T[i * 4 + 2]]) - s.ligne, -0.03, 0.05, 0, 1) * T[i * 4 + 3];
  const L = points(at.position.array, CARTE),
    S = L[10 * 3 + 1] - L[152 * 3 + 1];
  return geoMeches(
    { pos: at.position.array, nor: at.normal.array, tc: T, idx: g.index.array, dens },
    k,
    S / 18.5,
    part,
    at.skinIndex.array,
    at.skinWeight.array,
  );
}
function couches(bk, k) {
  const q = bk + k + 'poil';
  if (!D.geo[q] && STYLES[k]) {
    const g = geo(bk, 'skin'),
      h = mechesCorps(g, k, 0.62);
    h.userData.low = mechesCorps(g, k, 0.22);
    D.geo[q] = h;
  }
  if (!D.geo[q]) {
    const g = geo(bk, 'skin'),
      h = coiffer(g, k, k === 'r' ? 4 : 15);
    h.userData.low = coiffer(g, k, k === 'r' ? 2 : 5);
    D.geo[q] = h;
  }
  return D.geo[q];
}

/* ----- Figure animée ----- */
const Q = THREE.Quaternion,
  _q = new Q(),
  _q2 = new Q(),
  _e = new THREE.Euler(),
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1);
const V3 = () => new THREE.Vector3(),
  _p0 = V3(),
  _hp = V3(),
  _h = V3(),
  _k = V3(),
  _a0 = V3(),
  _t = V3(),
  _u = V3(),
  _v2 = V3(),
  _n = V3(),
  _w = V3(),
  _q1 = new Q(),
  _q2b = new Q(),
  _q3 = new Q(),
  _hq = new Q(),
  _uq = new Q(),
  _lq = new Q(),
  _fq = new Q(),
  _d1 = new Q(),
  _d2 = new Q(),
  _i = new Q(),
  _fr = new Q(),
  _pt = V3(),
  _ph = V3(),
  _z0 = V3();
let CL5 = null,
  CV = null;
const _v = new THREE.Vector3(),
  _a = new Q(),
  _b = new Q(),
  PRO = 1.15;
const _qa = new Q(),
  _qb = new Q(),
  _va = V3(),
  _vb = V3(),
  _vc = V3(),
  _vd = V3();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const CORPS = {
  tete: 1,
  tete2: 1,
  chute: 1,
  releve: 1,
  joie: 1,
  joie2: 1,
  roue: 1,
  salto: 1,
  poulet: 1,
  tacle: 1,
  tacle2: 1,
  retourne: 1,
  plongeante: 1,
  chute2: 1,
};
/* gestes qui finissent au sol : pieds libres jusqu'à ce que le joueur soit debout, tête non tenue vers le ballon */
const SOL = { tacle: 0.1, tacle2: 0.1, retourne: 0.12, plongeante: 0.12, chute2: 0.08 };
export class Figure {
  constructor(o) {
    const V = o.visage;
    this.char = o.char = V ? V.h : o.char;
    const bk = o.char + '_' + ((o.mv && o.mv.build) || 's'),
      c = (carrure(bk), D.h.chars[bk]),
      N = D.h.bones.length;
    this.bones = D.h.bones.map((n) => {
      const b = new THREE.Bone();
      b.name = n;
      return b;
    });
    const inv = [];
    D.h.parent.forEach((p, i) => {
      const j = c.joints[i];
      if (p < 0) this.bones[i].position.fromArray(j);
      else {
        this.bones[p].add(this.bones[i]);
        const q = c.joints[p];
        this.bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]);
      }
      inv.push(new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]));
    });
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.root.add(this.tilt);
    this.tilt.add(this.bones[0]);
    const sk = new THREE.Skeleton(this.bones, inv);
    this.kitMat = dress(
      new THREE.MeshStandardMaterial({
        map: kitTexture(o.kit),
        normalMap: TX.kit_n,
        normalScale: new THREE.Vector2(0.98, 0.98),
        roughness: 0.72,
        side: THREE.DoubleSide,
      }),
      'kit',
    );
    this.meshes = [
      [geo(bk, 'kit'), this.kitMat],
      [
        V ? geoScan(V, bk)[0] : geo(bk, 'skin'),
        V
          ? o.gant
            ? (V.gants =
                V.gants ||
                dress(
                  Object.assign(new THREE.MeshStandardMaterial({ map: V.peau.map, roughness: 0.5, metalness: 0 }), {
                    userData: { gant: true },
                  }),
                  'skin',
                  false,
                  V.peau.userData.rac,
                ))
            : V.peau
          : skinMaterial(o.char, o.tint, o.gant),
      ],
      [V ? geoScan(V, bk)[1] : couches(bk, o.char), (V ? V.poil : hairMaterial(o.char, o.hair))[0]],
      ...(V && V.tete
        ? [
            [geoScan(V, bk)[2], V.tete],
            [geoScan(V, bk)[3], V.cils],
          ]
        : []),
    ].map(([g, m]) => {
      const s = new THREE.SkinnedMesh(g, m);
      s.bind(sk, new THREE.Matrix4());
      s.castShadow = true;
      s.receiveShadow = true;
      s.frustumCulled = false;
      this.tilt.add(s);
      return s;
    });
    this.hi = this.meshes[0].geometry;
    this.poil = V ? V.poil : hairMaterial(o.char, o.hair);
    this.hair = this.meshes[2].geometry;
    this.peauG = this.meshes[1].geometry;
    this.meshes[2].castShadow = false;
    this.vt = this.meshes[3];
    if (this.vt) {
      this.vc = this.meshes[4];
      this.vc.castShadow = false;
      this.vtG = this.vt.geometry;
      this.cligne = 1 + Math.random() * 2;
      this.rire = 0;
    }
    if (V && V.lg) {
      this.ba = [0, 0, 0];
      this.bv = [0, 0, 0];
      const M = this.meshes[2],
        b = this.ba;
      M.onBeforeRender = (a, c, d, e, m) => {
        if (m.userData.bal) {
          m.userData.bal.value.set(b[0], b[1], b[2]);
          m.uniformsNeedUpdate = true;
        }
      };
    }
    this.scale = o.scale || 1;
    this.root.scale.setScalar(this.scale);
    this.hip0 = c.joints[0][1];
    this.hipK = this.hip0 / D.h.chars.a_s.joints[0][1];
    this.phase = Math.random();
    this.idleT = Math.random() * 3;
    this.act = null;
    this.yaw = 0;
    this.hipYaw = 0;
    this.lean = 0;
    this.roll = 0;
    this.sp = 0;
    this.bk = 0;
    this.px = 0;
    this.pz = 0;
    this.acc = new Float32Array(N * 4);
    this.N = N;
    this.W = new Float32Array(6);
    this.hx = 0;
    this.hz = 0;
    this.sh = 0;
    this.shD = 1;
    this.al = 0;
    this.yr = 0;
    {
      const m = o.mv || { cad: 1, arm: 1, lean: 0 };
      this.legK = (c.joints[0][1] / D.h.chars.a_s.joints[0][1]) * (o.scale || 1);
      this.indiv = {
        cad: m.cad * (0.975 + Math.random() * 0.05),
        arm: m.arm * (0.94 + Math.random() * 0.12),
        post: m.lean + (Math.random() - 0.5) * 0.04,
      };
    }
    this.ft = [1, -1].map((m) => ({
      m,
      up: m > 0 ? 'LeftUpLeg' : 'RightUpLeg',
      lo: m > 0 ? 'LeftLeg' : 'RightLeg',
      an: m > 0 ? 'LeftFoot' : 'RightFoot',
      to: m > 0 ? 'LeftToeBase' : 'RightToeBase',
      on: false,
      kd: 1,
      sw: 0,
      pt: 0,
      x: 0,
      z: 0,
      ox: 0,
      oz: 0,
      oy: 0,
      ...((a) => {
        const t = c.joints[BI(m > 0 ? 'LeftToeBase' : 'RightToeBase')];
        return { tv: new THREE.Vector3(t[0] - a[0], -a[1], t[2] - a[2]), hv: new THREE.Vector3(0, -a[1], -0.055) };
      })(c.joints[BI(m > 0 ? 'LeftFoot' : 'RightFoot')]),
    }));
    this.pau = c.joints.paume;
    this.hd = 0;
    this.bn = {};
    D.h.bones.forEach((n, i) => (this.bn[n] = this.bones[i]));
    const J = c.joints,
      dir = (a, b) =>
        new THREE.Vector3()
          .fromArray(J[BI(b)])
          .sub(new THREE.Vector3().fromArray(J[BI(a)]))
          .normalize();
    this.rd = {
      la: dir('LeftArm', 'LeftForeArm'),
      lf: dir('LeftForeArm', 'LeftHand'),
      ra: dir('RightArm', 'RightForeArm'),
      rf: dir('RightForeArm', 'RightHand'),
    };
    this.pro = [];
    for (const m of [1, -1]) {
      const S = m > 0 ? 'Left' : 'Right',
        v = m > 0 ? this.rd.lf : this.rd.rf;
      this.pro.push(
        [this.bn[S + 'ForeArm'], new Q().setFromAxisAngle(v, m * PRO * 0.5)],
        [this.bn[S + 'Hand'], new Q().setFromAxisAngle(v, m * PRO * 0.6)],
      );
    }
    if (!CL5) {
      CL5 = ['idle', 'walk', 'jog', 'run', 'fast', 'sprint'].map((n) => AN[n]);
      CV = CL5.map((c) => c.speed);
    }
  }
  rx(n, a) {
    this.bn[n].quaternion.multiply(_q.setFromAxisAngle(X, a));
  }
  set(n, x, y, z, k) {
    this.bn[n].quaternion.slerp(_q.setFromEuler(_e.set(x, y, z)), k);
  }
  detail(on) {
    if (this.near === on) return;
    this.near = on;
    this.meshes[0].geometry = on ? this.hi : this.hi.userData.low;
    this.meshes[2].geometry = on ? this.hair : this.hair.userData.low;
    this.meshes[1].geometry = on ? this.peauG : this.peauG.userData.low;
    if (this.vt) {
      this.vt.geometry = on ? this.vtG : this.vtG.userData.low;
      this.vc.visible = on;
    }
    if (!this.nm) {
      this.nm = this.meshes.map((m) => m.material);
      this.fm = this.nm.map((m, i) =>
        i === 2
          ? this.poil[1]
          : i === 4
            ? m
            : i
              ? far(m, 'skin')
              : (this.kitFar = dress(
                  new THREE.MeshLambertMaterial({ map: m.map, side: THREE.DoubleSide }),
                  'kit',
                  true,
                )),
      );
    }
    this.meshes.forEach((m, i) => (m.material = on ? this.nm[i] : this.fm[i]));
  }
  cut() {
    if (this.act) this.act.out = true;
  }
  /* bras : direction voulue dans le repère du buste (gauche, miroir pour la droite) */
  arms(ux, uy, uz, fx, fy, fz, k) {
    const R = this.rd,
      B = this.bn;
    for (let m = 1; m > -2; m -= 2) {
      const l = m > 0;
      _a.setFromUnitVectors(l ? R.la : R.ra, _v.set(ux * m, uy, uz).normalize());
      _b.setFromUnitVectors(l ? R.lf : R.rf, _v.set(fx * m, fy, fz).normalize());
      B[l ? 'LeftShoulder' : 'RightShoulder'].quaternion.slerp(_q.identity(), k);
      B[l ? 'LeftArm' : 'RightArm'].quaternion.slerp(_a, k);
      B[l ? 'LeftForeArm' : 'RightForeArm'].quaternion.slerp(_a.invert().multiply(_b), k);
    }
  }
  arm1(m, ux, uy, uz, fx, fy, fz, k) {
    const R = this.rd,
      B = this.bn,
      l = m > 0;
    _a.setFromUnitVectors(l ? R.la : R.ra, _v.set(ux * m, uy, uz).normalize());
    _b.setFromUnitVectors(l ? R.lf : R.rf, _v.set(fx * m, fy, fz).normalize());
    B[l ? 'LeftShoulder' : 'RightShoulder'].quaternion.slerp(_q.identity(), k);
    B[l ? 'LeftArm' : 'RightArm'].quaternion.slerp(_a, k);
    B[l ? 'LeftForeArm' : 'RightForeArm'].quaternion.slerp(_a.invert().multiply(_b), k);
  }
  /* oriente une paume : le bras garde sa direction, l'avant-bras et le poignet se partagent la rotation. Direction dans le repère du buste, x vers l'extérieur ; leve : poignet cassé, doigts vers le haut */
  paume(m, x, y, z, k, leve) {
    const L = m > 0,
      B = this.bn,
      R = this.rd,
      S = L ? 'Left' : 'Right',
      f0 = L ? R.lf : R.rf,
      F = B[S + 'ForeArm'].quaternion,
      M = B[S + 'Hand'].quaternion,
      p = this.pau;
    if (!p || k <= 0) return;
    M.slerp(_qa.identity(), k);
    _qa
      .copy(B[S + 'Shoulder'].quaternion)
      .multiply(B[S + 'Arm'].quaternion)
      .multiply(F);
    const f = _va.copy(f0).applyQuaternion(_qa).normalize(),
      n = _vb.set(p.x * (L ? -1 : 1), p.y, p.z).applyQuaternion(_qa),
      t = _vc.set(x * m, y, z);
    n.addScaledVector(f, -n.dot(f)).normalize();
    t.addScaledVector(f, -t.dot(f));
    if (t.lengthSq() < 0.01) return;
    t.normalize();
    let a = Math.acos(clamp(n.dot(t), -1, 1));
    if (_vd.crossVectors(n, t).dot(f) < 0) a = -a;
    a = clamp(a, -2.4, 2.4) * k;
    F.multiply(_qb.setFromAxisAngle(f0, a * 0.6));
    M.premultiply(_qb.setFromAxisAngle(f0, a * 0.4));
    if (leve) {
      _vb.set(-p.x * (L ? -1 : 1), -p.y, -p.z);
      M.multiply(_qb.setFromAxisAngle(_vd.crossVectors(f0, _vb).normalize(), leve * k));
    }
  }
  /* point entre les deux paumes, dans le monde */
  paumes(v, av = 0.09) {
    this.root.updateMatrixWorld(true);
    const B = this.bn;
    B.LeftHand.getWorldPosition(v);
    B.RightHand.getWorldPosition(_w);
    _u.copy(v);
    v.add(_w).multiplyScalar(0.5);
    B.LeftForeArm.getWorldPosition(_t);
    _u.sub(_t);
    B.RightForeArm.getWorldPosition(_t);
    _w.sub(_t);
    return v.addScaledVector(_u.add(_w).normalize(), av);
  }
  /* action ponctuelle : 'shot' | 'pass' calée sur l'instant de contact */
  play(name, at, mirror) {
    const c = AN[name];
    if (!c) return;
    this.act = { c, nom: name, t: c.contact + 0.035 - (at ?? 0.05), mirror: !!mirror, w: 0 };
  }
  /* geste joué depuis son début */
  joue(name, mirror) {
    const c = AN[name];
    if (c) this.act = { c, nom: name, t: 0, mirror: !!mirror, w: 0 };
  }
  sample(c, t, w, mirror, A, mask) {
    if (w <= 0) return 0;
    const N = this.N;
    let f = c.loop ? ((((t / c.dur) % 1) + 1) % 1) * c.n : clamp(t / c.dur, 0, 1) * (c.n - 1);
    let i = Math.floor(f),
      u = f - i,
      j = i + 1;
    if (c.loop) j %= c.n;
    else j = Math.min(j, c.n - 1);
    const q = c.q;
    for (let b = 0; b < N; b++) {
      const ww = mask ? w * mask[b] : w;
      if (ww <= 0) continue;
      const s = mirror ? D.mir[b] : b,
        o = (i * N + s) * 4,
        p = (j * N + s) * 4,
        d = b * 4;
      let x = q[o] + (q[p] - q[o]) * u,
        y = q[o + 1] + (q[p + 1] - q[o + 1]) * u,
        z = q[o + 2] + (q[p + 2] - q[o + 2]) * u,
        v = q[o + 3] + (q[p + 3] - q[o + 3]) * u;
      if (mirror) {
        y = -y;
        z = -z;
      }
      let k = ww / 32767;
      if (A[d] * x + A[d + 1] * y + A[d + 2] * z + A[d + 3] * v < 0) k = -k;
      A[d] += x * k;
      A[d + 1] += y * k;
      A[d + 2] += z * k;
      A[d + 3] += v * k;
    }
    const px = c.p[i * 3] + (c.p[j * 3] - c.p[i * 3]) * u,
      pz = c.p[i * 3 + 2] + (c.p[j * 3 + 2] - c.p[i * 3 + 2]) * u;
    this.hx += ((mirror ? -px : px) / 1000) * w;
    this.hz += (pz / 1000) * w;
    return ((c.p[i * 3 + 1] + (c.p[j * 3 + 1] - c.p[i * 3 + 1]) * u) / 1000) * w;
  }
  update(s, dt) {
    /* s : x,z,vx,vz,fx,fz + pose ('dive','slide','hold','throw','joy'), k (0-1), side, headX/headZ */
    if (!D.mir)
      D.mir = D.h.bones.map((n) =>
        BI(n.startsWith('Left') ? 'Right' + n.slice(4) : n.startsWith('Right') ? 'Left' + n.slice(5) : n),
      );
    if (this.vt && this.near !== false) {
      this.cligne -= dt;
      if (this.cligne < -0.16) this.cligne = 1.6 + Math.random() * 3.4;
      const q = this.cligne < 0 ? Math.sin(Math.PI * clamp(-this.cligne / 0.16, 0, 1)) : 0;
      this.rire = damp(this.rire, s.pose === 'joy' || this.gai ? 1 : 0, 4, dt);
      for (const m of [this.vt, this.vc])
        if (m.morphTargetInfluences) {
          m.morphTargetInfluences[0] = q;
          m.morphTargetInfluences[1] = this.rire;
        }
    }
    this.root.position.set(s.x, 0, s.z);
    const spd = Math.hypot(s.vx, s.vz);
    this.sp = damp(this.sp, spd, 12, dt);
    const face = Math.atan2(s.fx, s.fz);
    let dy = ((((face - this.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    {
      const st = dy * (1 - Math.exp(-(spd > 3 ? 11 : 7) * dt)),
        mx = (spd > 3 ? 9 : 5.5) * dt,
        q = clamp(st, -mx, mx);
      this.yaw += q;
      this.yr = damp(this.yr, Math.abs(q) / Math.max(dt, 1e-3), 10, dt);
    }
    this.root.rotation.y = this.yaw;
    const fwd = spd > 0.3 ? (s.vx * s.fx + s.vz * s.fz) / spd : 1;
    let rel = 0,
      back = 0;
    if (spd > 0.4) {
      rel = Math.atan2(s.vx * s.fz - s.vz * s.fx, s.vx * s.fx + s.vz * s.fz);
      if (Math.abs(rel) > 1.75) {
        back = 1;
        rel = rel > 0 ? rel - Math.PI : rel + Math.PI;
      }
    }
    this.bk = damp(this.bk, back, 10, dt);
    this.hipYaw = damp(this.hipYaw, clamp(rel, -1.1, 1.1), 9, dt);
    /* part de pas chassés : déplacement franchement latéral, à allure modérée */
    let sw = 0;
    if (spd > 0.35) {
      const c = (s.vx * s.fx + s.vz * s.fz) / spd,
        l = (s.vx * s.fz - s.vz * s.fx) / spd;
      sw = clamp((Math.abs(l) - 0.55) / 0.25, 0, 1) * clamp((4.6 - spd) / 1.2, 0, 1);
      if (sw > 0.05 && Math.abs(l) > 0.3) this.shT = l > 0 ? 1 : -1;
    }
    this.sh = damp(this.sh, sw * ((this.shT || 1) === this.shD ? 1 : 0), 11, dt);
    if (this.sh < 0.12) this.shD = this.shT || 1;
    this.al = damp(this.al, (s.alert || 0) * (1 - clamp(spd / 2.2, 0, 1) * 0.6), 6, dt);
    /* déplacements capturés : la base choisit l'image qui suit le mieux la trajectoire voulue */
    if (PAS) {
      const c = Math.cos(this.yaw),
        z = Math.sin(this.yaw),
        k = 1 / (this.scale * this.hipK),
        ix = s.ix ?? s.vx,
        iz = s.iz ?? s.vz,
        wv = Math.hypot(ix, iz),
        dm = (this.dm = this.dm || {});
      dm.vx = (s.vx * c - s.vz * z) * k;
      dm.vz = (s.vx * z + s.vz * c) * k;
      dm.wx = (ix * c - iz * z) * k;
      dm.wz = (ix * z + iz * c) * k;
      const cap = wv > 3.4 && !s.fixe ? Math.atan2(ix, iz) : face;
      let e = cap - this.yaw;
      e -= 2 * Math.PI * Math.round(e / (2 * Math.PI));
      dm.dy = e;
      const va = (spd > 0.4 || wv > 0.9 || this.yr > 1.5) && s.pose !== 'menu' ? 1 : 0;
      this.wm = damp(this.wm || 0, va, va ? 14 : 7, dt);
      if (this.wm > 0.01) {
        this.mm = this.mm || new Marche(PAS);
        this.mm.pas(dm, Math.min(dt, 0.06));
      } else if (this.mm) this.mm.i = -1;
    }
    const wm = this.wm || 0,
      turn = Math.max(0, this.yr - 1.2) * 0.34,
      v = Math.max(this.sp, Math.min(turn, 1.1)) / this.scale,
      A = this.acc;
    A.fill(0);
    this.hx = this.hz = 0;
    let hip = 0;
    const sh = this.sh * (1 - wm);
    /* mélange idle / marche / trot / course / sprint synchronisé en phase */
    const L = CL5,
      V = CV;
    let i = 0;
    while (i < 4 && v > V[i + 1]) i++;
    const u = clamp((v - V[i]) / (V[i + 1] - V[i]), 0, 1);
    const W = this.W;
    W.fill(0);
    W[i] = 1 - u;
    W[i + 1] = u;
    if (v < 0.15) {
      W.fill(0);
      W[0] = 1;
    }
    let num = 0,
      den = 0;
    for (let k = 1; k < 6; k++)
      if (W[k] > 0) {
        num += W[k] * L[k].speed * L[k].dur;
        den += W[k];
      }
    const qk =
      clamp((Math.hypot(s.vx - this.px, s.vz - this.pz) / Math.max(dt, 1e-3) - 3) / 7, 0, 1) * clamp(v / 2, 0, 1);
    this.qk = damp(this.qk || 0, qk, 10, dt);
    const stride = (den ? num / den : 1) * (1 - 0.3 * this.qk);
    const bk = this.bk;
    const bf = clamp((v - 1.5) / 0.8, 0, 1);
    this.phase +=
      (dt * v) /
      (this.legK *
        (1 + (this.indiv.cad - 1) * clamp((v - 3) / 3, 0, 1)) *
        Math.max(0.9, (1 - bk) * stride + bk * ((1 - bf) * AN.back.speed * AN.back.dur + bf * L[2].speed * L[2].dur)));
    this.sph =
      (this.sph || 0) +
      (dt * Math.max(0.8, this.sp)) / (AN.shuf.speed * AN.shuf.dur * clamp(0.55 + this.sp * 0.18, 0.6, 1.15));
    this.idleT += dt;
    const mv = 1 - sh,
      al = this.al;
    hip +=
      this.sample(L[0], this.idleT, W[0] * (1 - al) * mv, false, A) +
      this.sample(AN.ready, this.idleT * 0.8, W[0] * al * mv, this.phase % 2 > 1, A);
    if (sh > 0.01) hip += this.sample(AN.shuf, this.sph * AN.shuf.dur, sh, this.shD > 0, A);
    for (let k = 1; k < 6; k++) hip += this.sample(L[k], this.phase * L[k].dur, W[k] * (1 - bk) * mv, false, A);
    if (bk > 0.01) {
      hip += this.sample(AN.back, this.phase * AN.back.dur, (1 - W[0]) * bk * mv * (1 - bf), false, A);
      if (bf > 0.01) hip += this.sample(L[2], -this.phase * L[2].dur, (1 - W[0]) * bk * mv * bf, false, A);
    }
    if (wm > 0.01) {
      const M = this.mm,
        Q = M.A,
        o = 1 - wm;
      for (let b = 0; b < this.N; b++) {
        const d = b * 4,
          l =
            (o / (Math.hypot(A[d], A[d + 1], A[d + 2], A[d + 3]) || 1)) *
            (A[d] * Q[d] + A[d + 1] * Q[d + 1] + A[d + 2] * Q[d + 2] + A[d + 3] * Q[d + 3] < 0 ? -1 : 1);
        for (let e = 0; e < 4; e++) A[d + e] = A[d + e] * l + Q[d + e] * wm;
      }
      hip = hip * o + M.ab[1] * wm;
      this.hx = this.hx * o + M.ab[0] * wm;
      this.hz = this.hz * o + M.ab[2] * wm;
      this.dbg = PAS.clips[PAS.cd[M.i]].f;
      this.bas = damp(this.bas || 0, !s.gk && /^102_2/.test(PAS.clips[PAS.cd[M.i]].f) ? wm : 0, 8, dt);
      this.cst = damp(this.cst ?? 1, /^\*[^w]/.test(PAS.clips[PAS.cd[M.i]].f) ? 0.05 : 1, 10, dt);
    }
    /* frappe */
    let a = this.act;
    if (a) {
      if (!a.out) a.t += dt;
      const e = a.c.dur - a.t;
      a.w = a.out ? a.w - dt / (a.fo || 0.16) : clamp(Math.min(a.w + dt / 0.07, e / 0.28), 0, 1);
      if (e <= 0 || a.w <= 0) {
        this.act = null;
        a = null;
      } else {
        const w = a.w,
          r = 1 - w;
        for (let b = 0; b < A.length; b++) A[b] *= r;
        hip = hip * r + this.sample(a.c, a.t, w, a.mirror, A);
      }
    }
    for (let b = 0; b < this.N; b++) {
      const d = b * 4;
      this.bones[b].quaternion.set(A[d], A[d + 1], A[d + 2], A[d + 3]).normalize();
    }
    const B = this.bn;
    {
      const r = (1 - 0.95 * clamp((v - 1.6) / 1.4, 0, 1) * (1 - sh)) * (1 - wm) + (this.cst ?? 1) * wm;
      for (let n = 0; n < 4; n++) this.pro[n][0].quaternion.multiply(_q.identity().slerp(this.pro[n][1], r));
    } // pronation : paumes vers les cuisses
    const H = this.bones[0];
    H.position.set(this.hx * this.hipK, hip * this.hipK, this.hz * this.hipK);
    /* bassin orienté vers la course, buste vers le ballon */
    if (Math.abs(this.hipYaw) * (1 - sh) * (1 - wm) > 0.02 && !a) {
      const hy = this.hipYaw * (1 - sh) * (1 - wm);
      H.quaternion.premultiply(_q.setFromAxisAngle(Y, hy));
      B.Spine.quaternion.premultiply(_q.setFromAxisAngle(Y, -hy * 0.45));
      B.Spine2.quaternion.premultiply(_q.setFromAxisAngle(Y, -hy * 0.4));
    }
    /* inclinaison dans les virages et à l'accélération */
    const ax = (s.vx - this.px) / Math.max(dt, 1e-3),
      az = (s.vz - this.pz) / Math.max(dt, 1e-3);
    this.px = s.vx;
    this.pz = s.vz;
    const lat = ax * s.fz - az * s.fx,
      lon = ax * s.fx + az * s.fz;
    this.roll = damp(this.roll, clamp(-lat * (0.036 - 0.014 * wm), -0.36, 0.36), 6, dt);
    this.lean = damp(this.lean, clamp(lon * (lon > 0 ? 0.037 : 0.026) * (1 - 0.7 * wm), -0.2, 0.34), 6, dt);
    /* style propre à chaque joueur : tenue du buste, amplitude des bras */
    this.rx('Spine1', this.indiv.post + this.al * 0.05);
    {
      const q = (this.indiv.arm - 1) * 1.1 * Math.min(1, v / 4);
      if (!a) {
        this.rx('LeftArm', q * Math.sin(this.phase * 6.283));
        this.rx('RightArm', -q * Math.sin(this.phase * 6.283));
      }
    }
    /* chaque joueur vit un peu : buste, tête et bras dérivent lentement, jamais deux fois pareil */
    {
      const n =
          this.nz || (this.nz = [Math.random() * 9, Math.random() * 9, Math.random() * 9, 0.6 + Math.random() * 0.8]),
        t = this.idleT,
        m = Math.min(1, v / 3),
        q = Math.sin(t * 0.83 + n[0]) + 0.6 * Math.sin(t * 1.37 + n[1]);
      if (!a && !s.pose) {
        B.Spine2.quaternion.multiply(_q.setFromAxisAngle(Y, 0.024 * q * n[3]));
        this.rx('Head', 0.022 * Math.sin(t * 0.61 + n[2]) * n[3]);
        const r = 0.07 * m * n[3] * Math.sin(t * 0.47 + n[1]);
        this.rx('LeftArm', r);
        this.rx('RightArm', -r * 0.6);
        this.rx('Spine', 0.012 * m * Math.sin(t * 0.39 + n[2]));
        if (v < 0.3) H.position.x += 0.011 * Math.sin(t * 0.42 + n[0]) * n[3];
        const id = W[0] * (1 - this.al);
        if (id > 0.02) {
          this.rx('Spine2', -0.06 * id);
          this.rx('Neck', -0.17 * id);
          this.rx('Head', -0.13 * id);
        }
      }
    } // à l'arrêt : buste et tête redressés
    /* gardien prêt : fléchi, bras écartés, léger sautillement ; figé quand le tireur arme */
    {
      const q = (this.stK = damp(this.stK || 0, s.set || 0, 7, dt));
      if (q > 0.02 && !s.pose && !a) {
        H.position.y -= 0.075 * q - 0.011 * Math.sin(this.idleT * 13) * Math.min(1, q * 2) * (s.set < 0.9 ? 1 : 0);
        this.rx('Spine', 0.15 * q);
        this.rx('Spine1', 0.1 * q);
        this.rx('Neck', -0.16 * q);
      }
    }
    {
      const fr = clamp(-lon / 8, 0, 1) * clamp(v / 3, 0, 1) * (1 - 0.65 * wm);
      this.fr = damp(this.fr || 0, fr, 9, dt);
    }
    H.position.y -= 0.085 * this.fr;
    if (this.fr > 0.03 && !a) {
      this.rx('Spine', 0.22 * this.fr);
      this.rx('LeftUpLeg', -0.16 * this.fr);
      this.rx('RightUpLeg', -0.16 * this.fr);
    } // freinage : bassin bas et en arrière, pieds devant
    /* à l'arrêt, chacun sa posture : appui sur une jambe, mains sur les hanches, mains sur les cuisses ; un bras levé pour demander le ballon */
    if (!a && !s.pose && this.nz) {
      const n = this.nz,
        cl_ = v < 0.35 && !(s.set > 0.05);
      const R = this.rep || (this.rep = { k: 0, t: 1 + n[0] * 0.4, w: 0, q: 0, m: n[1] > 4.5 ? 1 : -1 });
      if (s.decu && R.d !== 1) {
        R.d = 1;
        R.q = [4, 4, 1, 2, 0][(Math.random() * 5) | 0];
        R.t = 6;
      } else if (!s.decu) R.d = 0;
      R.t -= dt;
      if (R.t <= 0) {
        const r = Math.random();
        R.q = r < 0.38 ? 0 : r < 0.74 ? 1 : r < 0.9 ? 2 : 3;
        R.t = 2.6 + Math.random() * 4.5;
      }
      const veut = cl_ && s.repos && this.st < 0.05 ? R.q : 0;
      if (veut !== R.k && R.w < 0.03) R.k = veut;
      R.w = damp(R.w, R.k && veut === R.k ? 1 : 0, cl_ ? 3.6 : 9, dt);
      if (cl_) {
        const h = Math.sin(this.idleT * 0.21 + n[2]) * (1 - this.al);
        H.position.x += 0.032 * h;
        H.quaternion.premultiply(_q.setFromAxisAngle(Z, 0.05 * h));
        this.bn.Spine.quaternion.multiply(_q.setFromAxisAngle(Z, -0.045 * h));
      }
      const e = R.w * R.w * (3 - 2 * R.w);
      if (e > 0.01) {
        if (R.k === 1) {
          this.arms(0.6, -0.74, -0.3, -0.7, -0.6, 0.38, 0.94 * e);
          this.rx('Spine2', -0.05 * e);
        } else if (R.k === 2) {
          H.position.y -= 0.12 * e;
          H.position.z -= 0.08 * e;
          this.rx('Spine', 0.52 * e);
          this.rx('Spine1', 0.4 * e);
          this.rx('Neck', -0.38 * e);
          this.rx('Head', -0.22 * e);
          this.arms(0.1, -0.84, 0.52, -0.3, -0.9, 0.34, 0.97 * e);
        } else if (R.k === 4) {
          this.arms(0.8, 0.3, 0.05, -0.78, 0.6, -0.12, 0.95 * e);
          this.rx('Neck', 0.16 * e);
          this.rx('Head', 0.14 * e);
        } // mains sur la tête
        else if (R.k === 3) {
          this.arm1(R.m, 0.5, -0.62, 0.6, -0.62, 0.12, 0.78, 0.9 * e);
          this.arm1(-R.m, 0.55, -0.78, -0.28, -0.7, -0.6, 0.36, 0.9 * e);
        }
      }
      const ap = (this.ap = damp(this.ap || 0, s.appel ? 1 : 0, 7, dt));
      if (ap > 0.02) this.arm1(R.m, 0.32, 0.86 + 0.06 * Math.sin(this.idleT * 9), 0.38, 0.1, 0.95, 0.28, 0.95 * ap);
    }
    let ry = 0,
      tx = this.lean,
      tz = this.roll,
      ty = 0,
      corps = a && CORPS[a.nom] ? a.w : 0,
      ox = a && !corps ? (a.mirror ? -1 : 1) * 0.22 * a.w : 0;
    if (corps) {
      tx *= 1 - corps;
      tz *= 1 - corps;
    }
    if (a && (a.nom === 'tete' || a.nom === 'tete2')) {
      const u = (a.t - a.c.contact) / 0.16,
        h = Math.exp(-u * u * 1.2),
        r = Math.exp(-(u + 1.9) * (u + 1.9) * 0.7);
      this.rx('Spine1', (0.34 * h - 0.26 * r) * a.w);
      this.rx('Neck', (0.3 * h - 0.2 * r) * a.w);
      this.rx('Head', (0.22 * h - 0.12 * r) * a.w);
    } // coup de tête : le buste s'arme puis fouette
    {
      const q = (this.ct = damp(this.ct || 0, s.ctl ? 1 : 0, s.ctl ? 26 : 8, dt));
      if (q > 0.02 && !s.pose && !corps) {
        H.position.y -= 0.05 * q;
        this.rx('Spine', 0.1 * q);
        this.rx('Head', 0.14 * q);
        this.arms(0.72, -0.62, 0.05, 0.42, -0.55, 0.55, 0.55 * q);
      }
    } // contrôle : on amortit, bras écartés
    const k = s.k || 0,
      sd = s.side || 1;
    if (s.pose === 'dive') {
      if (s.rise) {
        // se relever : appui sur le bras et le genou, puis debout
        const u = 1 - k,
          e = u < 0.35 ? 1 - 0.35 * (u / 0.35) : 0.65 * Math.pow(1 - (u - 0.35) / 0.65, 1.6),
          c = Math.sin(Math.PI * Math.min(1, u * 1.05));
        tz = -sd * 1.42 * e;
        ox = -sd * 1.15 * e;
        ty = 0.12 * e;
        H.position.y -= 0.42 * c * (1 - e * 0.6);
        this.set('LeftUpLeg', -1.25, 0, 0.15, c * 0.8);
        this.set('RightUpLeg', -0.7, 0, -0.15, c * 0.8);
        this.set('LeftLeg', 1.9, 0, 0, c * 0.8);
        this.set('RightLeg', 1.75, 0, 0, c * 0.8);
        this.set('Spine', 0.4, 0, 0, c * 0.7);
        this.arms(0.45, -0.8, 0.45, 0.15, -0.9, 0.35, Math.max(c, e) * 0.85);
      } else {
        const pu = clamp(k / 0.28, 0, 1),
          fl = clamp((k - 0.18) / 0.82, 0, 1),
          e = fl * fl * (3 - 2 * fl),
          c = Math.sin(Math.PI * clamp(k / 0.45, 0, 1)); // appel, vol, réception
        tz = -sd * (1.45 * e + 0.28 * pu * (1 - e));
        ox = -sd * 1.15 * e;
        ty = 0.13 * e + Math.sin(Math.PI * fl) * (0.22 + 0.62 * (s.high || 0));
        H.position.y -= 0.2 * c;
        tx += 0.12 * c;
        const near = sd > 0 ? 'Left' : 'Right',
          far = sd > 0 ? 'Right' : 'Left';
        this.set(near + 'UpLeg', -0.95 * c - 0.35 * e, 0, sd * 0.1, Math.max(c, e) * 0.85);
        this.set(near + 'Leg', 1.2 * c + 0.75 * e, 0, 0, Math.max(c, e) * 0.85);
        this.set(far + 'UpLeg', -0.35 * c + 0.12 * e, 0, -sd * 0.18 * e, Math.max(c, e) * 0.85);
        this.set(far + 'Leg', 0.7 * c + 0.12 * e, 0, 0, Math.max(c, e) * 0.85);
        this.set('Spine1', 0, 0, -sd * 0.18 * e, e);
        this.arms(
          0.16 + 0.2 * (1 - e),
          0.35 + 0.65 * e,
          0.45 - 0.2 * e,
          -0.05,
          0.6 + 0.4 * e,
          0.55 - 0.35 * e,
          Math.min(1, pu * 1.1),
        );
      }
    } else if (s.pose === 'plonge') {
      tx = tz = ty = ox = 0;
      this.plongeon(s.pg, dt);
    } // arrêt : bassin et gants viennent du calcul du match, le corps d'un geste capté
    else if (s.pose === 'hold') {
      this.arms(0.16, -0.93, 0.22, -0.3, 0.3, 0.9, k);
    } else if (s.pose === 'throw') {
      const g = s.lache ? 1 - k : 0;
      this.arms(
        0.14,
        0.95 - 0.75 * g,
        0.1 + 0.95 * g,
        -0.34 + 0.2 * g,
        0.86 - 0.7 * g,
        -0.42 + 1.3 * g,
        Math.min(1, k * 1.6),
      );
      this.rx('Spine1', -0.16 * k + 0.3 * g * k);
      this.rx('Spine2', -0.12 * k);
    } else if (s.pose === 'avion') {
      const q = Math.sin(this.idleT * 2.6) * 0.3;
      this.arms(0.98, 0.14, -0.06, 0.98, 0.1, 0.02, k);
      tz += q * k;
      this.rx('Head', -0.12 * k);
    } else if (s.pose === 'genoux') {
      // glissade sur les genoux, buste en arrière, bras ouverts
      const e = k;
      H.position.y = H.position.y * (1 - e) + 0.47 * this.hipK * e;
      for (const S of ['Left', 'Right']) {
        const m = S === 'Left' ? 1 : -1;
        this.set(S + 'UpLeg', 0.1, 0, m * 0.2, e);
        this.set(S + 'Leg', 1.62, 0, 0, e);
        this.set(S + 'Foot', 0.75, 0, 0, e);
      }
      this.set('Spine', -0.1, 0, 0, e);
      this.set('Spine1', -0.16, 0, 0, e);
      this.set('Spine2', -0.12, 0, 0, e);
      this.set('Neck', -0.1, 0, 0, e);
      this.set('Head', -0.16, 0, 0, e);
      this.arms(0.8, 0.42 + 0.1 * Math.sin(this.idleT * 7), -0.1, 0.55, 0.8, 0.15, e);
      tx -= 0.1 * e;
    } else if (s.pose === 'joy') {
      this.arms(0.8, 0.6 + 0.12 * Math.sin(this.idleT * 9), 0.1, 0.35, 0.9, 0.15, k);
    } else if (s.pose === 'ready') {
      const bo = Math.sin(this.idleT * 7.5) * 0.012 * k;
      this.arms(0.55, -0.78, 0.3 + bo * 4, 0.12, -0.12 + bo * 6, 0.95, k * 0.7);
      H.position.y += bo;
    }
    if (s.pose !== 'plonge' && this.kp > 0) {
      this.kp = Math.max(0, this.kp - dt / 0.16);
      const e = this.kp * this.kp * (3 - 2 * this.kp),
        K = this.kq;
      for (let b = 0; b < this.N; b++) this.bones[b].quaternion.slerp(_q.fromArray(K, b * 4), e);
      H.position.y += (this.ky - H.position.y) * e;
    } // fin d'arrêt : retour en douceur
    /* gestes et duels, par-dessus la course */
    this.gk = damp(this.gk || 0, s.sk ? 1 : 0, s.sk ? 26 : 9, dt);
    if (s.sk) {
      if (this.gu === undefined || s.sk.u < this.gu - 0.2)
        this.gv = [0.8 + Math.random() * 0.42, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.35];
      this.gu = s.sk.u;
      this.gs = s.sk;
    } else this.gu = undefined;
    if (this.gk > 0.02 && this.gs && s.pose !== 'dive' && s.pose !== 'plonge') {
      const g = this.gs,
        gv = this.gv || [1, 0, 0],
        e = this.gk * gv[0],
        sd = g.side,
        u = g.u;
      this.rx('Spine1', gv[2] * 0.3 * this.gk);
      if (g.kind === 'passement') {
        const w = Math.sin(Math.PI * u);
        tz -= sd * 0.2 * w * e;
        H.position.y -= 0.05 * e;
        this.arms(0.72, -0.6, 0.2, 0.45, -0.55, 0.7, 0.45 * e);
      } else if (g.kind === 'crochet') {
        tz -= sd * 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.3)) * e;
        H.position.y -= 0.08 * e;
        this.arms(0.8, -0.45, 0.05, 0.5, -0.4, 0.5, 0.5 * e);
      } else if (g.kind === 'retour') {
        tx -= 0.16 * Math.sin(Math.PI * u) * e;
        H.position.y -= 0.09 * e;
        this.arms(0.75, -0.5, 0.2, 0.45, -0.4, 0.6, 0.5 * e);
      } else if (g.kind === 'pont') tx += 0.14 * (1 - u) * e;
      else if (g.kind === 'roulette') {
        ry = sd * 6.2832 * clamp((u - 0.06) / 0.82, 0, 1);
        if (ry > 6.28 || ry < -6.28) ry = 0;
        H.position.y -= 0.07 * e * Math.sin(Math.PI * u);
        tx -= 0.06 * e;
        this.arms(0.9, -0.25, 0.05, 0.6, -0.2, 0.45, 0.7 * e);
      } // tour complet autour du ballon
      else if (g.kind === 'elastico') {
        const q = u < 0.42 ? -Math.sin((Math.PI * u) / 0.42) : Math.sin((Math.PI * (u - 0.42)) / 0.58) * 1.25;
        tz -= sd * 0.27 * q * e;
        H.position.y -= 0.09 * e;
        this.arms(0.85, -0.5, 0.1, 0.55, -0.35, 0.5, 0.6 * e);
      } else if (g.kind === 'double') {
        const q = u < 0.5 ? -Math.sin(Math.PI * u * 2) * 0.8 : Math.sin(Math.PI * (u - 0.5) * 2) * 1.1;
        tz -= sd * 0.24 * q * e;
        H.position.y -= 0.07 * e;
        this.arms(0.75, -0.55, 0.2, 0.5, -0.45, 0.6, 0.5 * e);
      } else if (g.kind === 'talonnade') {
        tx += 0.16 * Math.sin(Math.PI * u) * e;
        this.set('RightLeg', 1.35 * Math.sin(Math.PI * Math.min(1, u * 1.7)), 0, 0, 0.7 * e * (u < 0.6 ? 1 : 0));
      } else if (g.kind === 'foulard') {
        const q = Math.sin(Math.PI * Math.min(1, u * 2.2)) * (u < 0.46 ? 1 : 0);
        tx += 0.24 * q * e;
        this.set('RightLeg', 1.9 * q, 0, 0, q * e);
        this.set('LeftLeg', 0.9 * q, 0, 0, q * 0.8 * e);
        this.arms(0.9, -0.1, -0.15, 0.7, 0.05, 0.3, 0.6 * e);
        this.rx('Head', 0.25 * u * e);
      }
    }
    {
      const cible =
          s.gk && !s.pose && !a
            ? clamp(Math.max(((s.alert || 0) - 0.28) * 2.5, (s.set || 0) * 1.4), 0, 1) *
              (1 - clamp((spd - 4.4) / 1.4, 0, 1))
            : 0,
        G = (this.gd = damp(this.gd || 0, cible, 6, dt));
      /* debout : coudes un peu pliés, paumes vers les cuisses, un appui après l'autre */
      if (!s.pose && !a) {
        const e = clamp(1 - v / 2.2, 0, 1) * (1 - G) * (1 - this.gk) * (1 - wm);
        if (e > 0.01) {
          const o = Math.sin(this.idleT * 0.9 + (this.nz ? this.nz[0] : 0)) * 0.02;
          for (const m of [1, -1]) this.arm1(m, 0.25 + o * m, -0.96, -0.1, 0.1, -0.88, 0.46 + o, 0.66 * e);
          for (const m of [1, -1]) {
            const S = m > 0 ? 'Left' : 'Right';
            this.paume(m, -1, -0.1, -0.05, 0.85 * e);
            this.bn[S + 'UpLeg'].quaternion.premultiply(_q.setFromAxisAngle(Z, -m * 0.022 * e));
            this.bn[S + 'Foot'].quaternion.premultiply(_q.setFromAxisAngle(Y, -m * 0.13 * e));
          }
          this.rx('Spine', -0.03 * e);
          this.rx('Spine2', -0.03 * e);
        }
      }
      /* garde du gardien : mains devant, à hauteur de taille, paumes ouvertes ; il rebondit sur l'avant du pied, puis se fige quand on tire */
      if (G > 0.02 && !s.pose && !a) {
        const pr = clamp((s.set || 0) * 1.2, 0, 1),
          b = Math.sin(this.idleT * (6 + 3 * pr)) * (s.set > 0.9 ? 0 : 1);
        this.arms(0.5, -0.78, 0.38 + 0.03 * b, 0.12, 0.02 + 0.2 * pr, 0.98, Math.min(1, 1.15 * G));
        for (const m of [1, -1]) this.paume(m, -0.7, -0.7, 0.1, 0.95 * G, 0.7);
        H.position.y -= (0.035 + 0.03 * pr) * G - 0.007 * b * G;
        this.rx('Spine', 0.05 * G);
        this.rx('Neck', -0.05 * G);
      }
      if (this.bas > 0.02 && !a) {
        H.position.y += 0.075 * this.bas;
        this.rx('Spine', -0.3 * this.bas);
        this.rx('Spine1', -0.16 * this.bas);
        this.rx('Neck', 0.26 * this.bas);
        this.bas *= wm;
      }
      /* joueur de champ en pas chassés : fléchi, pas accroupi */
      if (!s.gk && sh > 0.02 && !a) {
        H.position.y += 0.045 * sh;
        this.rx('Spine', -0.24 * sh);
        this.rx('Spine1', -0.14 * sh);
        this.rx('Neck', 0.22 * sh);
      }
    }
    this.st = damp(this.st || 0, s.stag ? 1 : 0, s.stag ? 22 : 7, dt);
    if (s.stag) {
      this.sx = s.sgx;
      this.sz = s.sgz;
    }
    if (this.st > 0.02 && s.pose !== 'dive' && s.pose !== 'plonge') {
      const e = this.st,
        cy = Math.cos(this.yaw),
        sy = Math.sin(this.yaw),
        l = this.sx * cy - this.sz * sy,
        f = this.sx * sy + this.sz * cy,
        wb = 1 + 0.25 * Math.sin(this.idleT * 17);
      tz -= l * 0.42 * e * wb;
      tx += f * 0.34 * e * wb;
      H.position.y -= 0.07 * e;
      this.arms(0.85, -0.05, 0.1, 0.75, 0.05, 0.45, 0.75 * e);
    }
    this.ch = damp(this.ch || 0, s.chg ? 1 : 0, s.chg ? 24 : 9, dt);
    if (s.chg) {
      this.sx = s.sgx;
      this.sz = s.sgz;
    }
    if (this.ch > 0.02 && s.pose !== 'dive' && s.pose !== 'plonge') {
      const e = this.ch,
        cy = Math.cos(this.yaw),
        sy = Math.sin(this.yaw),
        l = this.sx * cy - this.sz * sy,
        f = this.sx * sy + this.sz * cy;
      tz -= l * 0.36 * e;
      tx += f * 0.2 * e;
      this.arms(0.18, -0.95, -0.1, 0.05, -0.5, 0.85, 0.8 * e);
    }
    /* au contact : on s'appuie sur l'adversaire, l'avant-bras de ce côté se place entre les deux corps */
    this.apu = damp(this.apu || 0, (s.appui || 0) * (1 - Math.max(this.st, this.ch)), 12, dt);
    if (this.apu > 0.03 && !s.pose && !a) {
      const e = this.apu,
        cy = Math.cos(this.yaw),
        sy = Math.sin(this.yaw);
      this.al2 = damp(this.al2 || 0, s.apx * cy - s.apz * sy, 14, dt);
      this.af2 = damp(this.af2 || 0, s.apx * sy + s.apz * cy, 14, dt);
      const l = this.al2,
        f = this.af2,
        m = l >= 0 ? 1 : -1,
        c = Math.min(1, Math.abs(l) * 1.3);
      tz -= l * 0.15 * e;
      tx += f * 0.12 * e;
      this.arm1(m, 0.66, -0.68, -0.1 + 0.35 * Math.max(0, f), 0.1, -0.35, 0.92, 0.78 * e * c);
      if (f > 0.55) this.arms(0.42, -0.62, 0.55, -0.15, 0.25, 0.95, 0.6 * e * (f - 0.55) * 2.2);
      H.position.y -= 0.035 * e;
    }
    this.pr = damp(this.pr || 0, s.shield ? 1 : 0, 9, dt);
    if (this.pr > 0.02 && !s.pose) {
      const e = this.pr;
      H.position.y -= 0.09 * e;
      tx -= 0.1 * e;
      this.rx('Spine', 0.16 * e);
      this.arms(0.88, -0.42, -0.2, 0.7, -0.35, 0.15, 0.8 * e);
    }
    /* la tête suit le ballon */
    if (s.pose === 'menu') {
      // présentation : pose tenue, calculée sans capture, seuls le souffle et le regard bougent
      const t = this.idleT,
        br = Math.sin(t * 1.5),
        I = _q.identity();
      for (const b of this.bones) b.quaternion.copy(I);
      H.position.set(0.012, this.hip0 - 0.006, 0);
      tx = tz = ty = ox = 0;
      H.position.x = -0.022;
      H.quaternion.setFromEuler(_e.set(0, -0.05, -0.035)); // appui sur la jambe droite, l'autre relâchée
      this.set('RightUpLeg', 0.015, 0.04, -(-0.055), 1);
      this.set('RightLeg', 0.0, 0, 0, 1);
      this.set('RightFoot', -0.01, -0.04, 0.03, 1);
      this.set('LeftUpLeg', -0.13, 0.1, -0.085, 1);
      this.set('LeftLeg', 0.2, 0, 0, 1);
      this.set('LeftFoot', -0.06, 0.1, 0.075, 1);
      this.arm1(1, 0.22, -0.97, -0.09, 0.08, -0.91, 0.4, 1);
      this.arm1(-1, 0.24, -0.96, -0.07, 0.07, -0.89, 0.44, 1);
      this.paume(1, -1, -0.1, -0.05, 1);
      this.paume(-1, -1, -0.1, -0.05, 1);
      this.set('Spine', 0.02, 0.02, 0.03, 1);
      this.set('Spine1', -0.045 + 0.007 * br, 0, 0, 1);
      this.set('Spine2', -0.03 + 0.006 * br, 0, 0, 1);
      this.rx('LeftShoulder', -0.01 * br);
      this.rx('RightShoulder', -0.01 * br);
      B.Neck.quaternion.setFromEuler(_e.set(0.05, 0.05 * Math.sin(t * 0.4), 0));
      B.Head.quaternion.setFromEuler(
        _e.set(0.02 - 0.006 * br, -0.12 + 0.1 * Math.sin(t * 0.4), 0.015 * Math.sin(t * 0.31)),
      );
    }
    /* cheveux longs : un ressort, poussé par la course, les virages et les appuis */
    if (this.ba) {
      const n = Math.min(dt, 0.033),
        c = Math.cos(this.yaw),
        z = Math.sin(this.yaw),
        lx = s.vx * c - s.vz * z,
        lz = s.vx * z + s.vz * c,
        hy = H.position.y,
        vy = this.hy0 === undefined ? 0 : (hy - this.hy0) / Math.max(dt, 1e-3);
      this.hy0 = hy;
      const t = [
        -lx * 0.014 - lat * 0.006,
        Math.min(0.07, Math.abs(lz) * 0.009),
        -Math.max(0, lz) * 0.016 + Math.max(0, -lz) * 0.01,
      ];
      for (let e = 0; e < 3; e++) {
        const f = (t[e] - this.ba[e]) * 95 - this.bv[e] * 7 - (e === 1 ? clamp(vy, -2, 2) * 2.4 : 0);
        this.bv[e] += f * n;
        this.ba[e] = clamp(this.ba[e] + this.bv[e] * n, -0.14, 0.14);
      }
    }
    if (
      s.lookX !== undefined &&
      !(corps > 0.3 && (a.nom === 'chute' || a.nom === 'releve' || SOL[a.nom])) &&
      s.pose !== 'dive' &&
      s.pose !== 'plonge'
    ) {
      let r = Math.atan2(s.lookX - s.x, s.lookZ - s.z) - this.yaw;
      r = ((((r + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
      this.hd = damp(this.hd || 0, Math.abs(r) < 2.2 ? clamp(r, -1, 1) : 0, 6, dt);
      const d = Math.hypot(s.lookX - s.x, s.lookZ - s.z);
      B.Neck.quaternion.premultiply(_q.setFromAxisAngle(Y, this.hd * 0.45));
      B.Head.quaternion.premultiply(_q.setFromAxisAngle(Y, this.hd * 0.45));
      const m = clamp((v - 1.5) / 2, 0, 1);
      this.haut = damp(
        this.haut ?? 1,
        s.porte ? (s.touch > 0.05 || Math.sin(this.idleT * 2.3 + (this.nz ? this.nz[1] : 0)) < -0.35 ? 1 : 0.1) : 1,
        7,
        dt,
      );
      this.rx('Head', clamp(0.9 / Math.max(d, 1.6), 0, 0.35) * 0.75 * this.haut - 0.13 * m);
      this.rx('Neck', -0.09 * m * (1.3 - 0.3 * this.haut));
    } // balle au pied : la tête se lève pour regarder le jeu, et ne replonge qu'à la touche
    if (!s.pose && !corps && Math.abs(tz) > 0.02) {
      B.Spine2.quaternion.premultiply(_q.setFromAxisAngle(Z, -tz * 0.24));
      B.Neck.quaternion.premultiply(_q.setFromAxisAngle(Z, -tz * 0.26));
      B.Head.quaternion.premultiply(_q.setFromAxisAngle(Z, -tz * 0.24));
    } // dans un virage le corps penche, la tête reste droite
    if (corps && s.acy) ty += s.acy * a.w * Math.exp(-(((a.t - a.c.contact) / 0.17) ** 2)); // un ballon un peu plus haut ou plus bas : le saut s'adapte
    this.tilt.rotation.set(tx, ry, tz);
    this.tilt.position.set(ox, ty + (s.jump || 0), 0);
    this.tn = s.tend || 0;
    this.ball = s.touch > 0.02 || this.gk > 0.3 ? s : null;
    const free =
      corps > 0.25 && SOL[a.nom]
        ? a.t > SOL[a.nom] && a.t < a.c.dur - 0.2
        : (corps > 0.25 &&
            a.nom !== 'joie' &&
            a.nom !== 'poulet' &&
            !(
              (a.nom === 'releve' && a.t > 0.75) ||
              (a.nom === 'chute' && a.t > 2.1) ||
              (a.nom[0] !== 'c' &&
                a.nom !== 'releve' &&
                hip < (this.hip0 / this.hipK) * 0.985 &&
                a.t < a.c.contact - 0.12)
            )) ||
          (s.pose === 'plonge' && !s.pg.debout) ||
          s.pose === 'dive' ||
          s.pose === 'slide' ||
          s.pose === 'genoux' ||
          (s.jump || 0) > 0.02;
    if (s.pose !== 'menu') this.plant(dt, free, Math.hypot(s.x - (this.lx ?? s.x), s.z - (this.lz ?? s.z)) > 0.9);
    this.lx = s.x;
    this.lz = s.z;
  }
  /* Gardien : la pose vient d'un clip choisi selon la hauteur du ballon (g.cl), calé sur le vol, la réception puis le relevé.
     Le bassin (gx, gy) et les gants (hx, hy) restent ceux du match : ce que l'on voit est ce qui arrête. */
  plongeon(g, dt) {
    const S = this.scale,
      sd = g.s,
      B = this.bn,
      H = this.bones[0],
      N = this.N,
      c = AN[g.cl] || AN.g_mi,
      deb = !!g.debout,
      mir = !deb && sd < 0,
      A = this.ka || (this.ka = new Float32Array(N * 4)),
      L = this.kb || (this.kb = new Float32Array(N * 4)),
      K = this.kq || (this.kq = new Float32Array(N * 4)),
      hx0 = this.hx,
      hz0 = this.hz;
    if (!(this.kp > 0) || (g.ph === 0 && this.kph > 0)) this.kt = 0;
    this.kp = Math.min(1, (this.kp || 0) + dt / 0.08);
    this.kph = g.ph;
    if (g.ph === 0) this.kt = Math.max(this.kt, c.contact * Math.min(1, g.u));
    else if (g.ph === 1) this.kt = Math.min(c.dur, Math.max(this.kt, c.contact) + dt * (deb ? 0.8 : 1.25));
    A.fill(0);
    let y = this.sample(c, this.kt, 1, mir, A) * this.hipK,
      e = 0;
    if (g.ph === 2) {
      const r = clamp(g.r, 0, 1);
      e = lisse(r, 0, 0.32);
      L.fill(0);
      const yl = this.sample(AN.g_leve, r * AN.g_leve.dur, 1, mir, L) * this.hipK;
      y = (g.gy / S) * (1 - e) + yl * e;
    }
    this.hx = hx0;
    this.hz = hz0;
    for (let b = 0; b < N; b++) {
      const d = b * 4;
      _qa.set(A[d], A[d + 1], A[d + 2], A[d + 3]).normalize();
      if (b === 0 && !deb) {
        // inclinaison du corps : celle du match, partagée entre le bassin et le dos
        _va.set(0, 1, 0).applyQuaternion(_qa);
        const a0 = Math.atan2(_va.x, _va.y);
        let q = sd * g.A - a0;
        q -= 6.28318 * Math.round(q / 6.28318);
        this.kd = clamp(q, -0.9, 0.9) * (1 - e);
        _qa.premultiply(_q.setFromAxisAngle(Z, -this.kd * 0.6));
      }
      if (e > 0) {
        _qb.set(L[d], L[d + 1], L[d + 2], L[d + 3]).normalize();
        if (b === 0) _qb.premultiply(_q.setFromAxisAngle(Y, sd * 1.5708 * (1 - lisse(g.r, 0.15, 0.9))));
        _qa.slerp(_qb, e);
      }
      this.bones[b].quaternion.slerp(_qa, this.kp);
    }
    if (!deb) {
      const q = -this.kd * 0.2 * this.kp;
      for (const n of ['Spine1', 'Spine2']) B[n].quaternion.multiply(_q.setFromAxisAngle(Z, q));
    }
    if (g.ph !== 2) y = deb ? Math.max(y, g.gy > 0.95 ? g.gy / S : 0) : g.gy / S;
    H.position.x = g.gx / S;
    H.position.z = 0;
    H.position.y += (y - H.position.y) * this.kp;
    /* gants : ils vont au ballon du calcul ; après une parade, les bras reprennent le geste */
    const ap = g.ph === 0 ? 1 : Math.max(0, 1 - (this.kt - c.contact) / 0.22),
      k = (g.pris ? 1 : ap) * Math.min(1, g.ext * (deb ? 1.6 : 1.5)) * this.kp;
    if (k > 0.01) {
      const ux = g.hx - g.gx,
        uy = g.hy - g.gy - 0.4,
        l = Math.hypot(ux, uy) || 1,
        px = (uy / l) * 0.105,
        py = (-ux / l) * 0.105,
        loin = !deb && !g.pris && g.A > 0.9;
      let df = 0,
        dx = 0,
        dy = 0;
      for (const m of [1, -1]) {
        const q = deb ? m : px >= 0 ? m : -m;
        this.bras(
          m,
          (g.hx + px * q) / S,
          Math.max(0.07, (g.hy + py * q) / S),
          0.17 / S,
          loin && m !== sd ? k * 0.5 : k,
        );
        if (this.brD > df) {
          df = this.brD;
          dx = this.brX;
          dy = this.brY;
        }
        this.paume(m, 0, -0.15, 1, 0.85 * k, 0.35);
      }
      df = Math.min(df, 0.32) * k;
      H.position.x += dx * df;
      H.position.y += dy * df;
    } // trop court : le corps s'étire vers le ballon
    if (!deb && g.ph > 0) {
      let bas = 9;
      for (const n of ['Left', 'Right']) {
        _va.copy(B[n + 'UpLeg'].position).applyQuaternion(H.quaternion);
        _vb.copy(B[n + 'Leg'].position).applyQuaternion(_q.copy(H.quaternion).multiply(B[n + 'UpLeg'].quaternion));
        bas = Math.min(bas, H.position.y + _va.y + _vb.y);
      }
      if (bas < 0.06) H.position.y += 0.06 - bas;
    } // genoux sur l'herbe
    for (const m of [1, -1]) {
      const h = this.main(m);
      if (h.y < 0.075 / S) this.bras(m, h.x + (h.x - H.position.x) * 0.12, 0.085 / S, h.z, 1, 0);
    } // les mains se posent sur l'herbe, jamais dessous
    for (let b = 0; b < N; b++) this.bones[b].quaternion.toArray(K, b * 4);
    this.ky = H.position.y;
  }
  /* amène une main (m : 1 gauche, -1 droite) sur un point du repère du joueur ; l'épaule tourne, le coude plie dans son plan */
  main(m) {
    const B = this.bn,
      S = m > 0 ? 'Left' : 'Right',
      p = this.mnP || (this.mnP = new THREE.Vector3()),
      q = this.mnQ || (this.mnQ = new Q());
    p.copy(this.bones[0].position);
    q.copy(this.bones[0].quaternion);
    for (const o of [B.Spine, B.Spine1, B.Spine2, B[S + 'Shoulder'], B[S + 'Arm'], B[S + 'ForeArm'], B[S + 'Hand']]) {
      p.add(_va.copy(o.position).applyQuaternion(q));
      q.multiply(o.quaternion);
    }
    return p;
  }
  bras(m, x, y, z, k, pa_ = 0.09) {
    const B = this.bn,
      S = m > 0 ? 'Left' : 'Right',
      U = B[S + 'Arm'],
      F = B[S + 'ForeArm'],
      h = this.brP || (this.brP = [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Vector3())),
      q = this.brQ || (this.brQ = [0, 1, 2, 3].map(() => new Q())),
      [pa, pc, ph, a, b, n, t] = h,
      [qp, qa, qf, r] = q;
    pa.copy(this.bones[0].position);
    qp.copy(this.bones[0].quaternion);
    for (const o of [B.Spine, B.Spine1, B.Spine2, B[S + 'Shoulder']]) {
      pa.add(a.copy(o.position).applyQuaternion(qp));
      qp.multiply(o.quaternion);
    }
    pa.add(a.copy(U.position).applyQuaternion(qp));
    qa.copy(qp).multiply(U.quaternion);
    pc.copy(F.position).applyQuaternion(qa).add(pa);
    qf.copy(qa).multiply(F.quaternion);
    ph.copy(B[S + 'Hand'].position)
      .applyQuaternion(qf)
      .add(pc);
    t.set(x, y, z).sub(pa);
    const l1 = pc.distanceTo(pa),
      l2 = ph.distanceTo(pc),
      L = t.length() || 1,
      d = clamp(L - pa_, Math.abs(l1 - l2) + 0.13, (l1 + l2) * 0.992);
    t.multiplyScalar(1 / L);
    this.brD = Math.max(0, L - pa_ - (l1 + l2) * 0.992);
    this.brX = t.x;
    this.brY = t.y;
    a.copy(pc).sub(pa);
    b.copy(ph).sub(pc);
    n.crossVectors(a, b);
    if (n.lengthSq() < 1e-6) n.set(1, 0, 0).applyQuaternion(qa);
    n.normalize();
    const cur = a.angleTo(b),
      veut = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    r.setFromAxisAngle(n, veut - cur);
    b.applyQuaternion(r);
    qf.premultiply(r);
    a.add(b).normalize();
    r.setFromUnitVectors(a, t);
    qa.premultiply(r);
    qf.premultiply(r);
    r.copy(qa).invert().multiply(qf);
    F.quaternion.slerp(r, k);
    r.copy(qp).invert().multiply(qa);
    U.quaternion.slerp(r, k);
  }
  /* Appuis. Le point fixe est la semelle, pas la cheville : on pose le talon, on roule, on pousse sur la pointe.
     Tant que l'appui dure, ce point ne bouge pas ; si la jambe devient trop courte, le talon se lève autour de la pointe. */
  plant(dt, free, jump) {
    const B = this.bn,
      S = this.scale;
    _q1.setFromAxisAngle(Y, this.yaw);
    _q2b.setFromEuler(this.tilt.rotation);
    const Q0 = _q3.copy(_q1).multiply(_q2b);
    _p0.copy(this.tilt.position).applyQuaternion(_q1).multiplyScalar(S).add(this.root.position);
    const H = this.bones[0];
    _hp.copy(H.position).applyQuaternion(Q0).multiplyScalar(S).add(_p0);
    _hq.copy(Q0).multiply(H.quaternion);
    /* pied qui joue le ballon : le plus proche parmi les pieds en l'air ; pendant un geste, c'est le pied du côté du geste */
    let play = null;
    const bl = this.ball;
    if (bl && !free) {
      if (this.gk > 0.3 && this.gs)
        play =
          this.ft[
            this.gs.kind === 'passement' || this.gs.kind === 'crochet'
              ? this.gs.side > 0
                ? 0
                : 1
              : this.phase % 1 < 0.5
                ? 0
                : 1
          ];
      else if (this.tn > 0.02) {
        if (!this.tn0) {
          const dx = bl.lookX - this.root.position.x,
            dz = bl.lookZ - this.root.position.z;
          this.tn0 = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) >= 0 ? 1 : 2;
        }
        play = this.ft[this.tn0 - 1];
      } else {
        const a = this.ft[0],
          c = this.ft[1];
        play = a.on && !c.on ? c : c.on && !a.on ? a : this.lastPlay || a;
      }
      this.lastPlay = play;
    }
    if (!(this.tn > 0.02)) this.tn0 = 0;
    const wq = this.wm || 0,
      tol = 0.11 * Math.abs(Math.sin(this.tilt.rotation.z)) + 0.05 * Math.abs(Math.sin(this.tilt.rotation.x)); // penché dans un virage, le pied extérieur se soulève un peu : il reste un appui
    for (const f of this.ft) {
      if (f === play && (this.gk > 0.3 || this.tn > 0.25)) {
        f.on = false;
        f.sw = Math.max(f.sw, 0.05);
      } // seul un geste technique lève un pied d'appui ; une simple touche se fait avec le pied déjà en l'air
      const U = B[f.up],
        L = B[f.lo],
        N = B[f.an];
      _h.copy(U.position).applyQuaternion(_hq).multiplyScalar(S).add(_hp);
      _uq.copy(_hq).multiply(U.quaternion);
      _k.copy(L.position).applyQuaternion(_uq).multiplyScalar(S).add(_h);
      _lq.copy(_uq).multiply(L.quaternion);
      _a0.copy(N.position).applyQuaternion(_lq).multiplyScalar(S).add(_k);
      _fq.copy(_lq).multiply(N.quaternion);
      const l1 = _k.distanceTo(_h),
        l2 = _a0.distanceTo(_k),
        reach = (l1 + l2) * 0.997;
      _pt.copy(f.tv).applyQuaternion(_fq).multiplyScalar(S).add(_a0);
      _ph.copy(f.hv).applyQuaternion(_fq).multiplyScalar(S).add(_a0);
      f.sw = Math.max(0, f.sw - dt);
      const low = Math.min(_pt.y, _ph.y),
        down = !free && f.sw <= 0 && low < ((f.on ? 0.05 + 0.02 * wq : 0.032 + 0.012 * wq) + tol) * S;
      let kd = f.kd;
      if (kd ? _ph.y < _pt.y - 0.015 : _pt.y < _ph.y - 0.015) kd = 1 - kd; // kd : 1 pointe, 0 talon
      if (free || jump) {
        f.on = false;
        f.ox = f.oz = f.oy = f.pt = 0;
      }
      const c = kd ? _pt : _ph;
      if (down && (!f.on || kd !== f.kd)) {
        f.on = true;
        f.x = c.x + f.ox;
        f.z = c.z + f.oz;
      }
      f.kd = kd;
      if (!down) f.on = false;
      let pit = 0;
      if (f.on) {
        f.ox = f.x - c.x;
        f.oz = f.z - c.z;
        f.oy = damp(f.oy, -low, 25, dt);
        _t.set(_a0.x + f.ox, _a0.y + f.oy, _a0.z + f.oz);
        if (_t.distanceTo(_h) > reach) {
          // jambe tendue : le talon se lève, la pointe reste
          const tx = _pt.x + f.ox,
            tz = _pt.z + f.oz,
            ty = Math.max(0, _pt.y + f.oy);
          _n.set(1, 0, 0).applyQuaternion(_fq);
          for (pit = 0.12; pit < 1.1; pit += 0.12) {
            _fr.setFromAxisAngle(_n, pit).multiply(_fq);
            _w.copy(f.tv).applyQuaternion(_fr).multiplyScalar(S);
            _t.set(tx - _w.x, ty - _w.y, tz - _w.z);
            if (_t.distanceTo(_h) <= reach) break;
          }
          if (!f.kd) {
            f.kd = 1;
            f.x = tx;
            f.z = tz;
          }
        }
        if (pit >= 1.1 || Math.hypot(f.ox, f.oz) > 0.42 * S) {
          f.on = false;
          f.sw = 0.13;
        }
      }
      f.pt = f.on ? damp(f.pt, pit, 40, dt) : f.pt * Math.exp(-12 * dt);
      if (!f.on) {
        const d = Math.exp(-11 * dt);
        f.ox *= d;
        f.oz *= d;
        f.oy *= d;
        if (f.sw > 0) f.oy = damp(f.oy, Math.max(0, 0.075 - low) * S, 30, dt);
      } // appui rompu : petit pas, le pied quitte le sol
      if (f.pt > 0.01) {
        _n.set(1, 0, 0).applyQuaternion(_fq);
        _fr.setFromAxisAngle(_n, f.pt).multiply(_fq);
      } else _fr.copy(_fq);
      _w.copy(f.on && f.pt > 0.01 ? f.tv : _z0)
        .applyQuaternion(_fr)
        .multiplyScalar(S);
      if (f.on && f.pt > 0.01) _t.set(_pt.x + f.ox - _w.x, Math.max(0, _pt.y + f.oy) - _w.y, _pt.z + f.oz - _w.z);
      else _t.set(_a0.x + f.ox, _a0.y + f.oy, _a0.z + f.oz);
      {
        const y1 = _v2.copy(f.tv).applyQuaternion(_fr).y * S + _t.y,
          y2 = _v2.copy(f.hv).applyQuaternion(_fr).y * S + _t.y,
          m = Math.min(y1, y2);
        if (m < 0) _t.y -= m;
      } // jamais sous l'herbe
      if (f === play && (!f.on || this.gk > 0.3 || this.tn > 0.25)) {
        // la chaussure vient au contact du ballon
        let k = bl.touch * 0.85,
          gx = bl.lookX,
          gz = bl.lookZ,
          gy = 0.175 * S;
        const g = this.gs,
          e = this.gk;
        if (e > 0.3 && g) {
          const u = g.u;
          if (g.kind === 'passement') {
            const an = this.yaw + g.side * (-1.1 + 4.4 * u);
            gx += Math.sin(an) * 0.24;
            gz += Math.cos(an) * 0.24;
            gy = (0.13 + 0.12 * Math.sin(Math.PI * u)) * S;
            k = e * Math.sin(Math.PI * u);
          } else if (g.kind === 'retour') {
            gy = 0.24 * S;
            k = e * (1 - u);
          } else if (g.kind !== 'feinte') k = e * Math.max(0, 1 - u * 1.6);
          else k = 0;
        }
        const dx = _a0.x - gx,
          dz = _a0.z - gz,
          d = Math.hypot(dx, dz) || 1;
        if (d < (this.tn > 0 ? 1.15 : 0.95) && k > 0) {
          if (this.tn > 0) gy = Math.min(0.62, Math.max(gy, (bl.ballY || 0) + 0.06));
          gx += (dx / d) * 0.13;
          gz += (dz / d) * 0.13;
          _t.x += (gx - _t.x) * k;
          _t.z += (gz - _t.z) * k;
          _t.y += (gy - _t.y) * k;
        }
      }
      if (Math.abs(_t.x - _a0.x) + Math.abs(_t.y - _a0.y) + Math.abs(_t.z - _a0.z) < 0.002 && f.pt < 0.01) continue;
      const d = clamp(_t.distanceTo(_h), 0.25, reach);
      _u.copy(_k).sub(_h);
      _v2.copy(_a0).sub(_k);
      _n.crossVectors(_u, _v2);
      if (_n.lengthSq() < 1e-7) _n.set(1, 0, 0).applyQuaternion(_uq);
      _n.normalize();
      const cur = _u.angleTo(_v2),
        want = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
      _d1.setFromAxisAngle(_n, want - cur);
      _v2.applyQuaternion(_d1);
      _w.copy(_k).add(_v2).sub(_h).normalize();
      _u.copy(_t).sub(_h).normalize();
      _d2.setFromUnitVectors(_w, _u);
      _uq.premultiply(_d2);
      _lq.premultiply(_d1).premultiply(_d2);
      U.quaternion.copy(_i.copy(_hq).invert()).multiply(_uq);
      L.quaternion.copy(_i.copy(_uq).invert()).multiply(_lq);
      N.quaternion.copy(_i.copy(_lq).invert()).multiply(_fr);
      if (f.pt > 0.01) B[f.to].quaternion.multiply(_i.setFromAxisAngle(X, -f.pt * 0.6)); // les orteils plient
    }
  }
  bone(n, v) {
    return this.bn[n].getWorldPosition(v);
  }
}
export const CHARS = ['a', 'b', 'c', 'd'];

/* Public : huit vrais personnages 3D, deux attitudes, photographiés une fois dans une planche. */
export function crowdAtlas(R, env, col, trim) {
  const CW = 160,
    CH = 192,
    rt = new THREE.WebGLRenderTarget(CW * 8, CH * 2, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      samples: 4,
    }),
    sc = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-0.6, 0.6, 0.72, -0.72, 0.1, 10);
  sc.environment = env;
  sc.environmentIntensity = 0.8;
  const l = new THREE.DirectionalLight(0xfff6ea, 2.6);
  l.position.set(-2, 5, 4);
  sc.add(l, new THREE.HemisphereLight(0xcfdcff, 0x40352c, 0.5));
  cam.position.set(0, 1.62, 5);
  cam.lookAt(0, 1.62, 0);
  const old = R.getRenderTarget(),
    oc = R.getClearColor(new THREE.Color()),
    oa = R.getClearAlpha(),
    ax = R.autoClear,
    tm = R.toneMapping;
  R.autoClear = false;
  R.setRenderTarget(rt);
  R.setClearColor(0, 0);
  R.clear();
  const W = [
      [col, 1],
      [col, 0],
      ['#1c1f28', 1],
      [col, 1],
      ['#c9ccd2', 0],
      ['#2b3a55', 1],
      [col, 0],
      ['#4b4640', 0],
    ],
    tx = [];
  for (let i = 0; i < 8; i++) {
    const c = W[i][0],
      f = new Figure({
        char: 'abcd'[(i * 3 + (i >> 2)) % 4],
        mv: { build: 'svps'[i % 4], cad: 1, arm: 1, lean: 0 },
        kit: {
          shirt: c,
          pat: 'uni',
          sleeve: c,
          trim: c,
          num: c,
          shorts: '#222',
          socks: '#222',
          boots: '#222',
          name: '',
          number: '',
          sponsor: '',
        },
      });
    sc.add(f.root);
    if (W[i][1]) {
      const k = document.createElement('canvas');
      k.width = 64;
      k.height = 8;
      const g = k.getContext('2d');
      for (let q = 0; q < 8; q++) {
        g.fillStyle = q & 1 ? trim : col;
        g.fillRect(q * 8, 0, 8, 8);
      }
      const t = new THREE.CanvasTexture(k);
      t.colorSpace = THREE.SRGBColorSpace;
      tx.push(t);
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.042, 8, 24),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }),
      );
      m.rotation.x = -1.25;
      m.position.set(0, f.H ? 1.5 : 1.5, 0.02);
      f.sc = m;
      sc.add(m);
    }
    for (let u = 0; u < 2; u++) {
      for (let n = 0; n < 50; n++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: Math.sin(i * 0.9) * 0.35, fz: 1 }, 1 / 30);
      if (u) {
        f.arms(0.62, 1.05, 0.35, 0.62, 1.15, 0.3, 1);
      }
      f.root.updateMatrixWorld(true);
      if (f.sc) {
        f.bone('Neck', _v);
        f.sc.position.set(_v.x, _v.y + 0.0, _v.z + 0.03);
      }
      rt.viewport.set(i * CW, u * CH, CW, CH);
      rt.scissor.set(i * CW, u * CH, CW, CH);
      rt.scissorTest = true;
      R.setRenderTarget(rt);
      R.render(sc, cam);
    }
    sc.remove(f.root);
    if (f.sc) sc.remove(f.sc);
    f.meshes.forEach((m) => m.skeleton.dispose());
    f.kitMat.map.dispose();
    f.kitMat.dispose();
  }
  tx.forEach((t) => t.dispose());
  rt.viewport.set(0, 0, CW * 8, CH * 2);
  rt.scissorTest = false;
  R.setRenderTarget(old);
  R.setClearColor(oc, oa);
  R.autoClear = ax;
  return rt;
}
