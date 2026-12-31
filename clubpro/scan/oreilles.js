/* Oreilles : le repère du visage n'y place aucun point. On cherche donc leur bord dans les images, et on y amène l'oreille du
   modèle : écartement, hauteur, largeur, place. Cachées par les cheveux, elles gardent la forme du modèle.
   Unités : cm dans le repère de la tête, pixels dans l'image. */
import { SCAN_OREILLES } from '../jeu/reglages/scan.js';
import { O, resoudre } from './camera.js';
import { borne } from './calculs.js';
import { peau } from './visage.js';
import { auMasque } from './masques.js';

const { RACINE, SAILLIE, CENTRE, HABITUEL, LIMITE, CHERCHE, PAS, EPAIS, ECART_PEAU } = SCAN_OREILLES;
const { CONTRASTE, SEUIL, RETENUE, PRECISION, POINTS, POINTS_MIN, CACHEE, OUVERTURE, TOURS } = SCAN_OREILLES;
const { CHERCHE_MASQUE, FORCE_MASQUE, DETACHEE, FACE_MAX, HALO } = SCAN_OREILLES;
const NEUTRE = { ecart: 0, haut: 1, large: 1, place: 0, fond: 0 };
const CLES = Object.keys(NEUTRE);

const doux = (x) => {
  const t = borne(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/* Sommets de l'oreille, trouvés une fois sur la tête moyenne : `tire` suit l'écartement, `suit` la taille et la place. */
const connus = new WeakMap();
function sommets(M) {
  if (connus.has(M)) return connus.get(M);
  const liste = [];
  for (let i = 0; i < M.n; i++) {
    const [x, y, z] = [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]];
    if (y < CENTRE.bas || y > CENTRE.haut || z < CENTRE.arriere || z > CENTRE.avant) continue;
    const sortie = (Math.abs(x) - RACINE.base - RACINE.pente * y) / SAILLIE;
    if (sortie > 0) liste.push({ i, cote: Math.sign(x), tire: doux(sortie), suit: doux(sortie * 2.2) });
  }
  connus.set(M, liste);
  return liste;
}

function deplace(s, [x, y, z], o) {
  return [
    x + s.cote * s.tire * o.ecart,
    y + s.suit * ((y - CENTRE.y) * (o.haut - 1) + o.place),
    z + s.suit * ((z - CENTRE.z) * (o.large - 1) + o.fond),
  ];
}

export const estOreille = (M, i) => sommets(M).some((s) => s.i === i);

/* Applique la forme lue aux sommets de la tête. */
export function poserOreilles(M, pos, o) {
  if (!o) return pos;
  for (const s of sommets(M)) pos.set(deplace(s, pos.subarray(s.i * 3, s.i * 3 + 3), { ...NEUTRE, ...o }), s.i * 3);
  return pos;
}

/* Couleur en logarithme : la quantité de lumière ne compte pas. */
function lire(img, x, y) {
  const X = Math.round(x);
  const Y = Math.round(y);
  if (X < 1 || Y < 1 || X >= img.width - 1 || Y >= img.height - 1) return null;
  const c = [0, 0, 0];
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const k = ((Y + j) * img.width + X + i) * 4;
      for (let v = 0; v < 3; v++) c[v] += img.data[k + v];
    }
  return c.map((v) => Math.log(v / 9 + 6));
}
const nuance = (c) => [c[0] - c[1], c[2] - c[1]];

/* Chaque oreille dans chaque vue où elle se voit, avec la direction de l'image où elle dépasse de la tête. */
function regards(M, pos, vues, cam) {
  const liste = sommets(M).filter((s) => s.suit > 0.3);
  const sortie = [];
  vues.forEach((v, w) => {
    const { R } = cam[w];
    const teint = nuance(peau(v).map((x) => Math.log(x + 6)));
    for (const cote of [-1, 1]) {
      if (R[6] * cote < CACHEE) continue;
      const dehors = [0, 3].map((l) => R[l] * cote - 0.7 * R[l + 2]);
      const P = liste.filter((s) => s.cote === cote).map((s) => [s, pos.slice(s.i * 3, s.i * 3 + 3)]);
      /* le masque ne montre le bord de l'oreille que si elle se détache sur le fond : tête de face ou oreille qui s'éloigne */
      const masques = R[6] * cote < DETACHEE ? v.masques : null;
      sortie.push({ img: v.img, masques, q: cam[w], P, teint, axe: Math.atan2(-dehors[1], dehors[0]) });
    }
  });
  return sortie;
}

