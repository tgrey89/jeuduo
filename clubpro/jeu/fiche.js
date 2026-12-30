/* Fiche d'un joueur : une seule liste pour les qualités gagnées en match et les effets de la taille et du poids.
   Calcule et met en page ; ne décide rien : les effets sont dans match/gabarit.js, la progression dans career.js. */
import { FICHE } from './reglages/joueurs.js';

const { corpulence, effets, habituel } = globalThis.SIM.gabarit;
const K = globalThis.CAREER;
const { MILIEU, TETE_CM, TAILLE_MOYENNE, POINTS, LISIBLE } = FICHE;

/* qualité de carrière -> effet du gabarit qui s'y ajoute */
const LIEE = { speed: 'top', shot: 'tir', stam: 'usure', dive: 'plongeon' };
const PHYSIQUE = [
  ['Démarrage', 'acc'],
  ['Agilité', 'turn'],
  ['Force, chocs', 'duel'],
];
const PHYSIQUE_CHAMP = [
  ['Jeu de tête', 'saut'],
  ['Acrobaties', 'acro'],
];
const DE_BASE = {
  acc: (mv) => MILIEU + (mv.acc - 1) * POINTS.acc,
  turn: (mv) => MILIEU + (mv.turn - 1) * POINTS.turn,
  duel: (mv) => MILIEU + (mv.duel - 1) * POINTS.duel,
  saut: (mv, cm) => MILIEU + (cm - TAILLE_MOYENNE) * TETE_CM,
  acro: () => MILIEU,
};

const borne = (v) => Math.max(1, Math.min(99, Math.round(v)));
const ligneDe = (nom, base, effet) => {
  const avant = borne(base);
  const note = borne(base + effet);
  return { nom, avant, note, ecart: note - avant };
};
const physiques = (profil) => (profil === 'gardien' ? PHYSIQUE : [...PHYSIQUE, ...PHYSIQUE_CHAMP]);

/* o : { profil, femme, gab, mv, etat } ; etat : progression du profil, voir CAREER.fresh */
export function statistiques({ profil, femme, gab, mv, etat }) {
  const e = effets(profil, femme, gab);
  const points = (cle) => (cle ? e[cle] * POINTS[cle] : 0);
  const { cap } = K.PROFILES[profil];
  const cm = habituel(profil, femme).cm;
  return {
    gagnees: K.keys(profil).map((k) => ({
      cle: k,
      ...ligneDe(K.LABEL[k], etat.r[k], points(LIEE[k])),
      plafond: borne(cap[k] + points(LIEE[k])),
      suite: etat.r[k] >= cap[k] ? null : K.next(etat, profil, k),
    })),
    physique: physiques(profil).map(([nom, cle]) => ligneDe(nom, DE_BASE[cle](mv, cm), points(cle))),
  };
}

const signe = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '');
/* gain : points gagnés au dernier match, s'il y en a */
function ligne({ nom, avant, note, ecart, plafond, suite }, gain) {
  const sens = ecart > 0 ? ' plus' : ecart < 0 ? ' moins' : '';
  const bas = Math.min(avant, note);
  const cran = plafond ? `<u style="left:${plafond}%"></u>` : '';
  const prochain = suite === undefined || suite === null ? '' : `<s style="width:${Math.round(suite * 100)}%"></s>`;
  return `<div class="fl${sens}"><span>${nom}</span><div class="fb"><div><i style="width:${bas}%"></i>
    <b style="left:${bas}%;width:${Math.abs(ecart)}%"></b>${cran}</div>${prochain}</div>
    <span class="num">${note}</span><em>${gain ? `<mark>+${gain}</mark>` : signe(ecart)}</em></div>`;
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const virgule = (n) => n.toFixed(1).replace('.', ',');

function entete(profil, etat) {
  const { cap, name } = K.PROFILES[profil];
  const sommet = Math.round(Object.values(cap).reduce((a, b) => a + b) / Object.keys(cap).length);
  const bilan = etat.m
    ? `${pluriel(etat.m, 'match')}, note ${virgule(etat.sum / etat.m)}`
    : 'Aucun match avec ce profil';
  const notes = etat.notes
    .map((n) => `<i style="height:${Math.max(8, ((n - 3) / 7) * 100)}%"></i>`)
    .join('')
    .trim();
  const barres = notes
    ? `<div class="nt" role="img" aria-label="Notes des derniers matchs : ${etat.notes.join(', ')}">${notes}</div>`
    : '';
  return `<div class="ft"><span class="ov num">${K.overall(etat)}</span>
    <div><b>${name}</b><small>${sommet} au maximum</small><small>${bilan}</small></div>${barres}</div>`;
}

function palmares(etat) {
  const faits = K.EXPLOITS.filter((x) => etat.ex && etat.ex[x.id]);
  if (!faits.length) return '';
  return `<p class="fx">${faits.map((x) => `<span>${x.t} <b>${etat.ex[x.id]}</b></span>`).join('')}</p>`;
}

/* gains : points gagnés au dernier match, par qualité */
export function fiche(o, gains = {}) {
  const { gagnees, physique } = statistiques(o);
  return `${entete(o.profil, o.etat)}
    <h3>Qualités <small>montent avec vos matchs et vos exploits</small></h3>${gagnees.map((l) => ligne(l, gains[l.cle])).join('')}
    <h3>Votre physique <small>selon taille et poids</small></h3>${physique.map((l) => ligne(l)).join('')}
    ${palmares(o.etat)}`;
}

/* Ce que change un gabarit, en quelques mots : « Force +9, Vitesse −4 ». */
export function effetsEnMots({ profil, femme, gab }) {
  const e = effets(profil, femme, gab);
  const noms = {
    top: 'Vitesse',
    tir: 'Tir',
    usure: 'Endurance',
    ...Object.fromEntries([...PHYSIQUE, ...PHYSIQUE_CHAMP].map(([nom, cle]) => [cle, nom.split(',')[0]])),
  };
  const mots = Object.entries(noms)
    .map(([cle, nom]) => [nom, Math.round(e[cle] * POINTS[cle])])
    .filter(([, n]) => Math.abs(n) >= LISIBLE)
    .sort((a, b) => b[1] - a[1])
    .map(([nom, n]) => `${nom} ${signe(n)}`);
  return mots.length ? mots.join(', ') : 'Gabarit moyen : rien ne change.';
}

export const metres = (cm) => (cm / 100).toFixed(2).replace('.', ',') + ' m';
export { corpulence };
