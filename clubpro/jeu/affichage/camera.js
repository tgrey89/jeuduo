/* Caméras du match et des menus. */
import * as THREE from 'three';
import { balance, creerFlou } from '../effort.js';
import { CADRES_MENU, EFFET_SPRINT, MENU_SEUL, VISAGE_CM, VUE, VUES } from '../reglages/camera.js';
import { CADRE, cadreCote, degageBas } from '../cadrage.js';
import { $, P, SIM, cl, damp } from '../partie/base.js';
import { C, save } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { R, cam } from './scene.js';
import { nombreEquipe } from '../partie/effectif.js';
import { banner } from './annonces.js';
import { doigts } from '../commandes/doigts.js';

const { BALLON_PROCHE_M, BAS_LIBRE, SECOUSSE, SPRINT_COURT, SPRINT_LONG, SUIVI_PRO } = VUE;
const cp = new THREE.Vector3(5, 1.6, 6);
export const ct = new THREE.Vector3();
const tp = new THREE.Vector3();
const tt = new THREE.Vector3();
let fov = 30;
let tf = 30;
export const flou = creerFlou(R);
const CALME = matchMedia('(prefers-reduced-motion:reduce)').matches; // réglage du téléphone : pas de secousse
export const portrait = () => innerWidth / innerHeight < 1.1;
export const camMode = () =>
  etat.w && etat.w.human.line === 'G'
    ? C.camG || 'pro'
    : C.cam || (portrait() || (etat.w && etat.w.train) ? 'pro' : 'tele');
export function nextCam() {
  const o = ['tele', 'pro', 'large'];
  {
    const v = o[(o.indexOf(camMode()) + 1) % 3];
    if (etat.w && etat.w.human.line === 'G') C.camG = v;
    else C.cam = v;
  }
  save();
  banner('Caméra ' + { tele: 'télé', pro: 'joueur', large: 'tactique' }[camMode()], '', 0.8);
  etat.snap = true;
}
/* tirs au but : votre joueur n'est ni le tireur ni le gardien visé ; la caméra se place derrière le tireur */
export const joueSeance = () =>
  (etat.w.restart && etat.w.restart.taker === etat.w.human) ||
  (etat.w.human.line === 'G' && etat.w.so.live && etat.w.so.T !== etat.w.human.team);
const vueTireur = () =>
  etat.w.so && etat.w.so.i > 0 && !(etat.w.human.line === 'G' && etat.w.so.T !== etat.w.human.team);
