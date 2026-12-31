/* Ce que le match annonce (tirs, buts, fautes) devient geste, son et titre. */
import { son } from '../son.js';
import { P, SIM, cl } from './base.js';
import { C, K } from './sauvegarde.js';
import { etat } from './etat.js';
import { stadium } from '../affichage/scene.js';
import { annonceLieu, chez, cname } from './tenues.js';
import { banner, titre } from '../affichage/annonces.js';
import { M } from './mesures.js';
import { mot } from '../commandes/appuis.js';
import { HIST, NOMG, histClear } from './ralenti.js';
import { df, entG, finish, ligOn, whistle } from './deroule.js';

const RN = {
  cf: 'Coup franc',
  penalty: 'Penalty',
  touche: 'Touche',
  corner: 'Corner',
  '6m': 'Sortie de but',
  kickoff: "Coup d'envoi",
};
const swing = (i, kind, at, mir) => {
  const by = etat.w.ball.y;
  if (kind === 'shot' && by > 0.5 && by < 1.3 && !etat.w.restart) kind = 'volee';
  if (kind === 'volee') etat.figs[i].play('volee', at, !mir);
  else if (kind === 'tete') etat.figs[i].play('tete', at, mir);
  else
    etat.figs[i].play(kind === 'pass' || kind === 'through' ? 'pass' : etat.w.kickId & 1 ? 'shot' : 'shot2', at, mir);
  const q = HIST[HIST.length - 1];
  if (q) q.k = [i, kind, mir, at];
};
export function events() {
  for (const e of etat.w.events) {
    const r = etat.w;
    if (e.type === 'windup') swing(etat.w.players.indexOf(e.p), e.kind, e.T, e.mirror);
    else if (e.type === 'kick') {
      const i = etat.w.players.indexOf(e.p),
        p = e.p,
        f = etat.figs[i],
        deLaTete = e.kind !== 'throw' && !e.wound && !p.acro && etat.w.ball.y > 1.35 && p.line !== 'G';
      son.frappe(e.speed, etat.w.ball.x, etat.w.ball.z, deLaTete ? 'tete' : e.kind);
      if (p.isHuman && M.t0) {
        const d = performance.now() - M.t0;
        M.lat.push(d);
        M.t0 = 0;
      }
      if (p.acro || (p.jumpT > 0 && etat.w.ball.y > 1.2)) {
      } else if (e.kind !== 'throw' && !e.wound && etat.w.ball.y > 1.35 && p.line !== 'G')
        swing(i, 'tete', 0.05, false);
      else if (e.kind !== 'throw' && !e.wound) {
        const lx = (etat.w.ball.x - p.x) * p.fz - (etat.w.ball.z - p.z) * p.fx;
        swing(i, e.kind, 0.05, lx > 0.06);
      }
      if (e.kind === 'shot') etat.ex = Math.max(etat.ex, 0.55);
    } else if (e.type === 'but') {
      const tireur = etat.w.lastKicker,
        p = etat.w.shotBy || (tireur && tireur.team === e.team ? tireur : null),
        contre = !p && tireur && tireur.line !== 'G';
      if (e.team === 0 && !etat.w.train) {
        if (e.assist && p) entG[p.slot] = (entG[p.slot] || 0) + 0.12;
        else if (p === etat.w.human && etat.w.shotAssist)
          entG[etat.w.shotAssist.slot] = (entG[etat.w.shotAssist.slot] || 0) + 0.08;
      }
      banner(
        'BUT !',
        (p ? p.label + ' ' : contre ? 'Contre son camp ' : '') +
          Math.max(1, Math.floor((etat.w.clock / etat.w.halfLen) * 45)) +
          "'" +
          (e.assist ? ' (votre passe)' : ''),
        3,
      );
      etat.ex = chez(e.team) ? 1 : 0.35;
      etat.shake = 1;
      stadium.hit(etat.w.ball.z, etat.w.ball.x, etat.w.ball.y);
      whistle(1);
      if (HIST.length) HIST[HIST.length - 1].goal = 1;
      etat.wantReplay = !etat.w.train && (+C.len > 60 || e.team === 0);
      son.at('filet', etat.w.ball.x, etat.w.ball.z, 1.2);
      if (chez(e.team)) {
        son.foule('but', 1.05, { d: 0.05 });
        son.foule('appl', 0.5, { d: 4.2 });
      } else {
        son.foule('but', 0.24, { lp: 1500, d: 0.1, pan: 0.7 });
        son.foule('boo', 0.55, { d: 1.2 });
      }
    } else if (e.type === 'tabdebut') {
      whistle(2);
      banner('Tirs au but', 'Cinq chacun, puis mort subite', 2.4);
    } else if (e.type === 'tab') {
      banner(
        e.goal ? 'Marqué !' : e.why === 'arret' ? (e.human ? 'Votre arrêt !' : 'Arrêté !') : 'Raté !',
        (e.team === 0 ? cname() : etat.foe.name) + ' : ' + e.s[e.team] + ' sur ' + etat.w.so.r[e.team].length,
        1.7,
      );
      etat.ex = chez(e.goal ? e.team : 1 - e.team) ? 1 : 0.3;
      whistle(1);
      if (e.goal) son.at('filet', etat.w.ball.x, etat.w.ball.z, 1.1);
      if (etat.ex === 1) son.foule('but', 0.95);
      else son.foule('ooh', 0.9);
      if (e.goal) {
        etat.shake = 0.5;
        stadium.hit(etat.w.ball.z, etat.w.ball.x, etat.w.ball.y);
      }
    } else if (e.type === 'restart' && e.so) {
      histClear();
      etat.snap = true;
      etat.w.players.forEach((p, i) => (etat.figs[i].yaw = Math.atan2(p.fx, p.fz)));
      if (e.human) banner('À vous', 'Gardez TIR, glissez, relâchez', 2);
      else if (e.dive) banner("À vous d'arrêter", 'PLONGER au moment du tir', 2);
      else banner(e.tireur.label, e.team === 0 ? cname() : etat.foe.name, 1.6);
    } else if (e.type === 'restart') {
      if (etat.w.train) {
        if (e.rtype === '6m' || e.rtype === 'corner')
          banner(Math.abs(etat.w.pbx) < 3.6 ? 'Au-dessus' : 'À côté', '', 0.8);
        continue;
      }
      if (e.rtype !== 'kickoff' || etat.w.clock < 1) whistle(1);
      if (e.rtype === 'corner' && chez(e.team)) son.corner();
      if (e.rtype === 'kickoff' && etat.w.clock < 1) {
        banner(
          etat.foe.name + ' (' + (etat.foe.r + (ligOn ? K.LIGUE.AJ[C.lig.d] : 0)) + ')',
          annonceLieu() +
            K.CUP.STY[etat.foe.sty] +
            '\nÀ surveiller : ' +
            etat.w.teams[1][etat.foe.vedette].label +
            (df ? '\nVotre défi : ' + df.t.charAt(0).toLowerCase() + df.t.slice(1) : ''),
          4.2,
          etat.foe,
        );
        etat.snap = true;
        continue;
      }
      if (e.human)
        banner(
          RN[e.rtype],
          e.rtype === 'penalty' || e.rtype === 'cf'
            ? 'À vous : visez, puis TIR ou PASSE'
            : e.rtype === 'touche'
              ? 'À vous : visez, puis REMISE ou LOIN'
              : 'À vous : visez, puis PASSE',
          2,
        );
      else if (e.rtype !== 'kickoff')
        banner(RN[e.rtype], 'Pour ' + (e.team === 0 ? cname() : etat.foe.name), e.rtype === 'penalty' ? 2 : 1);
      etat.snap = e.rtype === 'kickoff';
    } else if (e.type === 'faute') {
      whistle(1);
      etat.snap = false;
      banner(e.pen ? 'Penalty !' : 'Faute', (e.card ? 'Carton jaune pour ' : 'De ') + e.by.label, 1.6);
      titre.note = (e.card ? 'Carton jaune, ' : 'Faute de ') + e.by.label;
      etat.ex = Math.max(etat.ex, 0.7);
      if (e.card) titre.cardT = 2.2;
      if (chez(1 - e.by.team)) son.foule('boo', 0.6, { d: 0.25 });
    } else if (e.type === 'horsjeu') {
      whistle(1);
      banner('Hors-jeu', '', 0.9);
      titre.note = 'Hors-jeu';
    } else if (e.type === 'parade') {
      banner(e.human ? 'Votre parade !' : 'Parade !', '', 1);
      etat.ex = 0.8;
      son.at('gants', etat.w.ball.x, etat.w.ball.z, 1.3);
      son.foule('ooh', etat.w.ball.z * etat.w.dir > 0 ? 1 : 0.6, { d: 0.08 });
      if (chez(etat.w.ball.z * etat.w.dir < 0 ? 0 : 1)) son.foule('appl', 0.75, { d: 0.7 });
    } else if (e.type === 'capte') {
      son.at('gants', etat.w.ball.x, etat.w.ball.z, 1);
      if (chez(e.team)) son.foule('appl', 0.35, { d: 0.3 });
    } else if (e.type === 'arret') {
      banner('Arrêt', '', 0.8);
      etat.ex = 0.5;
      son.at('gants', etat.w.ball.x, etat.w.ball.z, 1);
      if (chez(etat.w.ball.z * etat.w.dir < 0 ? 0 : 1)) son.foule('appl', 0.4, { d: 0.4 });
    } else if (e.type === 'geste') {
      const i = etat.w.players.indexOf(e.p),
        f = etat.figs[i];
      if (e.kind === 'feinte') {
        f.play('shot', 0.3, e.side > 0);
        setTimeout(() => f.cut(), 230);
      } else son.frappe(4, etat.w.ball.x, etat.w.ball.z, 'geste');
      if (e.won && chez(e.p.team) && Math.random() < 0.6) son.foule('ooh', 0.32, { lp: 3000, d: 0.1 });
      if (e.p.isHuman && !e.won) mot(e.rate ? 'GESTE RATÉ' : NOMG[e.kind].toUpperCase());
      if (e.won && e.p.isHuman) {
        banner(NOMG[e.kind] + ' !', (e.combo > 1 ? 'Enchaînement x' + e.combo + ', d' : 'D') + 'éfenseur éliminé', 0.7);
        etat.ex = Math.max(etat.ex, 0.6);
      }
    } else if (e.type === 'epaule') {
      son.at('corps', e.p.x, e.p.z, 1);
      if (e.human && e.win) banner('Duel gagné', '', 0.7);
      else if (e.lost)
        banner(
          'Duel perdu',
          e.protege ? 'Protéger ne dure pas : passez vite' : 'Gardez GESTE pour protéger le ballon',
          1,
        );
    } else if (e.type === 'choc') {
      if (e.f > 3) son.at('corps', e.p.x, e.p.z, cl(e.f * 0.09 - 0.2, 0.05, 0.7));
    } else if (e.type === 'retrait') {
      if (!etat.w.retroDit) {
        etat.w.retroDit = 1;
        banner('Passe en retrait', 'Le gardien la joue au pied', 1.3);
      }
    } else if (e.type === 'feu') {
      if (e.team === 0) {
        etat.w.feux = (etat.w.feux || 0) + 1;
        banner('En feu !', 'Dix secondes : duels, passes et souffle au maximum', 1.6);
        son.foule(chez(0) ? 'but' : 'boo', 0.5);
        etat.ex = 1;
      } else {
        banner(etat.foe.name + ' en feu', 'Cassez leur rythme : tacles et ballon gardé', 1.6);
        son.foule(chez(1) ? 'but' : 'boo', 0.4);
      }
    } else if (e.type === 'chaine') {
      if (e.team === 0) {
        etat.w.serie = Math.max(etat.w.serie || 0, e.n);
        if (e.n >= 5) {
          mot(e.n + ' PASSES DE SUITE');
          if (e.n % 2) son.foule('ooh', 0.2 + 0.05 * Math.min(8, e.n), { lp: 2600 });
        }
      }
    } else if (e.type === 'passOk') {
      const s = etat.w.owner && etat.w.owner.slot;
      if (s != null && !etat.w.train) entG[s] = (entG[s] || 0) + 0.012;
    } else if (e.type === 'devisse') banner('Dévissé', e.fort ? 'Appui trop long' : 'Mal placé', 1.1);
    else if (e.type === 'poteau' || e.type === 'barre') {
      banner(e.type === 'barre' ? 'Barre !' : 'Poteau !', '', 1.1);
      son.at('poteau', etat.w.ball.x, etat.w.ball.z, 1.6);
      son.foule('ooh', 1.15, { d: 0.1 });
      etat.ex = 0.9;
      etat.shake = 0.5;
    } else if (e.type === 'acro') {
      if (e.p.isHuman) banner(e.k === 'retourne' ? 'Retourné !' : 'Tête plongeante !', '', 0.9);
      etat.ex = Math.max(etat.ex, 0.6);
    } else if (e.type === 'acrorate') {
      son.foule('ooh', 0.5);
      if (e.p.isHuman) banner('Manqué', 'Le ballon est passé', 0.9);
    } else if (e.type === 'acrotir') son.foule('ooh', 0.6);
    else if (e.type === 'serie') {
      etat.snap = true;
      histClear();
    } else if (e.type === 'sortie') {
      if (e.team === 0) etat.ex = 0.6;
      const ecart = Math.hypot(Math.max(0, Math.abs(etat.w.ball.x) - P.GW / 2), Math.max(0, etat.w.ball.y - P.GH));
      if (etat.w.shotBy && etat.w.shotBy.team === e.team) son.manque(ecart, chez(e.team) ? 1 : 0.4);
    } else if (e.type === 'tacle' && e.human) banner('Ballon récupéré', '', 0.8);
    else if (e.type === 'block') son.at('corps', etat.w.ball.x, etat.w.ball.z, 0.9);
    if (e.type === 'tacle') {
      const p = e.human ? etat.w.human : etat.w.ball;
      son.at(p.commitT > 0 ? 'glisse' : 'corps', p.x, p.z, p.commitT > 0 ? 0.9 : 0.5);
    } else if (e.type === 'mitemps') {
      whistle(2);
      son.foule('appl', 0.7, { d: 0.8 });
      {
        const a = SIM.analyse(etat.w),
          d = (k) => (k === 'droite' ? 'droite' : 'gauche'),
          t = [];
        if (a.eux) t.push(etat.foe.name + ' vous attend maintenant à ' + d(a.eux));
        else if (a.moi)
          t.push(
            {
              dribble: 'Ils ont compris que vous dribblez : ils gardent leurs distances',
              tir: 'Ils sortent plus vite sur vos tirs',
              passe: 'Ils ferment vos lignes de passe',
            }[a.moi],
          );
        if (a.nous && t.length < 1) t.push('Votre équipe se méfie de leur côté ' + d(a.nous));
        banner('Mi-temps ' + etat.w.score.join(' - '), t[0] || '', 3.3);
      }
    } else if (e.type === 'fin') {
      whistle(3);
      son.foule(chez(etat.w.win) ? 'but' : 'appl', chez(etat.w.win) ? 0.9 : 0.6, { d: 1.6 });
      finish();
    }
  }
  etat.w.events.length = 0;
}
