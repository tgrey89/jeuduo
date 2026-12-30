/* Silhouette de sportif : carrure en V, trapèzes, deltoïdes, pectoraux, dorsaux, fessiers, cuisses et mollets.
   S'ajoute au corps de base, avant la corpulence. Hauteurs : 0 à la hanche, 1 au cou. Longueurs en m. */
import { CORPS_ATHLETE } from '../reglages/corps.js';
import { BI, D } from './donnees.js';
import { lisse } from './calculs.js';
import { autour, deformer } from './deformation.js';

const { MANCHE_EPAULE, MUSCLES } = CORPS_ATHLETE;
const cloche = (x) => Math.exp(-x * x);

/* Valeur d'une table [place, valeur], passages arrondis. */
function valeur(T, t) {
  if (t <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++)
    if (t <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * lisse(t, T[i - 1][0], T[i][0]);
  return T[T.length - 1][1];
}

function reperes(c) {
  const J = c.joints;
  const cote = (S) =>
    Object.fromEntries(['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map((b) => [b, J[BI(S + b)]]));
  return { g: cote('Left'), d: cote('Right'), h: J[BI('LeftUpLeg')][1], n: J[BI('Neck')][1], z: J[BI('Spine1')][2] };
}

function buste(p, u, z0, m) {
  const devant = lisse(p[2] - z0, -0.05, 0.07);
  let largeur = 0;
  let profondeur = 0;
  for (const [y, e, l, av, ar] of m.tour) {
    const c = cloche((u - y) / e);
    largeur += l * c;
    profondeur += (av * devant + ar * (1 - devant)) * c;
  }
  return [p[0] * largeur, 0, (p[2] - z0) * profondeur];
}

/* Pente du cou à l'épaule : nulle au col, la plus forte à mi-chemin, nulle à l'articulation. */
function trapeze(p, u, epaule, m) {
  const x = Math.abs(p[0]) / epaule;
  return m.trapeze * cloche((x - 0.5) / 0.27) * lisse(u, 0.72, 0.95);
}

function jambe(p, C, m, tissu) {
  if (p[1] < C.Leg[1]) return autour(p, C.Leg, C.Foot, (t) => valeur(m.mollet, t));
  return autour(p, C.UpLeg, C.Leg, (t) => valeur(tissu ? m.short : m.cuisse, t));
}

/* Le deltoïde déborde vers le dehors et le haut, pas sous l'aisselle. */
function bras(p, C, q, m, tissu) {
  const f = C.Hand.map((x, i) => x - C.ForeArm[i]);
  if (f.reduce((s, x, i) => s + x * (p[i] - C.ForeArm[i]), 0) > 0)
    return autour(p, C.ForeArm, C.Hand, (t) => valeur(m.avantBras, t));
  return autour(p, C.Arm, C.ForeArm, (t) => {
    const dehors = lisse((p[0] - C.Arm[0]) * q + (p[1] - C.Arm[1]), -0.09, 0.05);
    return (
      m.deltoide * (tissu ? MANCHE_EPAULE : 1) * cloche((t - 0.14) / 0.24) * dehors +
      valeur(tissu ? m.manche : m.bras, t)
    );
  });
}

function champ(p, b, main, R, m, tissu) {
  const q = p[0] > 0 ? 1 : -1;
  const C = q > 0 ? R.g : R.d;
  const u = (p[1] - R.h) / (R.n - R.h);
  const o = buste(p, u, R.z, m);
  o[1] += trapeze(p, u, Math.abs(C.Arm[0]), m);
  const bas = 1 - lisse(u, -0.2, -0.04);
  if (bas > 0) jambe(p, C, m, tissu).forEach((v, i) => (o[i] += (v - o[i]) * bas));
  if (b > 0) bras(p, C, q, m, tissu).forEach((v, i) => (o[i] += (v * (1 - main) - o[i]) * b));
  return p.map((v, i) => v + o[i]);
}

/* g : géométrie du corps `k` (peau ou tenue), modifiée sur place. tissu : la manche est droite, elle ne suit pas le biceps. */
export function muscler(k, g, tissu) {
  const R = reperes(D.h.chars[k]);
  const m = MUSCLES[k[0] === 'f' ? 'f' : 'm'];
  const { p2, n2 } = deformer(g.attributes, (p, b, main) => champ(p, b, main, R, m, tissu));
  g.attributes.position.array.set(p2);
  g.attributes.normal.array.set(n2);
}