let dos = 0;
const { portrait: PV, paysage: PH } = VUES.joueur;
let zk = 0.5;
export let vit = 0; // part de sprint, 0 à 1, plus forte quand il dure
export let pointe = 0; // départ de sprint, 0 à 1 : flou seulement, la caméra ne tremble pas
export let epuise = 0; // part de fatigue visible, 0 à 1
export function camera(b, h, dt, t) {
  vit = damp(
    vit,
    etat.phase === 'play' && etat.w && etat.w.mode === 'play' && (h.sprinting || h !== etat.w.human)
      ? cl((Math.hypot(h.vx, h.vz) - EFFET_SPRINT.debut) / EFFET_SPRINT.etendue, 0, 1) *
          (SPRINT_COURT + SPRINT_LONG * SIM.effortLong(h))
      : 0,
    2.6,
    dt,
  );
  const part = etat.phase === 'play' && etat.w && etat.w.mode === 'play' && h.sprinting && Math.hypot(h.vx, h.vz) > 2;
  pointe = damp(pointe, part ? SIM.departDe(h) : 0, part ? 9 : 5, dt);
  const enJeu = etat.phase === 'play' && etat.w && !etat.w.train && h === etat.w.human;
  epuise = damp(epuise, enJeu ? SIM.fatigueDe(h) : 0, enJeu ? 1.6 : 6, dt);
  const po = portrait();
  const tireur = !!etat.w && etat.phase === 'play' && vueTireur();
  if (etat.phase === 'menu' || !etat.w) {
    const cadre = etat.page === 'moi' && $('moi').classList.contains('gabarit') ? 'gabarit' : etat.page;
    const visage = etat.visages.enPied() ? 'enPied' : etat.visages.essai() ? 'visage' : 'scan';
    const V = [...(CADRES_MENU[cadre === 'scan' ? visage : cadre] || CADRES_MENU.autre)[po ? 'portrait' : 'paysage']];
    if (etat.page === 'menu' && po && nombreEquipe() === 1) V[4] = MENU_SEUL;
    const { cm } = etat.visages.essai() || {};
    if (cadre === 'scan' && visage === 'visage' && cm) {
      V[1] += (cm - VISAGE_CM) / 100;
      V[2] += (cm - VISAGE_CM) / 100;
    }
    const a = etat.page === 'menu' && po ? Math.sin(t * 0.16) * 0.06 : 0.1 + Math.sin(t * 0.16) * 0.09,
      [d, hy, ly, fv, nx, ny] = V,
      H = Math.tan(fv * 0.00873) * d,
      rx = Math.cos(a),
      rz = -Math.sin(a),
      o = (-nx * H * innerWidth) / innerHeight;
    tp.set(Math.sin(a) * d + rx * o, hy - ny * H, Math.cos(a) * d + rz * o);
    tt.set(rx * o, ly - ny * H, rz * o);
    tf = fv;
  } else if (etat.phase === 'replay') {
    const g = etat.rp.side * P.HL;
    tp.set(etat.rp.cx * 13.5, 3.1, g - etat.rp.side * 15);
    tt.set(b.x * 0.82, 0.75 + b.y * 0.4, b.z * 0.72 + g * 0.28);
    const d = tp.distanceTo(tt);
    tf = cl((po ? 620 : 430) / d, 24, po ? 62 : 46);
  } else if (etat.w.mode === 'goal' && etat.w.modeT < 3.3 && etat.w.shotBy) {
    const s = etat.w.shotBy;
    tp.set(s.x * 0.72, 1.9, s.z + (s.z > 0 ? -1 : 1) * 7.5);
    tt.set(s.x, 1.15, s.z);
    tf = po ? 44 : 32;
  } else if (
    tireur ||
    (etat.w.restart &&
      etat.w.restart.taker === h &&
      (etat.w.restart.type === 'penalty' || (etat.w.restart.type === 'cf' && etat.w.restart.wall)))
  ) {
    /* tirs au but : cadre fixe sur le point de penalty, le ballon part sans que la caméra bouge */
    const o = tireur ? { x: 0, z: 9 - P.HL } : b,
      g = tireur ? -P.HL : etat.w.dir * P.HL,
      dx = -o.x * 0.6,
      dz = g - o.z,
      l = Math.hypot(dx, dz) || 1;
    /* un bot prend son élan : la caméra recule pour le montrer en entier */
    const elan = tireur && (etat.w.restart ? etat.w.restart.taker : etat.w.shotBy) !== h,
      recul = elan ? VUES.penalty.reculElan : VUES.penalty.recul,
      cote = elan && po ? 0.4 : 1.5;
    const sd = C.left ? 1 : -1,
      ox = (-dz / l) * sd,
      oz = (dx / l) * sd;
    tp.set(o.x - (dx / l) * recul - ox * cote, 3.1, o.z - (dz / l) * recul - oz * cote);
    tt.set(o.x + (dx / l) * 9 - ox * 0.2, 0.9, o.z + (dz / l) * 9 - oz * 0.2);
    tf = po ? 52 : 36;
  } else if (camMode() === 'tele') {
    const a = po ? 6 : C.left ? 12 : 1.5,
      q = po ? 6 : C.left ? 1.5 : 12,
      z = cl(cl(cl(b.z + cl((h.z - b.z) * 0.42, -8, 8), -28, 28), h.z - q, h.z + a), -34, 34),
      x = b.x + cl((h.x - b.x) * 0.4, -6, 6);
    const pr = cl((Math.max(x, h.x) - 4) / 17, 0, 1);
    tf =
      (po
        ? VUES.tele.champ.portrait
        : (innerHeight < 360 ? VUES.tele.champ.petit : VUES.tele.champ.paysage) + Math.max(0, x) * 0.14) -
      (po ? 4 : 2.6) * vit +
      (po ? 5 : 4) * pr;
    /* le joueur et le ballon restent toujours cadrés, même collés à la touche du côté de la caméra */
    const hf = tf * 0.00873,
      mg = po ? 0.36 : 0.42,
      bas = (p) => Math.atan2(VUES.tele.hauteur, VUES.tele.recul - p.x) - Math.atan(mg * Math.tan(hf)),
      T0 = Math.atan2(11.85, VUES.tele.recul - (cl(x, -14, 14) * 0.62 - 1.9)),
      T = Math.max(T0, bas(h), Math.abs(b.x - h.x) < 13 ? bas(b) - 0.02 : 0),
      lg = ((Math.tan(hf) * innerWidth) / innerHeight) * Math.hypot(VUES.tele.recul - h.x, VUES.tele.hauteur) * 0.72,
      zz = cl(z, h.z - lg, h.z + lg);
    tp.set(VUES.tele.recul, VUES.tele.hauteur, zz * (0.9 + 0.1 * pr));
    tt.set(VUES.tele.recul - 11.85 / Math.tan(T), 0.75, zz);
  } else if (camMode() === 'large') {
    const A = etat.w.dir,
      q = cl(b.z * -A, -34, 30);
    /* recul : le joueur reste au-dessus des boutons, même loin derrière le ballon (gardien) */
    const m = po ? 4 : h.line === 'G' ? 5 : 13,
      recul = po ? 5 : 6.5,
      cx = cl(b.x * 0.6, h.x - m, h.x + m),
      hz = h.z * -A,
      q2 = cl(q, hz - recul, hz + (po ? 9 : 7));
    tp.set(po ? cx : cx * 0.85, VUES.large.hauteur, (q2 + VUES.large.recul) * -A);
    tt.set(cx, 0, (q2 - 3) * -A);
    tf = (po ? VUES.large.champ.portrait : VUES.large.champ.paysage) - 4 * vit;
  } else if (h.line === 'G' && camMode() === 'pro') {
    const g = -etat.w.dir * P.HL;
    /* la cage est masquée : la caméra peut reculer derrière la ligne ; plus loin et plus haut en vertical */
    let z = h.z - etat.w.dir * (po ? 5.4 : 4.2);
    if ((z - g) * etat.w.dir < (po ? -4.6 : -2.6)) z = g - etat.w.dir * (po ? 4.6 : 2.6);
    tf = po ? 62 : 50;
    /* il regarde vers le ballon, mais le gardien reste dans l'image, même en vertical */
    /* en plongeon, on suit le corps et non l'endroit d'où il est parti */
    const lx = h.x + (h.dv && h.dv.ph < 2 ? h.dv.gx : 0),
      px = lx * 0.85,
      recul = Math.max(1.5, Math.abs(h.z - z)),
      bord = Math.tan(tf * 0.00873) * (innerWidth / innerHeight) * 0.5,
      lui = (lx - px) / recul,
      vise = (cl(b.x, -14, 14) * 0.45 + lx * 0.3 - px) / 14;
    tp.set(px, po ? 2.7 : 2.1, z);
    tt.set(px + cl(vise, lui - bord, lui + bord) * 14, po ? -1 : 0.1, z + etat.w.dir * 14);
  } // vue gardien, depuis l'intérieur du but
  else {
    const dx = b.x - h.x,
      dz = b.z - h.z,
      d = Math.hypot(dx, dz),
      k = cl((d - 1.5) / 10, 0, 1);
    const A = etat.w.dir;
    let x = (dx / (d || 1)) * k * 0.75,
      z = ((-A * dz) / (d || 1)) * k * 0.75 - 1;
    if (z > -0.45) z = -0.45;
    z *= -A;
    const l = Math.hypot(x, z);
    x /= l;
    z /= l;
    etat.pd[0] = damp(etat.pd[0], x, 2.4, dt);
    etat.pd[1] = damp(etat.pd[1], z, 2.4, dt);
    const q = Math.hypot(...etat.pd);
    zk = damp(zk, cl(1 - (d - 1.5) / 13, 0, 1), etat.snap ? 1e3 : 1.3, dt);
    dos = damp(dos, cl((-dz * A - 1) / 9, 0, 1), etat.snap ? 1e3 : 1.6, dt); // ballon dans le dos : on recule et on monte
    /* il court vers nous : pas de rapprochement, on recule pour garder le ballon devant lui dans l'image */
    const v0 = Math.hypot(h.vx, h.vz) || 1,
      vers = cl(-(h.vx * etat.pd[0] + h.vz * etat.pd[1]) / (q * v0), -1, 1),
      zoom = vit * cl(1 - 1.6 * Math.max(0, vers), -0.6, 1);
    const D =
        (po ? PV.recul - PV.approche * zk : PH.recul - PH.approche * zk) +
        (po ? 4.5 : 2.5) * dos -
        (po ? PV.sprint : PH.sprint) * zoom,
      Hc =
        (po ? PV.hauteur - PV.descente * zk : PH.hauteur - PH.descente * zk) +
        (po ? 2.4 : 1.2) * dos -
        (po ? 0.8 : 1.3) * zoom; // plus près quand vous avez le ballon, plus large quand il est loin
    tp.set(h.x - (etat.pd[0] / q) * D, Hc, h.z - (etat.pd[1] / q) * D);
    const av = po ? 2.3 + 1.6 * (1 - zk) : innerHeight < 420 ? 4 : 5.2;
    tt.set(h.x + (etat.pd[0] / q) * av + dx * 0.12, 0.7 + 0.25 * zk, h.z + (etat.pd[1] / q) * av + dz * 0.12);
    tf = (po ? PV.champ : PH.champ) + 5 * vit;
  } // en vertical le joueur est cadré plus haut, au-dessus des boutons
  if (
    po &&
    etat.phase === 'play' &&
    etat.w &&
    !tireur &&
    h.line !== 'G' &&
    etat.w.mode !== 'goal' &&
    !(etat.w.restart && etat.w.restart.taker === h)
  )
    cadreCote(tp, tt, Math.tan(tf * 0.00873) * (innerWidth / innerHeight), h, b, P.HW, CADRE[camMode()], dt, etat.snap);
  if (po && etat.w && etat.phase === 'play' && !tireur && camMode() === 'pro' && etat.w.mode !== 'goal') {
    /* la caméra suit avec un peu de retard : on cadre là où ils seront par rapport à elle */
    const ax = h.vx / SUIVI_PRO,
      az = h.vz / SUIVI_PRO,
      jeu = [{ x: h.x + ax, y: 0, z: h.z + az }];
    if (Math.hypot(b.x - h.x, b.z - h.z) < BALLON_PROCHE_M && b.y < 1.5) jeu.push({ x: b.x + ax, y: 0, z: b.z + az });
    degageBas(tp, tt, Math.tan(tf * 0.00873), jeu, BAS_LIBRE);
  }
  const k = etat.snap
    ? 1e3
    : etat.phase === 'replay'
      ? 9
      : camMode() === 'pro' && etat.phase === 'play'
        ? SUIVI_PRO
        : 3.2;
  cp.x = damp(cp.x, tp.x, k, dt);
  cp.y = damp(cp.y, tp.y, k, dt);
  cp.z = damp(cp.z, tp.z, k, dt);
  ct.x = damp(ct.x, tt.x, k * 1.2, dt);
  ct.y = damp(ct.y, tt.y, k * 1.2, dt);
  ct.z = damp(ct.z, tt.z, k * 1.2, dt);
  fov = etat.snap ? tf : damp(fov, tf, 3, dt);
  etat.snap = false;
  cam.position.copy(cp);
  etat.shake = Math.max(0, etat.shake - dt * 2);
  const secousse = etat.phase === 'play' ? SECOUSSE[camMode()] : 1;
  if (etat.shake > 0) {
    cam.position.x += Math.sin(t * 71) * 0.05 * etat.shake * secousse;
    cam.position.y += Math.sin(t * 57) * 0.05 * etat.shake * secousse;
  }
  cam.lookAt(ct);
  if (C.rendu !== '0' && !CALME && etat.phase === 'play') balance(cam, t, vit * secousse, epuise * secousse);
  if (Math.abs(cam.fov - fov) > 0.01) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  const fx = ct.x - cp.x,
    fz = ct.z - cp.z,
    l = Math.hypot(fx, fz) || 1;
  doigts.fwd = [fx / l, fz / l];
  doigts.rgt = [-fz / l, fx / l];
}
