/* ============================================================
   SIMULATION DU MATCH — aucune dépendance au rendu ni au DOM.
   Entrées : SIM.create(seed,{humanSlot,half}) ; SIM.step(w,{mx,mz,sprint},dt) ; w.cmd = {type:'pass'|'shoot',power,ax,az,ttl}
   Sorties : w.ball, w.players, w.score, w.clock, w.mode, w.events (à vider par l'appelant), w.hs (stats du joueur humain)
   Unités  : mètres, secondes. x = largeur (±22,5), z = longueur (±35). L'équipe 0 attaque vers z négatif.
   ============================================================ */
/* Entrée de la simulation : ce que le jeu et les contrôles peuvent appeler. Le détail est dans match/. */
import { ATT, FORM, P, vOf, xOf, zOf } from './match/base.js';
import { STYLE, SYS, TW, tactique } from './match/equipes.js';
import { create, rating, step } from './match/match.js';
import { offsideLine } from './match/arrets.js';
import { ballonPour } from './match/possession.js';
import { BOTMV, MV, move, suisBallon } from './match/deplacement.js';
import { passSpeed, pickMate } from './match/passes.js';
import { enAttente, shotPlan } from './match/frappes.js';
import { departDe, effortLong, fatigueDe } from './match/endurance.js';
import { zoneConseillee } from './match/zone.js';
import * as gabarit from './match/gabarit.js';
import { ACRO } from './match/acrobaties.js';
import { SK, skillKind } from './match/dribbles.js';
import { analyse, choosePass, passP, worth, xgAt } from './match/lecture.js';
import { aiKeeper, stepPlonge } from './match/gardien.js';

globalThis.SIM = {
  xg: xgAt,
  analyse,
  SYS,
  gardien: (w, k, dt) => {
    suisBallon(w.ball);
    k.lk = w.owner !== k;
    if (k.dv) stepPlonge(w, k, dt);
    aiKeeper(w, k, dt);
  },
  bouge: (p, b, x, z, v, dt) => {
    suisBallon(b);
    move(p, x, z, v, dt);
  },
  STYLE,
  tactique,
  MV,
  BOTMV,
  TW,
  SK,
  ACRO,
  skillKind,
  passP,
  passSpeed,
  offsideLine,
  worth,
  choosePass,
  vOf,
  shotPlan,
  offsideNow: (w, p) =>
    w.offside &&
    w.mode === 'play' &&
    w.owner &&
    w.owner.team === p.team &&
    w.owner !== p &&
    vOf(p.team, p.z) > offsideLine(w, p.team) + 0.25,
  P,
  FORM,
  ATT,
  create,
  step,
  pickMate,
  ballonPour,
  enAttente,
  fatigueDe,
  effortLong,
  departDe,
  gabarit,
  zoneConseillee,
  rating,
  zOf,
  xOf,
};