function ecran(q, X) {
  const { R } = q;
  const [x, y, z] = X.map((c, k) => c - O[k]);
  const f = (q.s * q.D) / (q.D - R[6] * x - R[7] * y - R[8] * z);
  return [f * (R[0] * x + R[1] * y + R[2] * z) + q.x, -f * (R[3] * x + R[4] * y + R[5] * z) + q.y];
}

/* Enveloppe des sommets dans l'image : le bord d'une oreille n'a pas de creux. */
function enveloppe(P) {
  const T = [...P].sort((a, b) => a.x - b.x || a.y - b.y);
  const tourne = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const moitie = (L) => {
    const h = [];
    for (const p of L) {
      while (h.length > 1 && tourne(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...moitie(T), ...moitie(T.reverse())];
}

/* Points du bord, à intervalles réguliers, du côté qui dépasse : place, direction vers l'extérieur, sommets voisins. */
function contour({ q, P, axe }, o) {
  const H = enveloppe(
    P.map(([s, X]) => {
      const [x, y] = ecran(q, deplace(s, X, o));
      return { x, y, s, X };
    }),
  );
  const tour = H.reduce((t, a, k) => t + Math.hypot(H[(k + 1) % H.length].x - a.x, H[(k + 1) % H.length].y - a.y), 0);
  const pas = tour / POINTS;
  const sortie = [];
  let reste = pas / 2;
  H.forEach((a, k) => {
    const b = H[(k + 1) % H.length];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    const n = [(b.y - a.y) / l, -(b.x - a.x) / l];
    const angle = Math.atan2(n[1], n[0]) - axe;
    for (; reste < l; reste += pas) {
      if (Math.cos(angle) < Math.cos(OUVERTURE)) continue;
      const t = reste / l;
      sortie.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, n, a, b, t });
    }
    reste -= l;
  });
  return sortie;
}

/* Avec le masque de la tête, le bord de l'oreille sur le fond se lit directement : plus sûr que la couleur, qui confond
   l'oreille avec les cheveux ou un fond couleur de peau. */
function bordMasque(m, q, p) {
  const dedans = (d) => auMasque(m, m.tete, p.x + p.n[0] * d * q.s, p.y + p.n[1] * d * q.s) > 0.5;
  let mieux = null;
  for (let d = -CHERCHE_MASQUE; d < CHERCHE_MASQUE; d += PAS)
    if (dedans(d) && !dedans(d + PAS) && (mieux === null || Math.abs(d) < Math.abs(mieux))) mieux = d + PAS / 2;
  return mieux === null ? null : { d: mieux, force: FORCE_MASQUE };
}

/* Vrai bord le long de la direction n : de la peau d'un côté, autre chose de l'autre. d en cm, positif vers l'extérieur. */
function bordVu({ img, q, teint, masques }, p) {
  if (masques) return bordMasque(masques, q, p);
  const lu = (d) => lire(img, p.x + p.n[0] * d * q.s, p.y + p.n[1] * d * q.s);
  const nb = Math.round(CHERCHE / PAS);
  let mieux = null;
  for (let k = -nb; k <= nb; k++) {
    const d = k * PAS;
    const [dedans, dehors] = [lu(d - EPAIS), lu(d + EPAIS)];
    if (!dedans || !dehors) continue;
    const t = nuance(dedans);
    const estPeau = Math.exp(-((Math.hypot(t[0] - teint[0], t[1] - teint[1]) / ECART_PEAU) ** 2));
    const saut = Math.hypot(...dedans.map((x, c) => x - dehors[c]));
    const force = estPeau * Math.min(1, saut / CONTRASTE) - RETENUE * (d / CHERCHE) ** 2;
    if (!mieux || force > mieux.force) mieux = { d, force };
  }
  return mieux && mieux.force > SEUIL ? mieux : null;
}

/* Un pas : la forme qui rapproche le contour des bords vus, retenue par ce qui est courant d'une personne à l'autre. */
function unPas(yeux, o) {
  const n = CLES.length;
  const H = new Float64Array(n * n);
  const G = CLES.map((k, i) => {
    H[i * (n + 1)] = 1 / HABITUEL[k] ** 2;
    return -(o[k] - NEUTRE[k]) / HABITUEL[k] ** 2;
  });
  let vus = 0;
  let total = 0;
  for (const r of yeux)
    for (const p of contour(r, o)) {
      total++;
      const m = bordVu(r, p);
      if (!m) continue;
      vus++;
      const J = CLES.map((k) => {
        const plus = { ...o, [k]: o[k] + 0.01 };
        const [a, b] = [p.a, p.b].map((v) => ecran(r.q, deplace(v.s, v.X, plus)));
        const [x, y] = [0, 1].map((c) => a[c] * (1 - p.t) + b[c] * p.t);
        return ((x - p.x) * p.n[0] + (y - p.y) * p.n[1]) / r.q.s / 0.01;
      });
      const w = m.force / PRECISION ** 2 / (1 + (m.d / 0.35) ** 2);
      for (let i = 0; i < n; i++) {
        G[i] += w * J[i] * m.d;
        for (let j = 0; j < n; j++) H[i * n + j] += w * J[i] * J[j];
      }
    }
  const d = resoudre(H, G, n);
  const suite = Object.fromEntries(
    CLES.map((k, i) => [k, NEUTRE[k] + borne(o[k] + d[i] - NEUTRE[k], -LIMITE * HABITUEL[k], LIMITE * HABITUEL[k])]),
  );
  return { suite, vus, part: total ? vus / total : 0 };
}

/* Écartement lu sur la vue de face : largeur d'un bout d'oreille à l'autre, sur le masque de la tête et sur le modèle. Une
   largeur ne dépend ni d'un petit décalage ni d'une petite rotation du cadrage, qui faussent chaque oreille prise seule.
   null si la vue manque ou si les cheveux couvrent les oreilles. */
function ecartDeFace(M, pos, vues, cam, o) {
  const w = vues.findIndex((v) => v.masques && Math.abs(v.lacet || 0) < FACE_MAX);
  if (w < 0) return null;
  const m = vues[w].masques;
  const q = cam[w];
  let ecart = o.ecart;
  for (let tour = 0; tour < 3; tour++) {
    const bouts = [-1, 1].map((cote) => {
      const P = sommets(M)
        .filter((s) => s.cote === cote && s.suit > 0.3)
        .map((s) => ecran(q, deplace(s, pos.subarray(s.i * 3, s.i * 3 + 3), { ...o, ecart })));
      const ys = P.map((p) => p[1]);
      return { x: cote * Math.max(...P.map((p) => cote * p[0])), haut: Math.min(...ys), bas: Math.max(...ys) };
    });
    const lus = bouts.map((b, k) => {
      const cote = k ? 1 : -1;
      let mieux = null;
      for (let y = b.haut; y <= b.bas; y += 1 / m.k)
        for (let d = CHERCHE_MASQUE * q.s; d > -CHERCHE_MASQUE * q.s; d -= 0.5 / m.k)
          if (auMasque(m, m.tete, b.x + cote * d, y) > 0.5) {
            if (auMasque(m, m.cheveux, b.x + cote * (d - 2 / m.k), y) > 0.5) return null;
            if (mieux === null || d > mieux) mieux = d;
            break;
          }
      return mieux;
    });
    if (lus[0] === null || lus[1] === null) return null;
    ecart = borne(ecart + (lus[0] + lus[1]) / 2 / q.s - HALO, -LIMITE * HABITUEL.ecart, LIMITE * HABITUEL.ecart);
  }
  return ecart;
}

/* Forme des oreilles lue sur les vues ; null si elles sont cachées. pos : tête telle que photographiée. */
export function lireOreilles(M, pos, vues, cam) {
  const yeux = regards(M, pos, vues, cam);
  let o = NEUTRE;
  let vu = null;
  for (let t = 0; t < TOURS; t++) {
    vu = unPas(yeux, o);
    if (vu.vus < POINTS_MIN) return null;
    o = vu.suite;
  }
  o = { ...o, ecart: ecartDeFace(M, pos, vues, cam, o) ?? o.ecart };
  return Object.fromEntries(CLES.map((k) => [k, +o[k].toFixed(3)]));
}
