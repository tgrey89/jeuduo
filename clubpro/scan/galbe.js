/* Galbe de la tête : crâne, tempes, joues, côté de la mâchoire. Le repère du visage n'y place aucun point ; on lit donc le
   contour de la tête dans chaque vue et on y amène celui du modèle. Unités : cm dans le repère de la tête, pixels à l'image. */
import { SCAN_GALBE } from '../jeu/reglages/scan.js';
import { projeter, resoudre } from './camera.js';
import { borne } from './calculs.js';
import { auMasque } from './masques.js';
import { estOreille } from './oreilles.js';

const { SECTEURS, CHERCHE, CHEVEUX, BAS, MAX, MAX_CHEVEUX, SOUPLE, SOUPLE_CHEVEUX, RANGS, BAS_RANGS, MAX_JOUE, TOTAL } = SCAN_GALBE;
const { TOURS_PROFIL, POINTS_PROFIL, DOUTE, DOUTE_JOUE, VISAGE } = SCAN_GALBE;

/* Sommet le plus loin du centre dans chaque direction de l'image : le contour du modèle. */
function contourModele(M, pos, q) {
  const n = M.n;
  const P = new Float32Array(n * 3);
  const o = [0, 0, 0];
  let [cx, cy, nb] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    projeter(q, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], o);
    P.set([o[0], o[1], (q.s * q.D) / (q.D - o[2])], i * 3);
    if (M.pos[i * 3 + 1] < 0) continue;
    cx += o[0];
    cy += o[1];
    nb++;
  }
  cx /= nb;
  cy /= nb;
  const bord = new Array(SECTEURS).fill(null);
  for (let i = 0; i < n; i++) {
    const [x, y] = [P[i * 3] - cx, P[i * 3 + 1] - cy];
    const s = Math.floor(((Math.atan2(y, x) / Math.PI + 1) / 2) * SECTEURS) % SECTEURS;
    const r = Math.hypot(x, y);
    if (!bord[s] || r > bord[s].r) bord[s] = { i, r, n: [x / r, y / r], x: P[i * 3], y: P[i * 3 + 1], w: P[i * 3 + 2] };
  }
  /* vers le haut et les côtés, on tourne autour de la tête ; plus bas, le cou et les épaules sont plus loin du centre que la
     mâchoire et la cacheraient : on lit alors le bord gauche et le bord droit de chaque rangée de l'image */
  const tete = (b) => b && M.pos[b.i * 3 + 1] > BAS && !estOreille(M, b.i);
  return [...bord.filter((b) => tete(b) && b.n[1] < 0), ...rangees(P, n, cy, q.s).filter((b) => tete(b) && M.pos[b.i * 3 + 1] > BAS_RANGS)];
}

/* Sommet le plus à gauche et le plus à droite de chaque rangée, sous le centre. s : pixels par cm. */
function rangees(P, n, cy, s) {
  const haut = RANGS * s;
  const cotes = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor((P[i * 3 + 1] - cy) / haut);
    if (r < 0 || r > 60) continue;
    for (const c of [0, 1]) {
      const k = r * 2 + c;
      const x = P[i * 3] * (c ? 1 : -1);
      if (!cotes[k] || x > cotes[k].r)
        cotes[k] = { i, r: x, n: [c ? 1 : -1, 0], x: P[i * 3], y: P[i * 3 + 1], w: P[i * 3 + 2], joue: true };
    }
  }
  return cotes.filter(Boolean);
}

/* Vrai bord de la tête le long de la direction du point, en pixels ; null si rien de net à portée. */
function bordVu(m, b) {
  const pas = 0.5 / m.k;
  const loin = CHERCHE * b.w;
  const dedans = (t) => auMasque(m, m.tete, b.x + b.n[0] * t, b.y + b.n[1] * t) > 0.5;
  let mieux = null;
  for (let t = -loin; t < loin; t += pas)
    if (dedans(t) && !dedans(t + pas) && (mieux === null || Math.abs(t) < Math.abs(mieux))) mieux = t + pas / 2;
  return mieux;
}

/* Écart (pixels, vers l'extérieur) entre le contour du modèle et le vrai bord, point par point. */
function mesurer(M, pos, v, q) {
  const m = v.masques;
  const lus = [];
  for (const b of contourModele(M, pos, q)) {
    const t = bordVu(m, b);
    if (t === null) continue;
    const dans = 3 / m.k;
    const cheveux = auMasque(m, m.cheveux, b.x + b.n[0] * (t - dans), b.y + b.n[1] * (t - dans)) > 0.5;
    lus.push({ b, t, cheveux });
  }
  return lus;
}

