/* Les joueurs à l’écran : visages, tailles, poids, tenues. Une figure par joueur du match. */
import { Figure, autre, trierLesTetes } from '../players.js';
import { tirage } from '../atelier.js';
import { VUE } from '../reglages/camera.js';
import { SIM, cl } from './base.js';
import { C } from './sauvegarde.js';
import { etat } from './etat.js';
import { scene } from '../affichage/scene.js';
import { GK, KIT } from './tenues.js';

const { CRANS_BOT, OR_VEDETTE } = VUE;
/* Nos coéquipiers ; ceux d'en face viennent de leur club. */
const PARTENAIRES = ['BRIVEAU', 'SANKHO', 'TAVERNEL', 'ROSCARD', 'LEVANTI', 'OUMAREK', 'BASTIDE', 'VERCOUR'];
const nomJoueur = (p) => (p.team ? etat.foe.joueurs : PARTENAIRES)[p.slot];
const CH = ['a', 'b', 'c', 'd', 'b', 'a', 'd', 'c'];
const numOf = (p) => (p.isHuman ? C.num : p.num === +C.num && p.team === 0 ? p.num + 20 : p.num);
export const dispose = (f) => {
  scene.remove(f.root);
  f.kitMat.map.dispose();
  f.kitMat.dispose();
  if (f.kitFar) f.kitFar.dispose();
  f.meshes[0].skeleton.dispose();
  f.rendre();
};
/* place du visage dans la liste, pour qu'aucun coéquipier n'ait la même tête que le joueur */
function visageBot(p) {
  const rang = (slot) =>
    ((slot * 3 + p.team * 5) % 8) + (C.mix === 'f' || (C.mix === 'x' && (slot + p.team) % 2) ? 8 : 0);
  const mien = etat.visages.actif() ? -1 : 'abcdefghijklmnop'.indexOf(C.char);
  return autre(p.team === 0 && rang(p.slot) === mien ? rang(+C.pos) : rang(p.slot));
}
const GAB = SIM.gabarit;
export const estFemme = (v) => !!v && String(v.h)[0] === 'f'; // rien tant que les visages se chargent
/* Le poids réglé avec le visage enregistré vaut aussi pour le corps, tant qu'on n'a pas choisi mieux ici. */
export const partDuVisage = () => (etat.visages.actif() ? +etat.visages.actif().f.poids || 0 : 0);
export function gabaritMoi() {
  const femme = estFemme(moi());
  /* un visage en cours de réglage se montre avec sa propre taille */
  const essai = etat.visages.essai();
  if (essai && essai.cm) return { cm: essai.cm, kg: essai.kg, femme };
  const f = partDuVisage();
  if (C.gab && C.gab.f === f) return { cm: C.gab.cm, kg: C.gab.kg, femme };
  const { cm } = C.gab || GAB.habituel(C.prof, femme);
  return { cm, kg: GAB.poidsPour(C.prof, femme, cm, f), femme };
}
const graineDe = (texte) => [...texte].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 2147483647, 7);
/* Tiré au hasard une fois pour toutes : le même joueur garde sa taille d'un match à l'autre. */
export function gabaritBot(p, ami) {
  const femme = estFemme(ami ? ami.v : visageBot(p));
  const choisi = ami && ami.v.f;
  if (choisi && choisi.cm)
    return { cm: choisi.cm, kg: cl(choisi.kg, ...GAB.bornesPoids(p.prof, femme, choisi.cm)), femme };
  const g = GAB.tireGabarit(p.prof, femme, tirage(graineDe('place ' + p.slot + (p.team ? etat.foe.id : 'moi')) + 1));
  if (ami) g.kg = GAB.poidsPour(p.prof, femme, g.cm, +ami.v.f.poids || 0);
  return { ...g, femme };
}
export const corpsDe = (prof, g, crans) => {
  const part = GAB.corpulence(prof, g.femme, g);
  return { cm: g.cm, corpulence: crans ? Math.round(part * crans) / crans : part };
};
/* Visages enregistrés : joueurs de champ d'abord, gardien en dernier. Rend une table « équipe:place ». */
function placeAmis() {
  const places = new Map();
  for (const t of [0, 1]) {
    const libres = [7, 6, 5, 4, 3, 2, 1, 0].filter((s) => t || s !== +C.pos);
    etat.visages
      .bots(t ? 'adv' : 'eq')
      .slice(0, libres.length)
      .forEach((ami, i) => places.set(t + ':' + libres[i], ami));
  }
  return places;
}
export function gabaritsDuMatch() {
  const amis = placeAmis();
  return [0, 1].map((team) =>
    SIM.BOTMV.map((prof, slot) =>
      !team && slot === +C.pos ? gabaritMoi() : gabaritBot({ team, slot, prof }, amis.get(team + ':' + slot)),
    ),
  );
}
/* p : joueur du match, ou { team, slot, line, num, mv, prof } sur l'accueil ; ami : visage enregistré qui prend sa place */
export function figureBot(p, ami, gab) {
  const chaussures = ['#15171b', '#f2f2ee', '#15171b', '#e9e23a', '#ff6b1c', '#1aa3d9', '#f2f2ee'];
  return new Figure({
    gant: p.line === 'G',
    char: CH[(p.slot + p.team * 3) % 8],
    visage: ami ? ami.v : visageBot(p),
    kit: {
      ...(p.line === 'G' ? GK : KIT)[p.team],
      small: true,
      boots: p.vedette ? OR_VEDETTE : chaussures[(p.slot * 5 + p.team * 3) % 7],
      number: ami ? ami.num : numOf(p),
      name: ami ? ami.nom : nomJoueur(p),
    },
    mv: p.mv,
    profil: p.prof,
    ...corpsDe(p.prof, gab, CRANS_BOT),
  });
}
export const nombreEquipe = () => etat.visages.bots('eq').length || Infinity;
export function newFigs() {
  etat.figs.forEach(dispose);
  const amis = placeAmis();
  etat.figs = etat.w.players.map((p, i) => {
    const hu = p.isHuman,
      mo = amis.get(p.team + ':' + p.slot),
      f = hu
        ? new Figure({
            gant: p.line === 'G',
            char: corps(),
            visage: moi(),
            kit: {
              ...(p.line === 'G' ? GK : KIT)[p.team],
              small: false,
              boots: '#f2b705',
              number: numOf(p),
              name: C.name,
            },
            mv: p.mv,
            profil: p.prof,
            ...corpsDe(p.prof, p.gab),
          })
        : figureBot(p, mo, p.gab);
    p.label = hu ? C.name : mo ? mo.nom : nomJoueur(p);
    scene.add(f.root);
    f.fx = { dk: 0, ds: 1, hi: 0, sl: 0, hold: 0, thr: 0 };
    return f;
  });
  trierLesTetes();
}
export const moi = () => etat.visages.actif() || autre(Math.max(0, 'abcdefghijklmnop'.indexOf(C.char)));
export const corps = () => ('abcd'.includes(C.char) ? C.char : 'a');
