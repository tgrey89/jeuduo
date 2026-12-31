/* Affichage pendant le match : score, boutons, repères, conseils, jauges. */
import * as THREE from 'three';
import { creerReperes } from '../reperes.js';
import { creerAide, presDuBut } from '../aide.js';
import { son } from '../son.js';
import { VUE } from '../reglages/camera.js';
import { $, P, SIM, cl } from '../partie/base.js';
import { C, isGK, save } from '../partie/sauvegarde.js';
import { etat, inp } from '../partie/etat.js';
import { ZONE, cam } from './scene.js';
import { kitAdverse, lum, main } from '../partie/tenues.js';
import { banner, titre } from './annonces.js';
import { camMode, joueSeance } from './camera.js';
import { doigts, held, mode0, sa } from '../commandes/doigts.js';
import { defending, mot, motS, motT, powOf } from '../commandes/appuis.js';
import { goalView, gv } from '../commandes/visee.js';
import { skDone } from '../commandes/gestes.js';
import { BOUTONS, PRET } from '../commandes/ordres.js';
import { df } from '../partie/deroule.js';

const { PRESSE_M, NOM_M } = VUE;
let radN = 0;
const SANS_REPONSE = {
  horsjeu: 'VOUS ÉTIEZ HORS-JEU',
  loin: 'TROP LOIN',
  pres: 'TROP PRÈS',
  bouche: 'PASSE COUPÉE : BOUGEZ',
};
let appelVu = null; // dernier appel de balle dont le résultat a été affiché
const rad = $('rad');
const REP = creerReperes({ carte: rad, point: $('bal') });
const AIDE = creerAide({ bulle: $('aide'), garder: save });
function conseille(dt, mode) {
  const h = etat.w.human,
    ballon = etat.w.owner === h && etat.w.mode === 'play';
  AIDE.cache(!C.aide || !gv.hidden);
  if (!C.aide || (etat.w.mode !== 'play' && !etat.w.train)) return AIDE.ferme();
  C.vus = C.vus || {};
  AIDE.image(dt, C.vus, {
    mode,
    gardien: h.line === 'G',
    seance: !!etat.w.train,
    ballon: ballon && h.line !== 'G',
    but: ballon && presDuBut(h, etat.w.dir, P.HL),
    presse: ballon && etat.w.players.some((p) => p.team === 1 && Math.hypot(p.x - h.x, p.z - h.z) < PRESSE_M),
    court: Math.hypot(inp.mx, inp.mz) > 0.3,
    zone: !!ZONE.place(),
    mouille: etat.meteo !== 'sec',
  });
}
/* couleur visible d'un maillot : celle du motif s'il est presque noir */
const couleurCarte = (k) => (lum(main(k)) < 0.12 ? k.mot : main(k));
export const v3 = new THREE.Vector3();
const tag = $('tag');
const tagB = tag.querySelector('.jus b');
const tagM = tag.querySelector('.match b');
const LB = {
  a: ['PASSE', 'PROF.', 'CENTRE', 'TIR'],
  m: ['APPEL', 'APPEL PROF.', 'DEMANDE CENTRE', 'TIRE !'],
  d: ['CONTENIR', 'GARDIEN', 'GLISSÉ', 'DEBOUT'],
  g: ['SE PLACER', 'SORTIR', 'PIEDS', 'PLONGER'],
  h: ['PASSE', 'PROF.', 'LONG', 'DÉGAGER'],
  t: ['REMISE', 'LOIN', '', ''], // à la main, centre et tir n'ont pas de sens
};
let curL = null;
const tx = (e, v) => {
  if (e._v !== v) {
    e._v = v;
    e.textContent = v;
  }
};
export const st = (e, k, v) => {
  const q = '_' + k;
  if (e[q] !== v) {
    e[q] = v;
    e.style[k] = v;
  }
};
export function hud(dt) {
  const m = (etat.w.clock / etat.w.halfLen) * 45,
    lim = etat.w.half * 45,
    mm = Math.min(m, lim);
  tx(
    $('ck'),
    etat.w.train
      ? isGK()
        ? etat.w.hs.saves + '/' + (etat.w.hs.saves + etat.w.hs.conceded)
        : etat.w.hs.goals + '/' + etat.w.hs.shots
      : String(Math.floor(mm)).padStart(2, '0') + ':' + String(Math.floor((mm % 1) * 60)).padStart(2, '0'),
  );
  tx(
    $('sc'),
    etat.w.train
      ? 'SÉANCE'
      : etat.w.score.join(' - ') +
          (etat.w.so ? ' (' + etat.w.so.r.map((r) => r.filter((x) => x).length).join('-') + ')' : ''),
  );
  {
    const f = etat.w.feu,
      k = etat.w.mom,
      E = $('mom');
    E.hidden = !!etat.w.train || !!etat.w.so;
    if (!E.hidden) {
      st(E.children[0], 'width', Math.round((f[0] > 0 ? f[0] / 10 : k[0]) * 50) + '%');
      st(E.children[1], 'width', Math.round((f[1] > 0 ? f[1] / 10 : k[1]) * 50) + '%');
      E.classList.toggle('f0', f[0] > 0);
      E.classList.toggle('f1', f[1] > 0);
    }
    if (df && etat.phase === 'play') {
      const v = Math.min(df.n, df.f(etat.w.hs, etat.w) | 0);
      tx($('dfi'), (etat.dfOk ? '✓ ' : '') + df.t + (df.n > 1 ? ' ' + v + '/' + df.n : ''));
      if (!etat.dfOk && v >= df.n) {
        etat.dfOk = true;
        $('dfi').classList.add('oui');
        banner('Défi réussi', df.t, 1.5);
        son.foule('appl', 0.6);
      }
    }
  }
  /* tant que c'est à vous de jouer, la consigne reste ; elle s'efface dès que vous armez */
  if (
    etat.w.restart &&
    etat.w.restart.taker === etat.w.human &&
    etat.w.mode === 'restart' &&
    !etat.w.train &&
    !etat.w.so
  ) {
    const arme = BOUTONS.some(([, k]) => held[k] >= 0);
    if (arme) titre.bt = Math.min(titre.bt, 0.01);
    else if (titre.bt < 0.3 && /^À vous/.test($('ban').children[1].textContent)) titre.bt = 0.3;
  }
  if (titre.bt > 0 && (titre.bt -= dt) <= 0) $('ban').classList.remove('on');
  if (etat.phase !== 'play') {
    $('bal').hidden = $('aide').hidden = true;
    return;
  }
  if (++radN % 3 === 0)
    REP.miniCarte(
      etat.w,
      cam,
      [couleurCarte(C.club.kit), couleurCarte(kitAdverse)],
      etat.w.so ? '0' : C.mini,
      ZONE.place(),
    );
  const cel = etat.w.mode === 'goal';
  if (cel) gv.hidden = true;
  const spectateur = !!etat.w.so && !joueSeance();
  $('pad').hidden = tag.hidden = cel || spectateur;
  if (C.repere && !cel && !etat.w.so) REP.ballon(etat.w, cam, SIM.ballonPour(etat.w, 0), camMode() === 'pro');
  else $('bal').hidden = true;
  {
    const r = etat.w.restart;
    $('pad').classList.toggle('clair', !!r && r.taker === etat.w.human && (r.type === 'penalty' || !!r.wall));
  }
  const h = etat.w.human,
    d = defending(),
    mate = etat.w.owner && etat.w.owner !== h && etat.w.owner.team === 0,
    gk = h.line === 'G',
    L =
      etat.w.restart && etat.w.restart.type === 'touche' && etat.w.restart.taker === h
        ? LB.t
        : gk
          ? d
            ? LB.g
            : mate
              ? LB.m
              : LB.h
          : d
            ? LB.d
            : mate
              ? LB.m
              : LB.a;
  {
    const o = etat.w.owner === h;
    if (o && !doigts.avaitB && etat.w.mode === 'play' && (curL === LB.d || curL === LB.g))
      doigts.gagne = performance.now();
    doigts.avaitB = o;
  }
  if (L !== curL) {
    curL = L;
    ['bPass', 'bThru', 'bCross', 'bShoot'].forEach((id, i) => {
      const e = $(id);
      e.firstElementChild.textContent = L[i];
      e.classList.toggle('sm', L[i].length > 6);
      e.hidden = !L[i];
    });
  }
  {
    const e = $('bSkill'),
      t =
        gk || mate || L === LB.t || (etat.w.restart && etat.w.restart.taker === h)
          ? ''
          : doigts.fleches
            ? doigts.fleches
            : d || etat.w.owner !== h
              ? 'ÉPAULE'
              : doigts.skAt >= 0 && !skDone
                ? 'PROTÉGER'
                : 'GESTE';
    if (e.dataset.t !== t) {
      e.dataset.t = t;
      e.hidden = !t;
      e.firstElementChild.textContent = t;
      e.classList.toggle('sm', t.length > 6);
    }
  }
  if (etat.w.appel !== appelVu) {
    appelVu = etat.w.appel;
    if (appelVu && appelVu.sourd) mot('IL NE VOUS VOIT PAS');
  }
  if (appelVu && appelVu.echec !== undefined && !appelVu.dit) {
    appelVu.dit = true;
    mot(SANS_REPONSE[appelVu.echec] || 'PASSE IMPOSSIBLE');
  }
  conseille(dt, L === LB.m ? 'appui' : L === LB.d ? 'defense' : L === LB.g ? 'gardien' : '');
  let pk = null;
  if (d)
    for (const k in held)
      if (held[k] >= 0 && mode0[k] !== 'def') {
        if (mode0[k] === 'att') mot('BALLON PRIS');
        held[k] = -1; // ballon perdu pendant l'appui : la frappe est annulée
        sa.on = false;
      }
  for (const k in held) if (held[k] >= 0 && mode0[k] === 'att') pk = k;
  const pe = $('pw');
  pe.classList.toggle('on', !!pk && !mate);
  {
    const v = goalView(pk === 'shoot' && !mate);
    rad.hidden = v;
  }
  if (pk) {
    const q = powOf(pk),
      z = pk !== 'shoot' ? '' : q < 0.3 ? 'mou' : q > 0.74 ? 'trop' : '';
    pe.firstElementChild.style.width = q * 100 + '%';
    if (pe._z !== z) {
      pe._z = z;
      pe.classList.toggle('mou', z === 'mou');
      pe.classList.toggle('trop', z === 'trop');
    }
    pe.classList.toggle('tir', pk === 'shoot');
  }
  const { scale } = etat.figs[etat.w.players.indexOf(h)];
  v3.set(h.x, NOM_M * scale + h.saut, h.z).project(cam);
  st(
    tag,
    'transform',
    'translate3d(' +
      cl(((v3.x + 1) / 2) * innerWidth, 30, innerWidth - 30).toFixed(1) +
      'px,' +
      cl(((1 - v3.y) / 2) * innerHeight, 60, innerHeight - 20).toFixed(1) +
      'px,0) translate(-50%,-100%)',
  );
  const of = SIM.offsideNow(etat.w, h);
  tag.classList.toggle('off', !!of);
  titre.cardT -= dt;
  $('card').hidden = !(titre.cardT > 0);
  const prevu = SIM.enAttente(etat.w);
  if (prevu !== doigts.prevuVu) {
    doigts.prevuVu = prevu;
    for (const [id, k] of BOUTONS) $(id).classList.toggle('pret', k === prevu);
  }
  tx(tag.firstElementChild, performance.now() < motT ? motS : of ? 'HORS-JEU' : prevu ? PRET[prevu] : C.name);
  st(tagB, 'width', Math.round(h.jus * 50) * 2 + '%');
  st(tagM, 'width', Math.round(h.stamina * 50) * 2 + '%');
  tag.classList.toggle('vide', !!h.aBout);
}