/* Cadrage d'une vue de profil : le repère du visage s'y trompe. On glisse et on agrandit l'image du modèle pour que la ligne
   front, nez, bouche, menton tombe sur le bord vu ; la peau seule compte, les cheveux cachent le crâne. */
export function cadrerProfil(M, pos, v, q0) {
  let q = { ...q0 };
  if (!v.masques) return q;
  for (let tour = 0; tour < TOURS_PROFIL; tour++) {
    const H = new Float64Array(9);
    const G = [0, 0, 0];
    let nb = 0;
    for (const { b, t, cheveux } of mesurer(M, pos, v, q)) {
      if (cheveux || b.joue) continue;
      const J = [b.n[0], b.n[1], (b.n[0] * (b.x - q.x) + b.n[1] * (b.y - q.y)) / 100];
      nb++;
      for (let i = 0; i < 3; i++) {
        G[i] += J[i] * t;
        for (let j = 0; j < 3; j++) H[i * 3 + j] += J[i] * J[j];
      }
    }
    if (nb < POINTS_PROFIL) return q0;
    for (let i = 0; i < 3; i++) H[i * 4] += 0.01 * nb;
    const d = resoudre(H, G, 3);
    q = { ...q, x: q.x + d[0], y: q.y + d[1], s: q.s * (1 + borne(d[2] / 100, -0.08, 0.08)) };
  }
  return q;
}

/* pos : tête telle que photographiée ; base : la même sans les écarts lus. Rend [{ i, d: [x, y, z], cheveux }] :
   déplacement de quelques sommets depuis `base`. */
export function lireGalbe(M, pos, base, vues, cam) {
  const lus = new Map();
  vues.forEach((v, w) => {
    if (!v.masques) return;
    const { R } = cam[w];
    for (const { b, t, cheveux } of mesurer(M, pos, v, cam[w])) {
      /* sous les cheveux, le crâne est un peu en retrait du contour vu */
      const limite = cheveux ? MAX_CHEVEUX : b.joue ? MAX_JOUE : MAX;
      /* le bord lu est juste à 1 ou 2 mm près : en dessous, on garde ce que donnent les points du visage */
      const lu = t / b.w - (cheveux ? CHEVEUX : 0);
      /* sous les cheveux, seule certitude : le crâne est en dedans du contour. On le rentre s'il dépasse, on ne le gonfle pas. */
      if (cheveux && lu > 0) continue;
      /* sur le visage, les points du repère sont plus fins que le contour (mesuré sur des têtes connues) : on n'y touche pas */
      const [, y, z] = [0, 1, 2].map((k) => M.pos[b.i * 3 + k]);
      if (!cheveux && z > VISAGE.z && y < VISAGE.y) continue;
      const e = borne(Math.sign(lu) * Math.max(0, Math.abs(lu) - (b.joue ? DOUTE_JOUE : DOUTE)), -limite, limite);
      const [a, c] = [b.n[0] * e, -b.n[1] * e];
      const brut = [0, 1, 2].map((k) => pos[b.i * 3 + k] - base[b.i * 3 + k] + R[k] * a + R[3 + k] * c);
      const trop = Math.max(1, Math.hypot(...brut) / TOTAL);
      const d = brut.map((x) => x / trop);
      const deja = lus.get(b.i);
      lus.set(b.i, deja ? { ...deja, d: d.map((x, k) => (x + deja.d[k]) / 2) } : { i: b.i, d, cheveux });
    }
  });
  return [...lus.values()];
}

/* Rangement compact dans la fiche : sommet, déplacement en centièmes de cm, cheveux ou non. */
export const rangerGalbe = (g) => g.flatMap((p) => [p.i, ...p.d.map((x) => Math.round(x * 100)), p.cheveux ? 1 : 0]);
export function sortirGalbe(t) {
  const g = [];
  for (let k = 0; k + 4 < t.length; k += 5)
    g.push({ i: t[k], d: [t[k + 1] / 100, t[k + 2] / 100, t[k + 3] / 100], cheveux: !!t[k + 4] });
  return g;
}
export const souplesse = (p) => (p.cheveux ? SOUPLE_CHEVEUX : SOUPLE);
