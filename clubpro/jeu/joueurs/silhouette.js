/* Carrure, taille et bassin. */
import * as THREE from 'three';
import { BI, D } from './donnees.js';
import { OURLET, _mz, lisse } from './calculs.js';
import { TOUR, forme, inter } from './jambes.js';

function carrure(k) {
  const c = D.h.chars[k];
  if (c.car) return c.car;
  const jx = c.joints[BI('LeftArm')][0],
    K = (c.car = {
      jx,
      d: jx * (k[0] === 'f' ? 0.08 : 0.135),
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
      const f = 0.05 * Math.exp(-(((y - yW) / 0.13) ** 2)) + 0.03 * Math.exp(-(((y - C) / 0.1) ** 2));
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

export { carrure, modeler };
