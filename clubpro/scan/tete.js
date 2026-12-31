/* Tête réaliste : modèle ICT-FaceKit (USC ICT, licence MIT) ajusté aux points d'une ou plusieurs photos.
   charger(url)            modèle compact (forme moyenne, 40 variations d'identité, 13 expressions)
   ajuster(M, carte, vues) -> {c, e, cam[]} : identité, expression, caméra de chaque vue (distance comprise : l'effet selfie est corrigé)
   modeler(M, carte, F)    -> positions des sommets, avec le reste d'écart à la photo
   peindre(...)            -> peau dépliée ; tout est calculé sur l'appareil */
import { SCAN_MULTIVUES } from '../jeu/reglages/scan.js';
import { fondre, implanter } from './implantation.js';
import { SCAN_EPAULE, SCAN_LISIERE } from '../jeu/reglages/scan.js';
import { choisir, lireBarbe, peindreBarbe, couverture } from './barbe.js';
import { unifier } from './teint.js';
import { gainPhoto } from './exposition.js';
import { O, mul, projeter, recaler, resoudre, rotv } from './camera.js';
import { fondreVues, gainsVues, partVue, rangFace } from './peau_vues.js';
import { lireOreilles, poserOreilles } from './oreilles.js';
import { cadrerProfil, lireGalbe, rangerGalbe, sortirGalbe, souplesse } from './galbe.js';
import { fonduLu, lireLisiere } from './lisiere.js';
import { SCAN_GALBE } from '../jeu/reglages/scan.js';
import { biaisVue, facons, ecartsVues, pointVrai, rangerEcarts, sortirEcarts, vuesDeForme } from './multivues.js';
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    x = cl((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  },
  NL = 468;
const { TOURS, CONFIANCE, RETENUE_DEFAUT } = SCAN_MULTIVUES;
const TY = { f32: Float32Array, u16: Uint16Array, i16: Int16Array, i8: Int8Array, u8: Uint8Array };
export function lireTete(b) {
  const n = new DataView(b).getUint32(0, true),
    H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))),
    A = (a) => new TY[a[2]](b, 4 + n + a[0], a[1]);
  return {
    n: H.n,
    K: H.K,
    ex: H.ex,
    pos: Float32Array.from(A(H.pos), (x) => x / 1000),
    uv: Float32Array.from(A(H.uv), (x) => x / 65535),
    src: A(H.src),
    peau: A(H.idx.peau),
    moy: A(H.idx.moy),
    bas: A(H.idx.bas),
    yeux: A(H.idx.yeux),
    cils: A(H.idx.cils),
    id: A(H.id),
    idS: H.idS,
    exp: A(H.exp),
    exS: H.exS,
  };
}
const PLIS = new Set([78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]);
/* points du repère sur un tableau de sommets (valeurs à 3 composantes) */
const surPoints = (P, C, o0 = 0) => {
  const o = new Float64Array(NL * 3);
  for (let i = 0; i < NL; i++)
    for (let k = 0; k < 3; k++) {
      const v = C.tri[i * 3 + k] * 3 + o0,
        w = C.poids[i * 3 + k] / 1000;
      for (let d = 0; d < 3; d++) o[i * 3 + d] += P[v + d] * w;
    }
  return o;
};
export const forme = (M, c, e) => {
  const p = Float32Array.from(M.pos),
    N = p.length;
  c.forEach((w, k) => {
    const s = w * M.idS[k],
      o = k * N;
    if (s) for (let i = 0; i < N; i++) p[i] += s * M.id[o + i];
  });
  if (e)
    e.forEach((w, k) => {
      const s = w * M.exS[k],
        o = k * N;
      if (s) for (let i = 0; i < N; i++) p[i] += s * M.exp[o + i];
    });
  return p;
};
/* Défaut du repère dans une vue : décalage de chaque point, en millièmes de cm. */
function defautLu(fa, b) {
  const o = new Float64Array(NL * 2);
  fa.forEach((m, k) => {
    for (let i = 0; i < o.length; i++) o[i] += m[i] * b[k];
  });
  return o;
}
/* decal : écarts déjà trouvés entre le modèle et les points, ajoutés avant le calage ; poids : force d'une vue */
export function ajuster(M, C, vues, decal, poids = Math.min(1, CONFIANCE / vues.length)) {
  const K = M.K,
    Q = M.ex.length,
    B0 = surPoints(M.pos, C),
    N = M.pos.length,
    LI = [],
    LE = [],
    RB = vues.map((v) => biaisVue(C, v.lacet || 0));
  if (decal) for (let i = 0; i < NL * 3; i++) B0[i] += decal[i];
  for (let k = 0; k < K; k++) LI.push(surPoints(M.id, C, k * N).map((x) => x * M.idS[k]));
  for (let k = 0; k < Q; k++) LE.push(surPoints(M.exp, C, k * N).map((x) => x * M.exS[k]));
  const c = new Array(K).fill(0),
    e = new Array(Q).fill(0),
    cam = vues.map((v) => {
      const h = Math.hypot(v.p[10 * 3] - v.p[152 * 3], v.p[10 * 3 + 1] - v.p[152 * 3 + 1]),
        l = (v.lacet || 0) / 57.3;
      return { R: rotv(0, l, 0), s: h / 18.5, D: 45, x: v.p[4 * 3], y: (v.p[10 * 3 + 1] + v.p[152 * 3 + 1]) / 2 };
    }),
    nv = vues.length,
    FA = vues.map((v) => facons(C, v.lacet || 0)),
    ND = FA[0].length,
    TV = 7 + ND /* inconnues d'une vue : caméra, puis défauts du repère */,
    n = K + Q + nv * TV,
    P = new Float64Array(NL * 3),
    sig = 0.1;
  cam.forEach((q) => (q.b = new Array(ND).fill(0)));
  let err = 0;
  for (let it = 0; it < 14; it++) {
    P.set(B0);
    for (let k = 0; k < K; k++) if (c[k]) for (let i = 0; i < NL * 3; i++) P[i] += c[k] * LI[k][i];
    for (let k = 0; k < Q; k++) if (e[k]) for (let i = 0; i < NL * 3; i++) P[i] += e[k] * LE[k][i];
    const H = new Float64Array(n * n),
      G = new Float64Array(n),
      J = new Float64Array(n);
    err = 0;
    let nb = 0;
    vues.forEach((v, w) => {
      const q = cam[w],
        R = q.R,
        sd = C.angles ? 0 : Math.sin((v.lacet || 0) / 57.3),
        fa = FA[w],
        defaut = defautLu(fa, q.b),
        o0 = K + Q + w * TV,
        /* seules les inconnues de cette vue changent : le reste de la ligne est nul */
        actifs = [...Array(K + Q + TV).keys()].map((k) => (k < K + Q ? k : o0 + k - K - Q)),
        { biais, conf } = RB[w];
      for (let i = 0; i < NL; i++) {
        if (PLIS.has(i)) continue;
        const vis = cl(1 - sd * (B0[i * 3] / 7) * 1.6, 0.05, 1.2) * conf[i],
          X = P[i * 3] - O[0],
          Y = P[i * 3 + 1] - O[1],
          Z = P[i * 3 + 2] - O[2],
          a = R[0] * X + R[1] * Y + R[2] * Z,
          b = R[3] * X + R[4] * Y + R[5] * Z,
          z = R[6] * X + R[7] * Y + R[8] * Z,
          f = q.D / (q.D - z),
          S = q.s * f,
          g = 1 / (q.D - z),
          bx = (biais[i * 2] + defaut[i * 2]) / 1000,
          by = (biais[i * 2 + 1] + defaut[i * 2 + 1]) / 1000;
        const rx = (v.p[i * 3] - (S * a + q.x)) / q.s - bx,
          ry = -(v.p[i * 3 + 1] - (-S * b + q.y)) / q.s - by,
          m = Math.hypot(rx, ry),
          W = (poids * (vis * vis)) / (sig * sig) / (1 + (m / 0.35) ** 2);
        err += Math.hypot(rx, ry);
        nb++;
        for (let ax = 0; ax < 2; ax++) {
          const h = ax ? b : a,
            res = ax ? ry : rx;
          J.fill(0); /* dérivées en cm image */
          const L = (D, k) => {
            const dx = D[k],
              dy = D[k + 1],
              dz = D[k + 2],
              da = ax ? R[3] * dx + R[4] * dy + R[5] * dz : R[0] * dx + R[1] * dy + R[2] * dz,
              dc = R[6] * dx + R[7] * dy + R[8] * dz;
            return f * (da + h * dc * g);
          };
          for (let k = 0; k < K; k++) J[k] = L(LI[k], i * 3);
          for (let k = 0; k < Q; k++) J[K + k] = L(LE[k], i * 3);
          /* rotation infinitésimale (w × p) */
          const rt = [
            [0, -z, b],
            [z, 0, -a],
            [-b, a, 0],
          ];
          for (let k = 0; k < 3; k++) {
            const t = rt[k];
            J[o0 + k] = f * (t[ax] + h * t[2] * g);
          }
          J[o0 + 3] = f * h;
          J[o0 + 4 + ax] = 1;
          for (let k = 0; k < ND; k++) J[o0 + 7 + k] = fa[k][i * 2 + ax] / 1000;
          J[o0 + 6] = -h * f * z * g; /* ln s ; translation ; ln D */
          for (let u = 0; u < actifs.length; u++) {
            const r = actifs[u],
              jr = J[r] * W;
            if (!jr) continue;
            G[r] += jr * res;
            for (let t = u; t < actifs.length; t++) H[r * n + actifs[t]] += jr * J[actifs[t]];
          }
        }
      }
      for (let k = 0; k < ND; k++) {
        const p = o0 + 7 + k;
        H[p * n + p] += RETENUE_DEFAUT;
        G[p] -= RETENUE_DEFAUT * q.b[k];
      }
      H[(o0 + 6) * n + o0 + 6] += 1 / 0.12;
      G[o0 + 6] += (Math.log(48) - Math.log(q.D)) / 0.12;
    });
    for (let r = 0; r < n; r++) for (let k = 0; k < r; k++) H[r * n + k] = H[k * n + r];
    for (let k = 0; k < K; k++) {
      H[k * n + k] += 1.6;
      G[k] -= 1.6 * c[k];
    }
    for (let k = 0; k < Q; k++) {
      const p = K + k,
        w = 14;
      H[p * n + p] += w;
      G[p] -= w * e[k];
    }
    const d = resoudre(H, G, n);
    for (let k = 0; k < K; k++) c[k] = cl(c[k] + d[k], -3, 3);
    for (let k = 0; k < Q; k++) e[k] = cl(e[k] + d[K + k], 0, 1);
    cam.forEach((q, w) => {
      const o = K + Q + w * TV;
      q.b = q.b.map((x, k) => x + d[o + 7 + k]);
      q.R = mul(rotv(d[o], d[o + 1], d[o + 2]), q.R);
      q.s *= Math.exp(cl(d[o + 3], -0.3, 0.3));
      q.x += d[o + 4] * q.s;
      q.y -= d[o + 5] * q.s;
      q.D = cl(q.D * Math.exp(cl(d[o + 6], -0.3, 0.3)), 24, 200);
    });
    err /= nb;
  }
  cam.forEach((q, w) => (q.defaut = defautLu(FA[w], q.b)));
  return { c, e, cam, err };
}
/* interpolation lisse (noyau |r|) */
export function lisse(X, n, F, m, lis) {
  const w = n + m,
    A = new Float64Array(n * w);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++)
      A[i * w + j] =
        -Math.hypot(X[i * 3] - X[j * 3], X[i * 3 + 1] - X[j * 3 + 1], X[i * 3 + 2] - X[j * 3 + 2]) +
        (i === j ? (lis.length ? lis[i] : lis) : 0);
    for (let k = 0; k < m; k++) A[i * w + n + k] = F[i * m + k];
  }
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let q = i + 1; q < n; q++) if (Math.abs(A[q * w + i]) > Math.abs(A[p * w + i])) p = q;
    if (p !== i)
      for (let c = i; c < w; c++) {
        const v = A[i * w + c];
        A[i * w + c] = A[p * w + c];
        A[p * w + c] = v;
      }
    const d = 1 / A[i * w + i];
    for (let q = i + 1; q < n; q++) {
      const f = A[q * w + i] * d;
      if (f) for (let c = i + 1; c < w; c++) A[q * w + c] -= f * A[i * w + c];
    }
  }
  const O = new Float64Array(n * m);
  for (let k = 0; k < m; k++)
    for (let i = n - 1; i >= 0; i--) {
      let v = A[i * w + n + k];
      for (let j = i + 1; j < n; j++) v -= A[i * w + j] * O[j * m + k];
      O[i * m + k] = v / A[i * w + i];
    }
  return (x, y, z, o) => {
    for (let k = 0; k < m; k++) o[k] = 0;
    for (let j = 0; j < n; j++) {
      const r = -Math.hypot(x - X[j * 3], y - X[j * 3 + 1], z - X[j * 3 + 2]);
      for (let k = 0; k < m; k++) o[k] += r * O[j * m + k];
    }
    return o;
  };
}
/* Écart qui reste entre le modèle et les points de la vue de face, ramené en cm dans le repère de la tête. */
export function modeler(M, C, F, vues, force = 0.85) {
  const f0 = Math.max(
      0,
      vues.findIndex((v) => Math.abs(v.lacet || 0) < 12),
    ),
    v = vues[f0],
    q = F.cam[f0],
    garde = M.ex.map((n, k) => (/brow/.test(n) ? F.e[k] : /Smile|jaw|Close|Pucker/.test(n) ? 0 : F.e[k] * 0.6)),
    PE = forme(M, F.c, F.e),
    P = forme(M, F.c, garde),
    L = surPoints(PE, C),
    o = [0, 0, 0],
    R = q.R;
  /* ancres : arrière du crâne, cou, oreilles : ne bougent pas */
  const an = [];
  for (let i = 0; i < M.n; i += 97) {
    const p = M.pos;
    if (p[i * 3 + 2] < 1 || p[i * 3 + 1] < -9 || p[i * 3 + 1] > 11) an.push(i);
  }
  const pts = [];
  for (let i = 0; i < NL; i++) if (!PLIS.has(i)) pts.push(i);
  const n = pts.length + an.length,
    X = new Float32Array(n * 3),
    D = new Float32Array(n * 3),
    li = new Float32Array(n).fill(0.05);
  pts.forEach((i, k) => {
    projeter(q, L[i * 3], L[i * 3 + 1], L[i * 3 + 2], o);
    const w = (q.s * q.D) / (q.D - o[2]);
    let a = (v.p[i * 3] - o[0]) / w - C.biais[i * 2] / 1000,
      b = -(v.p[i * 3 + 1] - o[1]) / w - C.biais[i * 2 + 1] / 1000;
    const l = Math.hypot(a, b),
      g = force * (l > 0.7 ? 0.7 / l : 1);
    a *= g;
    b *= g;
    for (let d = 0; d < 3; d++) {
      X[k * 3 + d] = L[i * 3 + d];
      D[k * 3 + d] = R[d] * a + R[3 + d] * b;
    }
    li[k] = 0.1 / cl(C.conf[i], 0.3, 2.5);
  });
  an.forEach((i, k) => {
    k += pts.length;
    for (let d = 0; d < 3; d++) X[k * 3 + d] = PE[i * 3 + d];
  });
  const f = lisse(X, n, D, 3, li),
    E = new Float32Array(PE),
    c = {};
  for (let i = 0; i < M.n; i++) {
    const s = M.src[i],
      k = c[s];
    if (k === undefined) {
      f(PE[i * 3], PE[i * 3 + 1], PE[i * 3 + 2], o);
      c[s] = [o[0], o[1], o[2]];
    }
    for (let d = 0; d < 3; d++) {
      P[i * 3 + d] += c[s][d];
      E[i * 3 + d] += c[s][d];
    }
  }
  return { pos: P, posPhoto: E };
}
/* Expression retirée : le visage du jeu est au repos, seuls les sourcils gardent leur place. */
const repos = (M, e) => M.ex.map((n, k) => (/brow/.test(n) ? e[k] : /Smile|jaw|Close|Pucker/.test(n) ? 0 : e[k] * 0.6));
/* Étend en douceur à toute la tête le déplacement D (cm) de quelques points X, avec leur souplesse li. L'arrière du crâne et
   le cou ne bougent pas. pos : tête au repos ; posPhoto : avec l'expression de la photo. */
