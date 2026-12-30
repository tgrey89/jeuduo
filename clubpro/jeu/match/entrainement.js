/* Entraînement. */
import { P, clamp, ev, xOf, zOf } from './base.js';
import { place } from './match.js';
import { clearPlay, setMode } from './arrets.js';

/* ---------- Entraînement : ballon au pied face au gardien, partenaires présents, pas de défenseurs ---------- */
function trainReset(w) {
  clearPlay(w);
  const h = w.human,
    b = w.ball,
    r = w.rnd,
    D = 12 + r() * 12;
  if (h.line === 'G') {
    trainKeeper(w);
    return;
  }
  w.inGoal = 0;
  w.restart = null;
  w.trainT = 0;
  setMode(w, 'play');
  for (const p of w.players) {
    if (p.team === 1 && p.line !== 'G') place(p, (p.slot % 2 ? 1 : -1) * (P.HW + 2.3), (p.slot - 4) * 6);
    else if (p.line === 'G') place(p, 0, zOf(p.team, 1.5));
    else place(p, xOf(0, p.bu), zOf(0, Math.min(60, p.bv + 18)));
  }
  place(h, (r() - 0.5) * 22, -P.HL + D);
  b.x = h.x;
  b.z = h.z - 0.45;
  b.y = P.R;
  b.vx = b.vy = b.vz = 0;
  b.spin = 0;
  w.pbx = b.x;
  w.pbz = b.z;
  w.pby = b.y;
  w.owner = h;
  w.possTeam = 0;
  w.trainK = w.kickId;
  h.stamina = h.jus = 1;
  ev(w, 'serie');
}

/* Séance du gardien : les tirs commencent de loin et doucement, puis se durcissent à chaque arrêt et s'adoucissent à
   chaque but. trainNiv : 0 à 1. */
const PAR_ARRET = 0.08;
const PAR_BUT = 0.12;
const DISTANCE_M = [19, 13]; // du but, au premier niveau puis au dernier
const FORCE = [0.62, 1]; // part de la vitesse d'un tir de match
const CADRE = 0.6; // part de l'erreur habituelle : on est là pour arrêter des tirs
const entre = ([a, b], k) => a + (b - a) * k;

function niveauSeance(w) {
  const { saves, conceded } = w.hs;
  const vus = w.trainVus || { saves: 0, conceded: 0 };
  const pas = PAR_ARRET * (saves - vus.saves) - PAR_BUT * (conceded - vus.conceded);
  w.trainNiv = clamp((w.trainNiv || 0) + pas, 0, 1);
  w.trainVus = { saves, conceded };
  w.trainTir = { force: entre(FORCE, w.trainNiv), cadre: CADRE };
}

function trainKeeper(w) {
  niveauSeance(w);
  const h = w.human,
    b = w.ball,
    r = w.rnd,
    a = w.teams[1][6];
  w.inGoal = 0;
  w.restart = null;
  w.trainT = 0;
  setMode(w, 'play');
  for (const p of w.players)
    if (p !== h && p !== a) place(p, (p.slot % 2 ? 1 : -1) * (P.HW + 2.2), (p.slot - 4) * 6 + (p.team ? 1 : 0));
  place(h, 0, zOf(0, 1.5));
  place(a, (r() - 0.5) * 16, P.HL - entre(DISTANCE_M, w.trainNiv) - (r() - 0.5) * 4);
  b.x = a.x;
  b.z = a.z + 0.45;
  b.y = P.R;
  b.vx = b.vy = b.vz = 0;
  b.spin = 0;
  w.pbx = b.x;
  w.pbz = b.z;
  w.pby = b.y;
  w.owner = a;
  w.possTeam = 1;
  w.trainK = w.kickId;
  w.trainWait = 1 + r() * 1.4;
  ev(w, 'serie');
}

export { trainReset };
