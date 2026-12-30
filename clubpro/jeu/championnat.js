/* Championnat : calendrier, résultats de tous les clubs, classement, montée et descente.
   Aucun écran, aucun stockage : la saison est un objet simple, enregistré tel quel. Le club du joueur est 'moi'. */

export const JOURNEES = 7; // 8 clubs, chacun rencontre les 7 autres une fois
export const MONTENT = 2;
export const DESCENDENT = 2;
export const FORFAIT_BUTS = 3;
const DERNIERE_DIVISION = 5;
const BUTS_MOYENS = 1.25; // par équipe et par match, comme dans les matchs entre bots
const ECART_NIVEAU = 28; // points de niveau pour multiplier les buts par e

function melange(liste, hasard) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/* clubs : identifiants des 7 adversaires */
export function creerSaison(division, clubs, hasard) {
  return { division, ordre: melange(['moi', ...clubs], hasard), resultats: [], issue: '' };
}

/* Les quatre matchs d'une journée : le premier club est fixe, les autres tournent d'un cran à chaque journée. */
export function affiches(saison, journee) {
  const [fixe, ...autres] = saison.ordre;
  const n = autres.length;
  const place = [fixe, ...autres.map((_, i) => autres[(i + journee) % n])];
  const matchs = [0, 1, 2, 3].map((i) => [place[i], place[n - i]]);
  if (journee % 2) matchs[0].reverse(); // le club fixe reçoit une fois sur deux
  return matchs;
}

export const finie = (saison) => saison.resultats.length >= JOURNEES;

export function adversaire(saison, journee = saison.resultats.length) {
  const [a, b] = affiches(saison, journee).find((m) => m.includes('moi'));
  return a === 'moi' ? b : a;
}

/* Tirage de Poisson : beaucoup de 0, 1 et 2 buts, rarement plus. */
function buts(moyenne, hasard) {
  const seuil = Math.exp(-moyenne);
  let n = 0;
  for (let p = hasard(); p > seuil && n < 9; p *= hasard()) n++;
  return n;
}

function simule(niveauA, niveauB, hasard) {
  const k = Math.exp((niveauA - niveauB) / ECART_NIVEAU);
  return [buts(BUTS_MOYENS * k, hasard), buts(BUTS_MOYENS / k, hasard)];
}

/* Classement : points, puis différence de buts, puis buts marqués. */
export function classement(saison) {
  const lignes = new Map(
    saison.ordre.map((id) => [id, { id, joues: 0, gagnes: 0, nuls: 0, perdus: 0, pour: 0, contre: 0, points: 0 }]),
  );
  const compte = (id, pour, contre) => {
    const l = lignes.get(id);
    l.joues++;
    l.pour += pour;
    l.contre += contre;
    if (pour > contre) l.gagnes++;
    else if (pour === contre) l.nuls++;
    else l.perdus++;
    l.points = 3 * l.gagnes + l.nuls;
  };
  for (const [a, b, pourA, pourB] of saison.resultats.flat()) {
    compte(a, pourA, pourB);
    compte(b, pourB, pourA);
  }
  return [...lignes.values()].sort(
    (a, b) =>
      b.points - a.points || b.pour - b.contre - (a.pour - a.contre) || b.pour - a.pour || (a.id < b.id ? -1 : 1),
  );
}

export const rang = (saison) => classement(saison).findIndex((l) => l.id === 'moi') + 1;

function issue(saison) {
  const place = rang(saison);
  if (place === 1 && saison.division === 1) return 'titre';
  if (place <= MONTENT && saison.division > 1) return 'montee';
  if (place > saison.ordre.length - DESCENDENT && saison.division < DERNIERE_DIVISION) return 'descente';
  return 'maintien';
}

/* Joue la journée : score = [nos buts, les leurs], niveaux = { club: niveau }. Renvoie l'issue en fin de saison, sinon ''. */
export function joueJournee(saison, score, niveaux, hasard) {
  saison.resultats.push(
    affiches(saison, saison.resultats.length).map(([a, b]) => {
      if (a === 'moi') return [a, b, score[0], score[1]];
      if (b === 'moi') return [a, b, score[1], score[0]];
      return [a, b, ...simule(niveaux[a], niveaux[b], hasard)];
    }),
  );
  if (finie(saison)) saison.issue = issue(saison);
  return saison.issue;
}

/* Reporte la fin de saison sur la carrière : division, record, titres, souvenir de la saison. */
export function cloture(ligue, saison) {
  const lignes = classement(saison);
  const i = lignes.findIndex((l) => l.id === 'moi');
  if (saison.issue === 'montee') ligue.d--;
  if (saison.issue === 'descente') ligue.d++;
  if (saison.issue === 'titre') ligue.titres++;
  ligue.best = Math.min(ligue.best, ligue.d);
  ligue.av = { pts: lignes[i].points, o: saison.issue, rang: i + 1, division: saison.division };
}

/* Match abandonné : défaite 0-3, ou pire si le score l'était déjà. */
export const scoreForfait = (score) => [0, Math.max(FORFAIT_BUTS, score[1])];