function etendre(M, c, e, X, D, li, galbe = []) {
  const PE = forme(M, c, e),
    P = forme(M, c, repos(M, e)),
    x = [...X],
    d = [...D],
    l = [...li],
    o = [0, 0, 0],
    faits = {};
  for (const p of galbe) {
    x.push(PE[p.i * 3], PE[p.i * 3 + 1], PE[p.i * 3 + 2]);
    d.push(...p.d);
    l.push(souplesse(p));
  }
  const tenu = (i) => galbe.every((p) => Math.hypot(...[0, 1, 2].map((k) => PE[i * 3 + k] - PE[p.i * 3 + k])) > SCAN_GALBE.LIBRE);
  for (let i = 0; i < M.n; i += 97) {
    const y = M.pos[i * 3 + 1];
    if (M.pos[i * 3 + 2] >= 1 && y >= -9 && y <= 11) continue;
    /* le cou reste toujours tenu : il se raccorde au corps */
    if (y >= -9 && !tenu(i)) continue;
    x.push(PE[i * 3], PE[i * 3 + 1], PE[i * 3 + 2]);
    d.push(0, 0, 0);
    l.push(0.05);
  }
  const f = lisse(Float32Array.from(x), l.length, Float32Array.from(d), 3, Float32Array.from(l));
  const E = new Float32Array(PE);
  for (let i = 0; i < M.n; i++) {
    const s = M.src[i];
    if (!faits[s]) {
      f(PE[i * 3], PE[i * 3 + 1], PE[i * 3 + 2], o);
      faits[s] = [...o];
    }
    for (let k = 0; k < 3; k++) {
      P[i * 3 + k] += faits[s][k];
      E[i * 3 + k] += faits[s][k];
    }
  }
  return { pos: P, posPhoto: E };
}
/* Tête à partir des écarts des 468 points du repère. */
export function poserEcarts(M, C, c, e, ecarts, galbe = []) {
  const L = surPoints(forme(M, c, e), C),
    X = [],
    D = [],
    li = [];
  for (let i = 0; i < NL; i++) {
    if (PLIS.has(i)) continue;
    X.push(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]);
    D.push(ecarts[i * 3], ecarts[i * 3 + 1], ecarts[i * 3 + 2]);
    li.push(0.1 / cl(C.conf[i], 0.3, 2.5));
  }
  return etendre(M, c, e, X, D, li, galbe);
}
/* Forme tirée de plusieurs vues : modèle, puis écarts des points du repère. Les vues très tournées ne servent qu'à la peau :
   le repère s'y trompe de plus d'un demi-centimètre. */
