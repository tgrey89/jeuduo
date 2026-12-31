/* Déroulé d’un match : début, pause, fin, retour au menu. */
import { son } from '../son.js';
import { adversaire, scoreForfait } from '../championnat.js';
import { heureAccueil, heureDuMatch } from '../heure.js';
import { meteoAccueil, meteoDuMatch } from '../meteo.js';
import { DOMICILE, lieuCoupe, lieuLibre, lieuLigue } from '../lieu.js';
import { $, SIM } from './base.js';
import { C, K, P0, isGK, save } from './sauvegarde.js';
import { etat } from './etat.js';
import { arrow, bring, disc, ring, stadium, tring } from '../affichage/scene.js';
import { setKits } from './tenues.js';
import { dispose, gabaritsDuMatch, newFigs } from './effectif.js';
import { buildMenuFig, equipe } from '../affichage/accueil.js';
import { measCopy, measHTML, measReset } from './mesures.js';
import { held } from '../commandes/doigts.js';
import { layout } from '../commandes/boutons.js';
import { gv } from '../commandes/visee.js';
import { histClear } from './ralenti.js';
import { pleine, setQ } from '../affichage/qualite.js';
import { installe } from './lieu_match.js';
import { fillTac } from '../menus/tactique.js';
import { PG, fillMenu, montreFiche, sheet } from '../menus/menu.js';
import { avisRendu, qEnd } from '../affichage/adaptation.js';
import { journeeLigue, showCup, showLig } from '../menus/competitions.js';