export function reconstruire(M, C, vues) {
  const rangs = vuesDeForme(vues);
  const V = rangs.map((k) => vues[k]);
  let F = null;
  let ecarts = null;
  let L = null;
  for (let t = 0; t < TOURS; t++) {
    F = ajuster(M, C, V, ecarts);
    L = surPoints(forme(M, F.c, F.e), C);
    if (ecarts) for (let i = 0; i < L.length; i++) L[i] += ecarts[i];
    ecarts = ecartsVues(L, C, F.cam, V, O, ecarts);
  }
  let G = poserEcarts(M, C, F.c, F.e, ecarts);
  const P = surPoints(G.posPhoto, C);
  const cam = vues.map((v, k) => {
    const r = rangs.indexOf(k);
    if (r >= 0) return F.cam[r];
    const q = cameraVue(C, P, v, F.cam[0]);
    return Math.abs(v.lacet || 0) > SCAN_GALBE.PROFIL ? cadrerProfil(M, G.posPhoto, v, q) : q;
  });
  /* le contour de la tête, lu dans toutes les vues : crâne, tempes, joues */
  const base = forme(M, F.c, F.e);
  let galbe = [];
  for (let t = 0; t < SCAN_GALBE.TOURS; t++) {
    galbe = lireGalbe(M, G.posPhoto, base, vues, cam);
    if (!galbe.length) break;
    G = poserEcarts(M, C, F.c, F.e, ecarts, galbe);
  }
  const oreilles = lireOreilles(M, G.posPhoto, V, F.cam);
  poserOreilles(M, G.pos, oreilles);
  poserOreilles(M, G.posPhoto, oreilles);
  const voit = vues.some((v) => v.masques);
  const lisiere = voit ? lireLisiere(M, G.posPhoto, normales(M, G.posPhoto, M.peau), vues, cam, 'm') : null;
  const fondu = voit ? fonduLu(M, G.posPhoto, normales(M, G.posPhoto, M.peau), vues, cam) : null;
  return { F: { ...F, cam }, ecarts, G, oreilles, galbe, lisiere, fondu };
}
/* Caméra d'une vue qui n'a pas servi à la forme, calée sur la tête déjà trouvée. */
function cameraVue(C, P, v, modele) {
  const h = Math.hypot(v.p[10 * 3] - v.p[152 * 3], v.p[10 * 3 + 1] - v.p[152 * 3 + 1]);
  const { conf } = biaisVue(C, v.lacet || 0);
  const pts = [];
  let q = {
    R: rotv(0, (v.lacet || 0) / 57.3, 0),
    s: h / 18.5,
    D: modele.D,
    x: v.p[4 * 3],
    y: (v.p[10 * 3 + 1] + v.p[152 * 3 + 1]) / 2,
  };
  for (let tour = 0; tour < 3; tour++) {
    pts.length = 0;
    for (let i = 0; i < NL; i++)
      if (!PLIS.has(i)) pts.push([[P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], ...pointVrai(C, v, i, q.s), conf[i] ** 2]);
    q = recaler(q, pts);
  }
  return q;
}
/* Normales, sommets dédoublés recollés. */
export function normales(M, pos, idx) {
  const N = new Float32Array(26800 * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3],
      u0 = pos[b] - pos[a],
      u1 = pos[b + 1] - pos[a + 1],
      u2 = pos[b + 2] - pos[a + 2],
      v0 = pos[c] - pos[a],
      v1 = pos[c + 1] - pos[a + 1],
      v2 = pos[c + 2] - pos[a + 2],
      x = u1 * v2 - u2 * v1,
      y = u2 * v0 - u0 * v2,
      z = u0 * v1 - u1 * v0;
    for (const q of [a, b, c]) {
      const s = M.src[q / 3] * 3;
      N[s] += x;
      N[s + 1] += y;
      N[s + 2] += z;
    }
  }
  const o = new Float32Array(pos.length);
  for (let i = 0; i < M.n; i++) {
    const s = M.src[i] * 3,
      l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1;
    o[i * 3] = N[s] / l;
    o[i * 3 + 1] = N[s + 1] / l;
    o[i * 3 + 2] = N[s + 2] / l;
  }
  return o;
}
/* Flou rapide (moyennes glissantes, 2 passes) sur un plan flottant à m composantes. */
function flou(a, W, H, m, r) {
  r = Math.max(1, Math.round(r));
  let b = new Float32Array(a.length);
  for (let p = 0; p < 2; p++) {
    for (let y = 0; y < H; y++)
      for (let k = 0; k < m; k++) {
        let s = 0;
        const o = y * W * m + k;
        for (let x = -r; x <= r; x++) s += a[o + cl(x, 0, W - 1) * m];
        for (let x = 0; x < W; x++) {
          b[o + x * m] = s / (2 * r + 1);
          s += a[o + Math.min(W - 1, x + r + 1) * m] - a[o + Math.max(0, x - r) * m];
        }
      }
    for (let x = 0; x < W; x++)
      for (let k = 0; k < m; k++) {
        let s = 0;
        const o = x * m + k,
          q = W * m;
        for (let y = -r; y <= r; y++) s += b[o + cl(y, 0, H - 1) * q];
        for (let y = 0; y < H; y++) {
          a[o + y * q] = s / (2 * r + 1);
          s += b[o + Math.min(H - 1, y + r + 1) * q] - b[o + Math.max(0, y - r) * q];
        }
      }
  }
  return a;
}
const lin = (x) => Math.pow(x / 255, 2.2),
  srgb = (x) => 255 * Math.pow(cl(x, 0, 1), 1 / 2.2);
/* Peau dépliée. base : ImageData S×S de la peau de référence dans le même patron. */
export function peindre(M, C, F, G, vues, base) {
  const S = base.width,
    uv = M.uv,
    idx = M.peau,
    pos = G.posPhoto,
    nb = S * S,
    N = normales(M, pos, idx),
    q0 = [0, 0, 0],
    nv = M.n;
  /* position à l'image de chaque sommet, écart local compris, et orientation vers l'objectif */
  const VV = vues.map((v, k) => {
    const q = F.cam[k],
      c = new Float32Array(nv * 3),
      R = q.R;
    for (let i = 0; i < nv; i++) {
      projeter(q, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], q0);
      c[i * 3] = q0[0];
      c[i * 3 + 1] = q0[1];
      const a = pos[i * 3] - O[0],
        b = pos[i * 3 + 1] - O[1],
        d = pos[i * 3 + 2] - O[2],
        X = R[0] * a + R[1] * b + R[2] * d,
        Y = R[3] * a + R[4] * b + R[5] * d,
        Z = q.D - q0[2],
        l = Math.hypot(X, Y, Z),
        nx = R[0] * N[i * 3] + R[1] * N[i * 3 + 1] + R[2] * N[i * 3 + 2],
        ny = R[3] * N[i * 3] + R[4] * N[i * 3 + 1] + R[5] * N[i * 3 + 2],
        nz = R[6] * N[i * 3] + R[7] * N[i * 3 + 1] + R[8] * N[i * 3 + 2];
      c[i * 3 + 2] = (-X * nx - Y * ny + Z * nz) / l;
    }
    {
      /* écart résiduel des points, biais du repère retiré : les vues doivent se superposer au pixel près */
      const n = NL,
        X = new Float32Array(n * 3),
        D = new Float32Array(n * 2),
        L = surPoints(pos, C);
      for (let i = 0; i < n; i++) {
        projeter(q, L[i * 3], L[i * 3 + 1], L[i * 3 + 2], q0);
        for (let d = 0; d < 3; d++) X[i * 3 + d] = L[i * 3 + d];
        const [x, y] = pointVrai(C, v, i, q.s, q.defaut);
        D[i * 2] = x - q0[0];
        D[i * 2 + 1] = y - q0[1];
      }
      const f = lisse(X, n, D, 2, 0.1);
      for (let i = 0; i < nv; i++) {
        if (c[i * 3 + 2] < 0) continue;
        f(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], q0);
        c[i * 3] += q0[0];
        c[i * 3 + 1] += q0[1];
      }
    }
    return c;
  });
  /* cache-profondeur grossier : ce que le nez ou l'oreille masque n'est pas peint */
  const Zb = vues.map((v, k) => {
    const q = F.cam[k],
      W = Math.ceil(v.img.width / 4),
      H = Math.ceil(v.img.height / 4),
      z = new Float32Array(W * H).fill(-1e9),
      c = VV[k];
    for (let t = 0; t < idx.length; t += 3) {
      const T = [idx[t], idx[t + 1], idx[t + 2]];
      if (T.some((i) => c[i * 3 + 2] < -0.2)) continue;
      const p = T.map((i) => {
          projeter(q, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], q0);
          return [c[i * 3] / 4, c[i * 3 + 1] / 4, q0[2]];
        }),
        d = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
      if (Math.abs(d) < 1e-6) continue;
      for (
        let y = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1])));
        y <= Math.min(H - 1, Math.max(p[0][1], p[1][1], p[2][1]));
        y++
      )
        for (
          let x = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0])));
          x <= Math.min(W - 1, Math.max(p[0][0], p[1][0], p[2][0]));
          x++
        ) {
          const a = ((x + 0.5 - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (y + 0.5 - p[0][1])) / d,
            b = ((p[1][0] - p[0][0]) * (y + 0.5 - p[0][1]) - (x + 0.5 - p[0][0]) * (p[1][1] - p[0][1])) / d,
            u = 1 - a - b;
          if (u < -0.1 || a < -0.1 || b < -0.1) continue;
          const e = u * p[0][2] + a * p[1][2] + b * p[2][2],
            o = y * W + x;
          if (e > z[o]) z[o] = e;
        }
    }
    return { z, W, H };
  });
  const gains = gainsVues(vues, VV, new Set(idx)),
    deFace = rangFace(vues);
  const col = new Float32Array(nb * 3),
    doux = new Float32Array(vues.length > 1 ? nb * 3 : 0),
    wt = new Float32Array(nb),
    nor = new Float32Array(nb * 3),
    peint = new Uint8Array(nb),
    pp = new Float32Array(nb * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const T = [idx[t], idx[t + 1], idx[t + 2]],
      p = T.map((i) => [uv[i * 2] * S, (1 - uv[i * 2 + 1]) * S]),
      d = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (Math.abs(d) < 1e-7) continue;
    const mg = 1.3 / Math.sqrt(Math.abs(d));
    const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]) - 1)),
      x1 = Math.min(S - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]) + 1)),
      y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]) - 1)),
      y1 = Math.min(S - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1]) + 1));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const a = ((x + 0.5 - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (y + 0.5 - p[0][1])) / d,
          b = ((p[1][0] - p[0][0]) * (y + 0.5 - p[0][1]) - (x + 0.5 - p[0][0]) * (p[1][1] - p[0][1])) / d,
          u = 1 - a - b;
        if (u < -mg || a < -mg || b < -mg) continue;
        const o = y * S + x;
        if (peint[o] && (u < 0 || a < 0 || b < 0)) continue;
        const X = [0, 0, 0];
        for (let k = 0; k < 3; k++) {
          X[k] = u * pos[T[0] * 3 + k] + a * pos[T[1] * 3 + k] + b * pos[T[2] * 3 + k];
          nor[o * 3 + k] = u * N[T[0] * 3 + k] + a * N[T[1] * 3 + k] + b * N[T[2] * 3 + k];
          pp[o * 3 + k] = X[k];
        }
        peint[o] = 1;
        let sw = 0,
          sp = 0,
          dr = 0,
          dg = 0,
          db = 0,
          r = 0,
          g = 0,
          bl = 0;
        VV.forEach((c, k) => {
          const f = u * c[T[0] * 3 + 2] + a * c[T[1] * 3 + 2] + b * c[T[2] * 3 + 2];
          if (f < 0.15) return;
          const im = vues[k].img,
            fx = u * c[T[0] * 3] + a * c[T[1] * 3] + b * c[T[2] * 3] - 0.5,
            fy = u * c[T[0] * 3 + 1] + a * c[T[1] * 3 + 1] + b * c[T[2] * 3 + 1] - 0.5;
          if (fx < 1 || fy < 1 || fx > im.width - 2 || fy > im.height - 2) return;
          projeter(F.cam[k], X[0], X[1], X[2], q0);
          const zb = Zb[k],
            zz = zb.z[Math.min(zb.H - 1, (fy / 4) | 0) * zb.W + Math.min(zb.W - 1, (fx / 4) | 0)];
          if (zz > q0[2] + 0.55) return;
          const ix = fx | 0,
            iy = fy | 0,
            ax = fx - ix,
            ay = fy - iy,
            e = (iy * im.width + ix) * 4,
            h = e + im.width * 4,
            I = im.data,
            gv = gains[k],
            w = partVue(f, k === deFace) + 1e-6,
            L = (j) =>
              (I[e + j] * (1 - ax) + I[e + 4 + j] * ax) * (1 - ay) + (I[h + j] * (1 - ax) + I[h + 4 + j] * ax) * ay;
          const large = Math.pow(ss(0.12, 0.85, f), 1.6) + 1e-3,
            cr = gv[0] * lin(L(0)),
            cv = gv[1] * lin(L(1)),
            cb = gv[2] * lin(L(2));
          sw += large;
          sp += w;
          r += w * cr;
          g += w * cv;
          bl += w * cb;
          dr += large * cr;
          dg += large * cv;
          db += large * cb;
        });
        if (sw) {
          col[o * 3] = r / sp;
          col[o * 3 + 1] = g / sp;
          col[o * 3 + 2] = bl / sp;
          if (doux.length) {
            doux[o * 3] = dr / sw;
            doux[o * 3 + 1] = dg / sw;
            doux[o * 3 + 2] = db / sw;
          }
          wt[o] = cl(sw, 0, 1);
        }
      }
  }
  if (doux.length) fondreVues(col, doux, wt, S, flou);
  return { S, col, wt, nor, pp, N };
}
/* Finition : lumière de la pièce retirée, raccord avec la peau de référence, barbe prolongée, cheveux séparés.
   fond : ImageData S×S, peau neutre en rapport à la teinte ; zones : ImageData S×S, R creux, V barbe, B cheveux. opt.cheveux : teinte lue ou null */
/* Clarté, par rapport à la peau, où l'on voit des cheveux pleins puis la peau nue. À la lisière les cheveux sont
   clairsemés : avec 0,44 le front était lu un centimètre trop haut. */