const audio = () => son.start();
export const whistle = (k) => son.sifflet(k === 1 ? 1 : k);
export function editButtons(from) {
  etat.editing = true;
  $('opts').hidden = $('end').hidden = true;
  $('pad').hidden = false;
  $('edit').hidden = false;
  $('iSize').value = (C.bs || 1) * 100;
  layout();
  $('eOk').onclick = () => {
    etat.editing = false;
    save();
    $('edit').hidden = true;
    if (from === 'menu') {
      $('pad').hidden = true;
      $('opts').hidden = false;
    } else {
      etat.phase = 'play';
      pause();
    }
  };
}
export let ligOn = false;
export let df = null;
export let entG = {};
let cupOn = false;
const pick = () => {
  const l = Object.keys(K.CUP.CLUBS).filter((i) => K.CUP.CLUBS[i] !== etat.foe);
  return K.CUP.CLUBS[l[(Math.random() * l.length) | 0]];
};
export function start(ev, train, cup, lig) {
  ligOn = lig === true;
  setQ(C.ql || 0);
  etat.warm = 24;
  train = train === true;
  cupOn = cup === true;
  audio();
  C.lig = C.lig || K.LIGUE.fresh();
  etat.foe = cupOn
    ? K.CUP.CLUBS[K.CUP.foe(C.cup)]
    : ligOn && C.lig.saison
      ? K.CUP.CLUBS[adversaire(C.lig.saison)]
      : pick();
  df = train ? null : K.defi(C.prof, Math.random, C.dfAv, +C.len < 60);
  if (df) C.dfAv = df.id;
  etat.dfOk = false;
  entG = {};
  C.ent = C.ent || {};
  setKits();
  const rendezVous = {
    train,
    tour: cupOn ? C.cup.n : undefined,
    journee: ligOn && C.lig.saison ? C.lig.saison.resultats.length : undefined,
  };
  etat.heure = heureDuMatch(C.heure, rendezVous, Math.random);
  etat.meteo = meteoDuMatch(C.meteo, rendezVous, Math.random);
  etat.w = SIM.create((Date.now() % 1e6) + 1, {
    humanSlot: +C.pos,
    half: train ? 1e5 : +C.len,
    level: ligOn ? K.LIGUE.LV[C.lig.d] : cupOn && C.cup.n === 2 ? Math.min(2, +C.lv + 1) : +C.lv,
    ent: C.ent,
    ko: cupOn,
    prof: C.prof,
    attr: K.simAttr(C.prof, P0()),
    foe: {
      r: etat.foe.r + (ligOn ? K.LIGUE.AJ[C.lig.d] : 0),
      sty: etat.foe.sty,
      sys: etat.foe.sys,
      vedette: etat.foe.vedette,
    },
    nous: { sys: C.sys, sty: C.sty },
    train,
    gab: gabaritsDuMatch(),
    offside: C.off && !train,
    meteo: etat.meteo,
  });
  newFigs();
  etat.lieu = train
    ? DOMICILE
    : ligOn && C.lig.saison
      ? lieuLigue(C.lig.saison)
      : cupOn
        ? lieuCoupe(C.cup)
        : lieuLibre(Math.random);
  installe();
  stadium.deployer();
  equipe.vider();
  if (etat.menuFig) {
    dispose(etat.menuFig);
    etat.menuFig = null;
  }
  histClear();
  etat.wantReplay = false;
  measReset();
  etat.phase = 'play';
  etat.snap = true;
  etat.pd = [0, -1];
  layout();
  for (const i of PG) $(i).hidden = true;
  for (const i of ['sb', 'tools', 'pad', 'rad', 'tag']) $(i).hidden = false;
  $('mom').hidden = train;
  $('dfi').hidden = !df;
  $('dfi').classList.remove('oui');
  try {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  } catch (e) {}
}
export function toMenu() {
  etat.phase = 'menu';
  pleine();
  etat.w = null;
  etat.figs.forEach(dispose);
  etat.figs = [];
  buildMenuFig();
  etat.lieu = DOMICILE;
  etat.heure = heureAccueil(C.heure);
  etat.meteo = meteoAccueil(C.meteo);
  installe();
  sheet('menu');
  for (const i of ['sb', 'tools', 'pad', 'rad', 'bal', 'aide', 'tag', 'rep', 'mom', 'dfi']) $(i).hidden = true;
  ring.visible = tring.visible = arrow.visible = disc.visible = bring.visible = false;
  etat.snap = true;
  fillMenu();
}
export function pause() {
  if (etat.phase !== 'play') return;
  gv.hidden = true;
  etat.phase = 'pause';
  held.pass = held.through = held.cross = held.shoot = -1;
  const e = $('end');
  e.hidden = false;
  e.innerHTML =
    '<h1>Pause</h1>' +
    avisRendu() +
    '<button class="go" id="x1" type="button">Reprendre</button><details>' +
    $('cmd').innerHTML +
    '</details><button class="alt" id="x3" type="button">Régler les boutons</button><button class="alt" id="x4" type="button">' +
    (C.meas ? 'Masquer' : 'Afficher') +
    ' les mesures</button><button class="alt" id="x2" type="button">Quitter le match</button><h2>Système</h2><div class="seg tac" id="pSys"></div><h2>Consigne</h2><div class="seg tac" id="pSty"></div><p id="pTxt"></p>';
  fillTac('pSys', 'pSty', 'pTxt');
  $('x1').onclick = () => {
    e.hidden = true;
    etat.phase = 'play';
  };
  /* le match en cours serait perdu : un premier appui demande confirmation */
  const forfait = ligOn && C.lig.saison && scoreForfait(etat.w.score);
  $('x2').onclick = () => {
    if ($('x2').dataset.sur) {
      if (forfait) journeeLigue(forfait);
      toMenu();
      if (forfait) showLig();
      return;
    }
    $('x2').dataset.sur = 1;
    $('x2').textContent = forfait
      ? `Abandonner : défaite ${forfait.join('-')}. Touchez encore`
      : 'Abandonner ce match ? Touchez encore';
  };
  $('x3').onclick = () => editButtons('pause');
  $('x4').onclick = () => {
    C.meas = !C.meas;
    save();
    etat.phase = 'play';
    pause();
  };
}
export function finish() {
  qEnd();
  const s = etat.w.hs,
    n = Math.min(10, SIM.rating(etat.w) + (etat.dfOk ? 0.8 : 0)),
    st = P0(),
    ov = K.overall(st),
    { gains, exploits } = K.apply(st, C.prof, s, n),
    up = K.overall(st) - ov;
  C.m++;
  C.g += s.goals;
  C.a += s.assists;
  C.sum += n;
  const so = etat.w.so && etat.w.so.r.map((r) => r.filter((x) => x).length);
  let cs = '';
  if (cupOn) {
    cs = K.CUP.play(C.cup, etat.w.win === 0, etat.w.score.join('-') + (so ? ' tab' : ''), Math.random);
    if (cs === 'champion') C.cups++;
  }
  let lg = '';
  const journee = ligOn && C.lig.saison ? journeeLigue(etat.w.score) : '';
  if (ligOn && !journee) {
    lg = K.LIGUE.play(C.lig, etat.w.win === 0 ? 1 : etat.w.win === 1 ? -1 : 0, etat.w.score.join('-'), etat.foe.name);
  }
  let am = '';
  {
    let m = 0;
    for (const k in entG) {
      const v = Math.min(1, (C.ent[k] || 0) * 0.985 + entG[k]);
      if (v - (C.ent[k] || 0) > m && entG[k] > 0.03) {
        m = v - (C.ent[k] || 0);
        am = (etat.w.teams[0][k] || {}).label || '';
      }
      C.ent[k] = +v.toFixed(3);
    }
  }
  const enjeu = journee
    ? journee
    : ligOn
      ? {
          montee: 'Montée en ' + K.LIGUE.NOM[C.lig.d] + ' !',
          descente: 'Descente en ' + K.LIGUE.NOM[C.lig.d],
          maintien: 'Saison finie : maintien en ' + K.LIGUE.NOM[C.lig.d],
          titre: 'Champion de Division 1 !',
        }[lg] ||
        K.LIGUE.NOM[C.lig.d] +
          ' : ' +
          C.lig.pts +
          ' point' +
          (C.lig.pts > 1 ? 's' : '') +
          ' après ' +
          C.lig.j +
          ' match' +
          (C.lig.j > 1 ? 's' : '') +
          ' sur ' +
          K.LIGUE.N
      : '';
  save();
  etat.phase = 'end';
  const ps = Math.round((etat.w.poss[0] / (etat.w.poss[0] + etat.w.poss[1] || 1)) * 100),
    gk = isGK();
  setTimeout(() => {
    if (etat.phase !== 'end') return;
    for (const i of ['pad', 'rad', 'bal', 'aide', 'tag', 'tools', 'mom', 'dfi']) $(i).hidden = true;
    const e = $('end');
    e.hidden = false;
    const [a, b] = etat.w.score;
    const r = (x, l, y) => `<span class="num">${x}</span><span>${l}</span><span class="num">${y}</span>`;
    e.innerHTML = `${cs === 'champion' ? '<h1 class="tro">Coupe gagnée !</h1>' : ''}<h1>${etat.w.win === 0 ? 'Victoire' : etat.w.win === 1 ? 'Défaite' : 'Match nul'} ${a} - ${b}${so ? `, ${so.join(' à ')} aux tirs au but` : ''}</h1>${enjeu ? `<p class="enj">${enjeu}</p>` : ''}${df ? `<p class="dfi ${etat.dfOk ? 'oui' : ''}">Défi ${etat.dfOk ? 'réussi' : 'manqué'} : ${df.t}${etat.dfOk ? ' (+0,8 sur la note)' : ''}</p>` : ''}${am ? `<p>${am} vous cherchera davantage au prochain match.</p>` : ''}<div class="note"><span class="num">${n.toFixed(1).replace('.', ',')}</span><p>Votre note. ${gk ? `Arrêts : ${s.saves}. Buts encaissés : ${s.conceded}.` : `Buts : ${s.goals}. Passes décisives : ${s.assists}.`} Passes réussies : ${s.passOk} sur ${s.passes}. Ballons récupérés : ${s.tackles + s.inter + s.duels}. Dribbles réussis : ${s.beat} sur ${s.skills}.</p></div><div class="st">${r(etat.w.shots[0], 'Tirs', etat.w.shots[1])}${r(etat.w.onTarget[0], 'Cadrés', etat.w.onTarget[1])}${r(ps + '%', 'Possession', 100 - ps + '%')}${r(etat.w.fouls[0], 'Fautes', etat.w.fouls[1])}${r(etat.w.cards[0], 'Cartons jaunes', etat.w.cards[1])}</div><h2>Progression${up > 0 ? `, général +${up}` : ''}</h2>${exploits.map((x) => `<p class="exp">${x.t} : ${K.LABEL[x.k]} progresse plus vite</p>`).join('')}<div id="attrs2" class="fiche"></div><button class="go" id="x1" type="button">${cs ? (cs === 'suite' ? 'Suite de la coupe' : 'Voir le tableau') : ligOn ? 'Suite du championnat' : 'Rejouer'}</button><h2>Mesures sur ce téléphone</h2>${avisRendu()}${measHTML()}<button class="alt" id="x5" type="button">Copier les mesures</button><button class="alt" id="x2" type="button">Menu</button>`;
    montreFiche('attrs2', gains);
    $('x5').onclick = (e) => measCopy(e.target);
    $('x1').onclick = cs
      ? () => {
          toMenu();
          showCup();
        }
      : ligOn
        ? () => {
            toMenu();
            showLig();
          }
        : start;
    $('x2').onclick = toMenu;
  }, 1800);
}