const LISIERE = SCAN_LISIERE;
export function finir(M, C, P, fond, zones, opt = {}) {
  const { S, col, wt, nor, pp } = P,
    nb = S * S,
    D = fond.data,
    Zo = zones.data,
    BASE = new Float32Array(256).map((_, i) => lin(i) * 1.6), // peau de référence : 256 valeurs suffisent, pas une image entière
    base = (o, k) => BASE[D[o * 4 + k]];
  const med = (a) => {
      a.sort((x, y) => x - y);
      return a.length ? a[a.length >> 1] : 0;
    },
    px = (i) => {
      let u = 0,
        v = 0;
      for (let k = 0; k < 3; k++) {
        const t = C.tri[i * 3 + k],
          w = C.poids[i * 3 + k] / 1000;
        u += M.uv[t * 2] * w;
        v += M.uv[t * 2 + 1] * w;
      }
      return [u * S, (1 - v) * S];
    },
    r = Math.round(S * 0.012),
    ech = (L) =>
      [0, 1, 2].map((k) =>
        med(
          L.flatMap((i) => {
            const [x, y] = px(i),
              a = [];
            for (let j = -r; j <= r; j += 2)
              for (let h = -r; h <= r; h += 2) {
                const o = Math.round(y + j) * S + Math.round(x + h);
                if (wt[o] > 0.2) a.push(col[o * 3 + k]);
              }
            return a;
          }),
        ),
      ),
    Y3 = (T, o) => T[o] * 0.3 + T[o + 1] * 0.59 + T[o + 2] * 0.11;
  const ton = ech([50, 280, 117, 346, 205, 425, 151, 9, 101, 330]),
    lt = Y3(ton, 0),
    ch = opt.cheveux ? opt.cheveux.map(lin) : null,
    lc = ch ? Y3(ch, 0) : 0,
    g = S >> 2,
    xc = 0.36 * g,
    sud = (x, y) => (y * 4 + 2) * S + x * 4 + 2;
  const bil = (A, x, y, m, k) => {
    const fx = cl(x / 4 - 0.5, 0, g - 1.01),
      fy = cl(y / 4 - 0.5, 0, g - 1.01),
      i = fy | 0,
      j = fx | 0,
      a = fx - j,
      b = fy - i,
      q = i * g + j;
    return (
      (A[q * m + k] * (1 - a) + A[(q + 1) * m + k] * a) * (1 - b) +
      (A[(q + g) * m + k] * (1 - a) + A[(q + g + 1) * m + k] * a) * b
    );
  };
  /* teintes moyennes locales */
  const loc = new Float32Array(g * g * 3),
    vu = new Float32Array(g * g);
  for (let y = 0; y < g; y++)
    for (let x = 0; x < g; x++) {
      let n = 0;
      const i = y * g + x;
      for (let j = 0; j < 4; j++)
        for (let h = 0; h < 4; h++) {
          const o = (y * 4 + j) * S + x * 4 + h;
          if (wt[o] > 0) {
            n++;
            vu[i] += wt[o] / 16;
            for (let k = 0; k < 3; k++) loc[i * 3 + k] += col[o * 3 + k];
          }
        }
      if (n) for (let k = 0; k < 3; k++) loc[i * 3 + k] /= n;
    }
  /* cheveux : ce que la photo montre au-dessus des sourcils, complété par l'implantation habituelle */
  const ha = new Float32Array(g * g);
  for (let y = 0; y < g; y++)
    for (let x = 0; x < g; x++) {
      const i = y * g + x,
        o = sud(x, y),
        b0 = Zo[o * 4 + 2] / 255;
      ha[i] = b0;
      if (!ch || x > 0.72 * g) continue;
      const X = pp[o * 3],
        Y = pp[o * 3 + 1],
        Z = pp[o * 3 + 2],
        av = ss(0.04, 0.22, vu[i]) * ss(5.6, 6.4, Y + 0.25 * Math.max(0, Math.abs(X) - 4.5));
      if (!av) continue;
      /* l'ombre garde la couleur de la peau : on compare la clarté et la saturation */ let h;
      if (lc < lt * 0.75) {
        const l = Y3(loc, i * 3) / lt;
        h = 1 - ss(lc / lt + LISIERE.plein, (lc / lt) * 0.5 + LISIERE.nu, l);
      } else {
        let a = 0,
          b = 0;
        for (let k = 0; k < 3; k++) {
          const u = Math.log(ch[k] / ton[k]);
          a += Math.log(loc[i * 3 + k] / ton[k] + 1e-3) * u;
          b += u * u;
        }
        if (b < 0.05) continue;
        h = ss(0.3, 0.75, a / b);
      }
      ha[i] = b0 * (1 - av) + h * av;
    }
  /* cheveux longs : la photo mêle front et mèches ; on garde l'implantation habituelle, rendue symétrique */
  if (opt.femme && ch) {
    const c = ha.slice();
    for (let y = 0; y < g; y++)
      for (let x = 0; x < 0.72 * g; x++) {
        const i = y * g + x,
          o = sud(x, y),
          j = Math.round(2 * xc - x - 1),
          b0 = Zo[o * 4 + 2] / 255,
          m = j >= 0 ? Math.min(c[i], c[y * g + j]) : c[i];
        ha[i] = Math.max(b0, pp[o * 3 + 1] > 8.4 ? m * 0.9 : 0);
      }
    flou(ha, g, g, 1, (S / 1024) * 3);
  }
  flou(ha, g, g, 1, (S / 1024) * 1.6);
  if (ch) for (let i = 0; i < g * g; i++) ha[i] = ss(0.28, 0.72, ha[i]);
  else if (opt.chauve) ha.fill(0);
  /* zone de photo gardée */
  const m2 = new Float32Array(g * g),
    hl = ch ? flou(Float32Array.from(ha), g, g, 1, (S / 1024) * 3) : new Float32Array(g * g);
  for (let y = 0; y < g; y++)
    for (let x = 0; x < g; x++) {
      const i = y * g + x,
        o = sud(x, y);
      if (!wt[o] || x > 0.72 * g) continue;
      const Y = pp[o * 3 + 1],
        Z = pp[o * 3 + 2],
        X = Math.abs(pp[o * 3]);
      m2[i] =
        ss(0.02, 0.28, vu[i]) *
        ss(-9.4, -7.6, Y + Z * 0.18) *
        (ch ? 1 : 1 - ss(8.5, 11, Y)) *
        ss(0.8, 3.2, Z) *
        (1 - ss(6.6, 7.4, X) * ss(4.2, 3, Z)) *
        (1 - ss(0.04, 0.4, hl[i])) *
        ss(0.015 * g, 0.13 * g, y);
    }
  if (opt.femme && ch)
    for (let y = 0; y < g; y++)
      for (let x = 0; x < 0.72 * g; x++) {
        const i = y * g + x,
          o = sud(x, y),
          X = Math.abs(pp[o * 3]);
        if (!m2[i] || X < 4.2) continue;
        let a = 0,
          b = 0;
        for (let k = 0; k < 3; k++) {
          const u = Math.log(ch[k] / ton[k]);
          a += Math.log(loc[i * 3 + k] / ton[k] + 1e-3) * u;
          b += u * u;
        }
        if (b > 0.05) m2[i] *= 1 - ss(4.2, 5.2, X) * ss(0.28, 0.6, a / b);
      }
  {
    const e = flou(Float32Array.from(m2), g, g, 1, (S / 1024) * 3.5);
    for (let i = 0; i < g * g; i++) m2[i] = Math.min(m2[i], ss(0.5, 1, e[i]));
    flou(m2, g, g, 1, (S / 1024) * 2.5);
  }
  const low = (rad) => {
      const a = new Float32Array(g * g * 4);
      for (let i = 0; i < g * g; i++) {
        const w = m2[i];
        if (w <= 0.01) continue;
        for (let k = 0; k < 3; k++) a[i * 4 + k] = loc[i * 3 + k] * w;
        a[i * 4 + 3] = w;
      }
      return flou(a, g, g, 4, rad);
    },
    A = low((S / 1024) * 11);
  /* éclairage de la pièce : 9 fonctions douces de l'orientation, robuste (la barbe et les reflets pèsent peu) */
  const nf = 9,
    fn = (x, y, z) => [1, x, y, z, x * y, y * z, 3 * z * z - 1, x * z, x * x - y * y];
  let L = null;
  for (let it = 0; it < 3; it++) {
    const H = new Float64Array(nf * nf),
      R = [0, 1, 2].map(() => new Float64Array(nf));
    for (let y = 0; y < g; y++)
      for (let x = 0; x < g; x++) {
        const i = y * g + x;
        if (m2[i] < 0.6) continue;
        const o = sud(x, y),
          l = Y3(A, i * 4) / A[i * 4 + 3] / lt,
          bb = 1 - (0.85 * Zo[o * 4 + 1]) / 255;
        if (l < 0.25 || l > 3) continue;
        const f = fn(nor[o * 3], nor[o * 3 + 1], nor[o * 3 + 2]);
        let w = bb;
        if (L) {
          let e = 0;
          for (let p = 0; p < nf; p++) e += L[1][p] * f[p];
          e = Math.log(A[i * 4 + 1] / A[i * 4 + 3] / ton[1]) - e;
          w *= 1 / (1 + (e / 0.18) ** 2);
        }
        for (let c = 0; c < 3; c++) {
          const v = Math.log(A[i * 4 + c] / A[i * 4 + 3] / ton[c] + 1e-3);
          for (let p = 0; p < nf; p++) {
            R[c][p] += w * f[p] * v;
            if (!c) for (let q = 0; q < nf; q++) H[p * nf + q] += w * f[p] * f[q];
          }
        }
      }
    for (let p = 0; p < nf; p++) H[p * nf + p] += (p ? 0.02 : 0.001) * H[0] + 1e-6;
    L = R.map((b) => resoudre(H.slice(), b, nf));
  }
  const fa = opt.lumiere ?? 0.9,
    lum = (o, k) => {
      const f = fn(nor[o * 3], nor[o * 3 + 1], nor[o * 3 + 2]);
      let v = 0;
      for (let p = 1; p < nf; p++) v += L[k][p] * f[p];
      return Math.exp(-fa * cl(v, -1.1, 1.1));
    };
  const B = new Float32Array(g * g * 3);
  for (let y = 0; y < g; y++)
    for (let x = 0; x < g; x++) {
      const i = y * g + x,
        o = sud(x, y);
      if (A[i * 4 + 3] > 0.02)
        for (let k = 0; k < 3; k++) B[i * 3 + k] = Math.log((A[i * 4 + k] / A[i * 4 + 3] / ton[k]) * lum(o, k) + 1e-3);
    }
  const A2 = low((S / 1024) * 3.5),
    B2 = new Float32Array(g * g * 4);
  for (let i = 0; i < g * g; i++) {
    const o = sud(i % g, (i / g) | 0),
      w = A2[i * 4 + 3];
    B2[i * 4 + 3] = w;
    for (let k = 0; k < 3; k++)
      B2[i * 4 + k] = w > 0.01 ? Math.log((A2[i * 4 + k] / w / ton[k]) * lum(o, k) + 1e-3) : B[i * 3 + k];
  }
  /* symétrie douce des grandes taches de lumière */
  const Sy = new Float32Array(g * g * 3);
  for (let y = 0; y < g; y++)
    for (let x = 0; x < 0.72 * g; x++) {
      const i = y * g + x,
        j = Math.round(2 * xc - x - 1);
      if (j < 0 || A[(y * g + j) * 4 + 3] < 0.1 || A[i * 4 + 3] < 0.1) continue;
      for (let k = 0; k < 3; k++) Sy[i * 3 + k] = (B[(y * g + j) * 3 + k] - B[i * 3 + k]) * 0.5 * (opt.sym ?? 0.8);
    }
  flou(Sy, g, g, 3, (S / 1024) * 6);
  /* raccord avec la peau de référence, au bord de la photo */
  const Rk = new Float32Array(g * g * 4);
  for (let i = 0; i < g * g; i++) {
    const y = (i / g) | 0,
      x = i % g,
      o = sud(x, y),
      w = m2[i] * (1 - m2[i]) * 4 * (A[i * 4 + 3] > 0.1 ? 1 : 0) * (1 - Zo[o * 4 + 1] / 300);
    if (w < 0.05) continue;
    for (let k = 0; k < 3; k++)
      Rk[i * 4 + k] = w * cl(B[i * 3 + k] + Sy[i * 3 + k] - Math.log(Math.max(0.05, base(o, k))), -0.45, 0.45);
    Rk[i * 4 + 3] = w;
  }
  flou(Rk, g, g, 4, (S / 1024) * 16);
  /* barbe : force lue sur le menton et la mâchoire, prolongée là où la photo ne voit pas */
  let bs = 0,
    bn = 0;
  const bc = [0, 0, 0];
  for (let i = 0; i < g * g; i++) {
    const o = sud(i % g, (i / g) | 0),
      z = Zo[o * 4 + 1] / 255;
    if (z < 0.8 || m2[i] < 0.6 || pp[o * 3 + 1] > -3.6) continue;
    bn++;
    for (let k = 0; k < 3; k++) bc[k] += B[i * 3 + k] + Sy[i * 3 + k];
  }
  if (bn) {
    for (let k = 0; k < 3; k++) bc[k] /= bn;
    bs = cl(-(bc[0] * 0.3 + bc[1] * 0.59 + bc[2] * 0.11) - 0.14, 0, 1);
    if (opt.femme) bs = 0;
  }
  const out = new Uint8ClampedArray(nb * 4),
    h1 = (x, y) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    },
    gn = opt.gain ? opt.gain(ton.map(srgb)) : [1, 1, 1],
    epaule = (x) => (x < SCAN_EPAULE ? x : SCAN_EPAULE + (1 - SCAN_EPAULE) * (1 - Math.exp(-(x - SCAN_EPAULE) / (1 - SCAN_EPAULE))));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const o = y * S + x,
        w = bil(m2, x, y, 1, 0) * (wt[o] ? 1 : 0),
        rw = bil(Rk, x, y, 4, 3),
        bz = (Zo[o * 4 + 1] / 255) * bs,
        gr = 0.45 + 0.75 * h1((x * 0.9) | 0, (y * 0.5) | 0) * (0.6 + 0.8 * h1(x >> 3, y >> 3));
      for (let k = 0; k < 3; k++) {
        let b =
          base(o, k) *
          Math.exp(rw > 1e-4 && x < 0.72 * S ? (bil(Rk, x, y, 4, k) / (rw + 0.02)) * ss(0.004 * S, 0.12 * S, y) : 0);
        if (bz) b *= Math.exp(((cl(bc[k], -0.8, 0) * bz) / Math.max(bs, 0.01)) * gr);
        {
          const am = bil(A, x, y, 4, 3),
            X = Math.abs(pp[o * 3]),
            Yy = pp[o * 3 + 1],
            q =
              ss(0.03, 0.14, am) *
              (1 - ss(4.5, 6, X)) *
              ss(-8, -6.5, Yy) *
              (1 - ss(4.5, 6, Yy)) *
              ss(0.25, 0.6, Zo[o * 4] / 255) *
              ss(6, 7.5, pp[o * 3 + 2]);
          if (q)
            b =
              b * (1 - q) +
              q *
                Math.exp(
                  bil(bil(A2, x, y, 4, 3) > 0.03 ? B2 : B, x, y, bil(A2, x, y, 4, 3) > 0.03 ? 4 : 3, k) +
                    bil(Sy, x, y, 3, k),
                ) *
                (0.93 + 0.14 * h1(x, y));
        }
        if (!w) b *= 0.25 + 0.75 * ss(0.05, 0.5, Zo[o * 4] / 255);
        let v = b;
        if (w) {
          const p = (col[o * 3 + k] / ton[k]) * lum(o, k) * Math.exp(bil(Sy, x, y, 3, k));
          v = p * w + b * (1 - w);
        }
        out[o * 4 + k] = srgb(epaule(v * ton[k] * gn[k]));
      }
      out[o * 4 + 3] = 255;
    }
  return { data: out, S, ton: ton.map((x, k) => srgb(x * gn[k])), gain: gn, dens: ha, g, barbe: bs };
}
/* Racines des cheveux : la peau foncée sous la coupe. t : teinte 0-255, k : force (0 rasé, 1 dense) */
export function racines(d, S, dens, g, t, k) {
  const c = t.map(lin);
  for (let y = 0; y < 0.725 * S; y++)
    for (let x = 0; x < S; x++) {
      const fx = cl(((x + 0.5) / S) * g - 0.5, 0, g - 1.01),
        fy = cl(((y + 0.5) / S) * g - 0.5, 0, g - 1.01),
        i = fy | 0,
        j = fx | 0,
        a = fx - j,
        b = fy - i,
        q = i * g + j,
        H = ((dens[q] * (1 - a) + dens[q + 1] * a) * (1 - b) + (dens[q + g] * (1 - a) + dens[q + g + 1] * a) * b) * k;
      if (H < 0.02) continue;
      const o = (y * S + x) * 4,
        s = Math.sin(x * 12.7 + y * 78.2) * 43758.5,
        r = Math.min(0.97, H * (0.86 + 0.28 * (s - Math.floor(s))));
      for (let e = 0; e < 3; e++) d[o + e] = srgb(lin(d[o + e]) * (1 - r) + c[e] * r);
    }
}
/* Œil dessiné, couleur lue sur la photo. Case carrée en bas à gauche du patron ; r : rayon de l'iris / 1,8 cm. */
export function couleurIris(v) {
  const c = [];
  for (const [a, b] of [
    [468, 469],
    [473, 474],
  ]) {
    const x = v.p[a * 3],
      y = v.p[a * 3 + 1],
      r = [1, 2, 3, 4].reduce((s, k) => s + Math.hypot(v.p[(a + k) * 3] - x, v.p[(a + k) * 3 + 1] - y), 0) / 4;
    for (let t = 0; t < 64; t++)
      for (const q of [0.55, 0.65, 0.75, 0.82]) {
        const an = (t / 64) * 6.283;
        if (Math.sin(an) < -0.35) continue;
        const X = Math.round(x + Math.cos(an) * r * q),
          Y = Math.round(y + Math.sin(an) * r * q),
          o = (Y * v.img.width + X) * 4;
        if (v.img.data[o + 3] !== undefined) c.push([v.img.data[o], v.img.data[o + 1], v.img.data[o + 2]]);
      }
  }
  if (!c.length) return null;
  const w = [];
  for (const [a, co] of [
    [468, [33, 133]],
    [473, [263, 362]],
  ])
    for (const q of co)
      for (const t of [0.62, 0.7]) {
        const X = Math.round(v.p[a * 3] * (1 - t) + v.p[q * 3] * t),
          Y = Math.round(v.p[a * 3 + 1] * (1 - t) + v.p[q * 3 + 1] * t),
          o = (Y * v.img.width + X) * 4;
        w.push([v.img.data[o], v.img.data[o + 1], v.img.data[o + 2]]);
      }
  w.sort((a, b) => Y0(b) - Y0(a));
  const bl = [0, 1, 2].map((k) => w.slice(0, 4).reduce((s, a) => s + a[k], 0) / 4),
    yb = Y0(bl),
    wb = bl.map((x) => cl(yb / x, 0.7, 1.5));
  c.sort((a, b) => Y0(a) - Y0(b));
  const d = c.slice((c.length * 0.25) | 0, (c.length * 0.75) | 0);
  return [0, 1, 2].map((k) => (d.reduce((s, a) => s + a[k], 0) / d.length) * wb[k]);
}
const Y0 = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
export function rayonIris(v, q) {
  let r = 0;
  for (const a of [468, 473])
    for (let k = 1; k < 5; k++)
      r += Math.hypot(v.p[(a + k) * 3] - v.p[a * 3], v.p[(a + k) * 3 + 1] - v.p[a * 3 + 1]) / 8;
  const f = q.D / (q.D - 4);
  return cl(r / (q.s * f), 0.52, 0.68);
}
export function dessinerOeil(n, iris, r) {
  const o = new Uint8ClampedArray(n * n * 4),
    R = r / 1.8,
    rnd = (a, s) => {
      const x = Math.sin(a * 12.9898 + s * 78.233) * 43758.5453;
      return x - Math.floor(x);
    },
    nz = (a, s, m) => {
      a = ((a / 6.28318 + 1) % 1) * m;
      const i = Math.floor(a),
        f = a - i,
        u = f * f * (3 - 2 * f);
      return rnd(i % m, s) * (1 - u) + rnd((i + 1) % m, s) * u;
    };
  let c = iris || [92, 68, 46];
  {
    const l = Y0(c),
      k = cl(l, 52, 120) / Math.max(l, 1);
    c = c.map((x) => cl((x - l) * 1.25 + l, 0, 255) * k * 1.12);
  }
  const c2 = [c[0] * 1.25 + 10, c[1] * 1.05 + 4, c[2] * 0.75];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const X = ((x + 0.5) / n) * 2 - 1,
        Y = ((y + 0.5) / n) * 2 - 1,
        d = Math.hypot(X, Y),
        a = Math.atan2(Y, X),
        i = (y * n + x) * 4,
        t = d / R; /* blanc de l'œil, veines légères, coins rosés */
      const vn = Math.pow(nz(a + d * 0.6, 3, 46), 6) * ss(0.45, 0.9, d) * 0.35,
        co = ss(0.45, 0.95, Math.abs(X));
      /* blanc cassé : un blanc pur brille comme une ampoule sous les projecteurs */
      let p = [196 - 6 * co, 186 - 26 * co - 60 * vn, 180 - 28 * co - 60 * vn];
      if (t < 1.12) {
        const fi = 0.72 + 0.5 * nz(a, 1, 90) * nz(a, 2, 37) + 0.18 * nz(a + t * 0.3, 5, 17),
          bd = 1 - 0.72 * ss(0.74, 1.02, t),
          ce = 1 - ss(0.34, 0.62, t),
          pu = ss(0.3, 0.35, t),
          q = [0, 1, 2].map((k) => (c[k] * (1 - ce) + c2[k] * ce) * fi * bd * pu + 5 * (1 - pu)),
          m = 1 - ss(0.94, 1.1, t);
        p = p.map((z, k) => z * (1 - m) + q[k] * m);
      }
      /* ombre portée de la paupière du haut */ const om = 1 - 0.42 * ss(-0.08, -0.42, Y);
      for (let k = 0; k < 3; k++) o[i + k] = p[k] * om;
      o[i + 3] = 255;
    }
  return o;
}
/* Yeux : seule la coque extérieure sert ; patron plan, case [0,.25]² en bas à gauche. */
export function yeux(M, pos) {
  const ix = [],
    uv = M.uv,
    E = [
      [21451, 22220],
      [23021, 23790],
    ];
  for (let t = 0; t < M.yeux.length; t += 3) {
    const s = M.src[M.yeux[t]];
    if (E.some((e) => s >= e[0] && s <= e[1])) {
      if (M.pos[M.yeux[t] * 3 + 2] > 8.3) ix.push(M.yeux[t], M.yeux[t + 1], M.yeux[t + 2]);
    }
  }
  const u = new Set(ix),
    c = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
  for (const i of u) {
    const e = c[M.pos[i * 3] > 0 ? 0 : 1];
    for (let k = 0; k < 2; k++) e[k] += M.pos[i * 3 + k];
    e[3]++;
  }
  for (const i of u) {
    const s = M.pos[i * 3] > 0 ? 1 : -1;
    uv[i * 2] = 0.125 + cl((M.pos[i * 3] - 3.09 * s) / 1.8, -1, 1) * 0.123;
    uv[i * 2 + 1] = 0.125 + cl((M.pos[i * 3 + 1] - 3.61) / 1.8, -1, 1) * 0.123;
  }
  return new Uint16Array(ix);
}
/* Couches de cheveux posées sur le crâne. d : densité (g×g), s : coupe {haut,cote,av,ar} en cm */
export function couchesCheveux(M, pos, N, d, g, s, NC, ix = M.peau) {
  const at = (i) => {
      const x = cl((M.uv[i * 2] * g) | 0, 0, g - 1),
        y = cl(((1 - M.uv[i * 2 + 1]) * g) | 0, 0, g - 1);
      return d[y * g + x];
    },
    lar = new Float32Array(g * g);
  lar.set(d);
  flou(lar, g, g, 1, (g / 256) * 5);
  const ae = (i) => {
    const x = cl((M.uv[i * 2] * g) | 0, 0, g - 1),
      y = cl(((1 - M.uv[i * 2 + 1]) * g) | 0, 0, g - 1);
    return lar[y * g + x];
  };
  const mp = new Map(),
    v = [],
    keep = [];
  for (let t = 0; t < ix.length; t += 3) {
    const q = [ix[t], ix[t + 1], ix[t + 2]];
    if (q.some((i) => M.uv[i * 2 + 1] < 0.28) || !q.some((i) => at(i) > 0.05 || ae(i) > 0.05)) continue;
    for (const i of q) {
      if (!mp.has(i)) {
        mp.set(i, v.length);
        v.push(i);
      }
      keep.push(mp.get(i));
    }
  }
  const n = v.length,
    p = new Float32Array(n * NC * 3),
    nn = new Float32Array(n * NC * 3),
    u = new Float32Array(n * NC * 2),
    h = new Float32Array(n * NC),
    src = new Uint32Array(n * NC),
    id = [];
  for (let l = 0; l < NC; l++) {
    const e = (l + 0.35) / (NC - 0.65),
      b = l * n;
    v.forEach((i, j) => {
      const X = pos[i * 3],
        Y = pos[i * 3 + 1],
        Z = pos[i * 3 + 2],
        top = ss(7.6, 11.4, Y - 0.22 * Math.abs(X)),
        bas = ss(-5, 4, Y),
        edge = 0.18 + 0.82 * ss(0.35, 0.98, ae(i)),
        L = (s.cote * (0.35 + 0.65 * bas) + (s.haut - s.cote) * top) * edge,
        o = (b + j) * 3,
        c = e * e * L,
        dir = [X * 0.1 * top, -(1 - top) * 0.7 - 0.1 * top, (s.av - s.ar) * top];
      for (let k = 0; k < 3; k++) {
        p[o + k] = pos[i * 3 + k] + N[i * 3 + k] * (L * e + 0.02) + dir[k] * c;
        nn[o + k] = N[i * 3 + k];
      }
      h[b + j] = e;
      src[b + j] = i;
      u[(b + j) * 2] = M.uv[i * 2];
      u[(b + j) * 2 + 1] = M.uv[i * 2 + 1];
    });
    for (const j of keep) id.push(b + j);
  }
  return { pos: p, nor: nn, uv: u, h, src, idx: id };
}

export function poilTete(THREE, dens, col, far, frise) {
  const m = far
    ? new THREE.MeshLambertMaterial({ color: col })
    : new THREE.MeshStandardMaterial({ color: col, roughness: 1, metalness: 0, envMapIntensity: 0.18 });
  m.onBeforeCompile = (q) => {
    q.uniforms.dT = { value: dens };
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float hh;varying float vH;varying vec2 vDU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=hh;vDU=uv;');
    q.fragmentShader = q.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D dT;varying float vH;varying vec2 vDU;
float ha(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      {vec2 g=vDU*600.;${frise ? 'g+=vec2(no(g*.17),no(g*.17+7.))*7.;' : 'g.x+=no(g*.05)*3.;'}float r=ha(floor(g)),mc=no(vDU*95.),D0=texture2D(dT,vDU).r,D=D0+(no(vDU*420.)-.5)*.5*smoothstep(.05,.4,D0);
      if(D0<.1||r>smoothstep(.12,.85,D))discard;float lon=(.45+.55*mc)*(.6+.4*ha(floor(g)+3.));if(vH>lon)discard;vec2 c=fract(g)-.5;if(dot(c,c)*4.>1.9*(1.-.5*vH/lon))discard;
      diffuseColor.rgb*=mix(.35,1.9,pow(vH,1.2))*(.5+1.0*ha(floor(g)+9.))*(.7+.6*mc);}`,
      );
  };
  m.customProgramCacheKey = () => 'poilT' + (far ? 1 : 0) + (frise ? 'f' : '');
  return m;
}

/* Cils : bandes ; un brin = une colonne. Dessin alpha n×n commun aux deux yeux, uv ramenés à [0,1]. */
export function dessinerCils(n) {
  const o = new Uint8ClampedArray(n * n * 4),
    h = (a) => {
      const s = Math.sin(a * 91.7) * 43758.5;
      return s - Math.floor(s);
    };
  for (let i = 0; i < n * n; i++) {
    o[i * 4] = 22;
    o[i * 4 + 1] = 15;
    o[i * 4 + 2] = 11;
  }
  const nb = 34;
  for (let k = 0; k < nb; k++) {
    const x0 = (k + 0.2 + 0.6 * h(k)) / nb,
      L = (0.55 + 0.4 * h(k + 50)) * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.12 + x0 * 0.88))),
      dx = (h(k + 99) - 0.5) * 0.05;
    for (let y = 0; y < n; y++) {
      const t = y / n / L;
      if (t > 1) break;
      const x = (x0 + dx * t * t) * n,
        w = (1 - t) * n * 0.0085 + 0.35;
      for (let q = Math.floor(x - w - 1); q <= x + w + 1; q++) {
        if (q < 0 || q >= n) continue;
        const a = cl(w + 0.5 - Math.abs(q + 0.5 - x), 0, 1) * 230 * (1 - t * 0.4),
          i = (y * n + q) * 4 + 3;
        if (a > o[i]) o[i] = a;
      }
    }
  }
  return o;
}
export function cils(M) {
  const uv = new Float32Array(M.n * 2),
    b = new Map();
  for (const i of M.cils) {
    const s = M.src[i],
      k = ((s - 25351) / 114) | 0,
      e = b.get(k) || [9, -9, 9, -9];
    e[0] = Math.min(e[0], M.uv[i * 2]);
    e[1] = Math.max(e[1], M.uv[i * 2]);
    e[2] = Math.min(e[2], M.uv[i * 2 + 1]);
    e[3] = Math.max(e[3], M.uv[i * 2 + 1]);
    b.set(k, e);
  }
  for (const i of new Set(M.cils)) {
    const e = b.get(((M.src[i] - 25351) / 114) | 0);
    uv[i * 2] = (M.uv[i * 2] - e[0]) / (e[1] - e[0]);
    uv[i * 2 + 1] = (M.uv[i * 2 + 1] - e[2]) / (e[3] - e[2]);
  }
  return uv;
}

/* ----- Chargement et fiche ----- */
let PRET = null;
export function chargerTete(charge, ici, suivi = () => {}) {
  return (PRET =
    PRET ||
    (async () => {
      const im = async (n) => {
          const i = new Image();
          i.src = ici + n;
          await i.decode();
          return i;
        },
        [b, C, fond, zones] = await Promise.all([
          charge('tete.json', suivi),
          fetch(ici + 'carte2.json').then((r) => r.json()),
          im('fond.jpg'),
          im('zones.png'),
        ]),
        M = lireTete(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
      const oe = yeux(M);
      return (PRETE = { M, C, fond, zones, oe, cl: cils(M) });
    })().catch((e) => {
      PRET = null;
      throw e;
    }));
}
export let PRETE = null;
const lit = (i, S) => {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(i, 0, 0, S, S);
  const lu = g.getImageData(0, 0, S, S);
  c.width = c.height = 0;
  return lu;
};
const deB = (t, T) => {
  const s = atob(t),
    b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new T(b.buffer);
};
/* Les images des vues de côté sont rendues dès qu'elles sont peintes : ne pas réutiliser `vues` ensuite.
   vues -> fiche : forme (coefficients et points de la vue de face), peau dépliée sans cheveux, implantation */
export function construire(vues, cheveux, S = 1536, sexe = 'm') {
  const { M, C, fond, zones } = PRETE,
    { F, G, ecarts, oreilles, galbe, lisiere, fondu } = reconstruire(M, C, vues),
    f = rangFace(vues),
    v = vues[f],
    b = lit(fond, S),
    /* le profil ne sert qu'à la forme : son cadrage est trop incertain pour y prendre la peau */
    peintes = vues.map((w, k) => k).filter((k) => Math.abs(vues[k].lacet || 0) <= SCAN_GALBE.PROFIL),
    P = peindre(M, C, { ...F, cam: peintes.map((k) => F.cam[k]) }, G, peintes.map((k) => vues[k]), b);
  vues.forEach((w, k) => k !== f && (w.img = null));
  const X = finir(M, C, P, b, lit(zones, S), { cheveux, femme: sexe === 'f', gain: (ton) => gainPhoto(v, ton, v.repereTeint) }),
    c = document.createElement('canvas');
  c.width = S;
  c.height = Math.round(S * 0.725);
  c.getContext('2d').putImageData(new ImageData(X.data, S, S), 0, 0);
  const d = document.createElement('canvas');
  d.width = d.height = X.g;
  const di = new ImageData(X.g, X.g);
  for (let i = 0; i < X.g * X.g; i++) {
    di.data[i * 4] = di.data[i * 4 + 1] = di.data[i * 4 + 2] = X.dens[i] * 255;
    di.data[i * 4 + 3] = 255;
  }
  d.getContext('2d').putImageData(di, 0, 0);
  return {
    img: c,
    dens: d,
    ton: X.ton,
    gain: X.gain.map((x) => +x.toFixed(3)),
    ir: couleurIris(v),
    ri: rayonIris(v, F.cam[f]),
    forme: {
      c: F.c.map((x) => +x.toFixed(3)),
      e: F.e.map((x) => +x.toFixed(3)),
      l: rangerEcarts(ecarts),
      o: oreilles,
      ...(galbe.length ? { s: rangerGalbe(galbe) } : {}),
      ...(lisiere ? { h: lisiere.flat() } : {}),
      ...(fondu === null ? {} : { f: fondu }),
    },
  };
}
export function formeDe(q) {
  const { M, C } = PRETE;
  if (q.l) return poserOreilles(M, poserEcarts(M, C, q.c, q.e, sortirEcarts(q.l), q.s ? sortirGalbe(q.s) : []).pos, q.o);
  if (!q.p)
    return forme(
      M,
      q.c,
      M.ex.map((n, k) => (/brow/.test(n) ? q.e[k] : 0)),
    );
  const xy = deB(q.p, Float32Array),
    p = new Float32Array(NL * 3);
  for (let i = 0; i < NL; i++) {
    p[i * 3] = xy[i * 2];
    p[i * 3 + 1] = xy[i * 2 + 1];
  }
  return modeler(M, C, { c: q.c, e: q.e, cam: [q.k] }, [{ p, lacet: 0 }]).pos;
}
/* Peau prête pour le jeu : réglage des couleurs, racines, yeux */
const toutePilosite = (x, y, z) => couverture({ moustache: 1, menton: 1, joues: 1 }, x, y, z);
export function habillerTete(f, gain, teinte, k, iris, fondu, teinteBarbe) {
  const S = f.img.width,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = `rgb(${f.ton.map(Math.round)})`;
  x.fillRect(0, 0, S, S);
  x.drawImage(f.img, 0, 0);
  const I = x.getImageData(0, 0, S, S),
    d = I.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] *= gain[0];
    d[i + 1] *= gain[1];
    d[i + 2] *= gain[2];
  }
  const g = f.dens.width,
    q = lit(f.dens, g).data,
    lu = new Float32Array(g * g);
  for (let i = 0; i < g * g; i++) lu[i] = q[i * 4] / 255;
  const lisiere = f.forme && f.forme.h ? f.forme.h.reduce((t, x, k) => (k % 2 ? t[t.length - 1].push(x) : t.push([x]), t), []) : null;
  const { cases: D, sommets } = implanter(PRETE.M, lu, g, f.sexe, lisiere);
  const ton = f.ton.map((v, i) => v * gain[i]);
  const lue = lireBarbe(PRETE.M, d, S),
    gardee = f.sexe !== 'f' && f.barbe === 'photo' && !!f.forme.l,
    barbe = f.sexe === 'f' ? null : choisir(f.barbe, lue),
    poilBarbe = teinteBarbe || (Math.max(lue.moustache, lue.menton) > 0.2 ? lue.teinte : teinte),
    fondPeau = unifier(PRETE.M, d, S, ton, teinte, (n) => lit(PRETE.zones, n).data, f.sexe === 'f' || !!barbe || gardee, gardee ? toutePilosite : null);
  if (barbe) peindreBarbe(PRETE.M, d, S, barbe, fondPeau, poilBarbe);
  const plein = fondu ? fondre(PRETE.M, g, fondu) : null;
  if (plein) for (let i = 0; i < g * g; i++) D[i] *= fondu.reste + (1 - fondu.reste) * Math.pow(plein.cases[i], 0.75);
  if (k) racines(d, S, D, g, teinte, k);
  x.putImageData(I, 0, 0);
  const n = Math.round(S * 0.25);
  x.putImageData(new ImageData(dessinerOeil(n, iris, f.ri || 0.6), n, n), 0, S - n);
  const t = new Uint8Array(g * g);
  for (let y = 0; y < g; y++) for (let i = 0; i < g; i++) t[(g - 1 - y) * g + i] = D[y * g + i] * 255;
  return { c, D, g, t, sommets, plein: plein && plein.sommets, barbe, poilBarbe, lue };
}
export { projeter, resoudre, surPoints };
