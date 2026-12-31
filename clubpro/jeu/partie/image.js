/* Une image du jeu : avance le match, puis place joueurs, lumière, caméra et sons. */
import { son } from '../son.js';
import { VUE } from '../reglages/camera.js';
import { $, P, SIM, cl, damp } from './base.js';
import { C } from './sauvegarde.js';
import { etat, inp } from './etat.js';
import {
  ZONE,
  arrow,
  bring,
  cadreOmbres,
  cam,
  contre,
  disc,
  key,
  post,
  ring,
  scene,
  stadium,
  tring,
} from '../affichage/scene.js';
import { heure } from '../affichage/eclairage.js';
import { imageTemps } from '../affichage/temps.js';
import { camMode, camera, ct, epuise, flou, pointe, vit } from '../affichage/camera.js';
import { montreEquipe } from '../affichage/accueil.js';
import { aim } from '../commandes/appuis.js';
import { drawBall, marks, mv, pose } from '../affichage/pose.js';
import { SKN, endReplay, record, startReplay, touchOf } from './ralenti.js';
import { readInput } from '../commandes/clavier.js';
import { events } from './evenements.js';
import { hud, st, v3 } from '../affichage/tableau.js';

const { DEVANT_CAMERA_M, FLOU_DEPART, VOILE_BORDS } = VUE;
let acc = 0;
let T = 0;
const DT = 1 / 120;
const MB = { x: 0.47, y: P.R, z: 0.22 };
/* sons continus : rumeur selon le danger, rebonds, appuis de votre joueur */
let vyP = 0;
let stepP = 0;
function sons(dt) {
  son.cam = cam;
  const p = etat.phase === 'play' && etat.w && etat.w.mode !== 'end',
    b = etat.w && etat.w.ball;
  let dg = 0;
  if (p) {
    const o = etat.w.owner,
      T = o ? o.team : etat.w.lastTouchTeam,
      d = 35 - Math.abs(b.z),
      at = (b.z * etat.w.dir > 0 ? 0 : 1) === T;
    dg = at ? cl(1 - (d - 8) / 20, 0, 1) * (T === 0 ? 1 : 0.55) : 0;
    if (etat.w.shotLive) dg = 1;
    if (!o && vyP < -1.6 && b.vy > -0.3 * vyP * 0.3 && b.vy > 0 && b.y < 0.4)
      son.at('rebond', b.x, b.z, cl(-vyP * 0.1, 0.1, 0.8), cl(1.15 + vyP * 0.02, 0.85, 1.15));
    vyP = b.vy;
    const f = etat.figs[etat.w.players.indexOf(etat.w.human)];
    if (f) {
      const q = Math.floor(f.phase * 2),
        v = Math.hypot(etat.w.human.vx, etat.w.human.vz);
      if (q !== stepP && v > 2.2) son.at('pas', etat.w.human.x, etat.w.human.z, cl(v * 0.035, 0.06, 0.28));
      stepP = q;
    }
  }
  son.update(dt, { menu: etat.phase === 'menu', pause: etat.phase === 'pause', danger: dg, ex: etat.ex });
}
export function tick(dt, adapt) {
  T += dt;
  let b = MB,
    list = [];
  if (etat.phase === 'menu') {
    if (etat.menuFig) {
      montreEquipe(dt);
      const ya =
        etat.page === 'club'
          ? 0.12 + Math.max(0, Math.sin(T * 0.45)) ** 0.5 * Math.PI * (Math.sin(T * 0.45) > 0 ? 1 : 0)
          : etat.page === 'scan' && etat.visages.essai()
            ? 0.1 + Math.sin(T * 0.7) * 0.75
            : 0.2;
      etat.menuFig.update({ x: 0, z: 0, vx: 0, vz: 0, fx: Math.sin(ya), fz: Math.cos(ya), pose: 'menu', k: 1 }, dt);
      {
        const cy = Math.cos(etat.menuFig.yaw),
          sy = Math.sin(etat.menuFig.yaw),
          o = [-0.4, 0.2];
        b = mv;
        mv.x = o[0] * cy + o[1] * sy;
        mv.y = P.R;
        mv.z = -o[0] * sy + o[1] * cy;
      }
      list = [{ x: 0, z: 0 }];
    }
    etat.ex = damp(etat.ex, 0.12, 1, dt);
  } else if (etat.phase === 'replay') {
    etat.rp.t += dt * 0.5;
    const f = etat.rp.t * 40,
      i = Math.floor(f),
      n = etat.rp.h.length;
    if (i >= n - 1) {
      endReplay();
    } else {
      const A = etat.rp.h[i],
        B = etat.rp.h[i + 1],
        u = f - i,
        L = (a, b) => a + (b - a) * u;
      for (let j = etat.rp.last + 1; j <= i; j++) {
        const k = etat.rp.h[j].k;
        if (k) {
          const g = etat.figs[k[0]];
          if (k[1] === 'tete') g.play('tete', 0.05, k[2]);
          else if (k[1] === 'volee') g.play('volee', k[3], !k[2]);
          else g.play(k[1] === 'pass' || k[1] === 'through' ? 'pass' : 'shot', k[3], k[2]);
        }
        if (etat.rp.h[j].goal) stadium.hit(etat.rp.h[j].b[2], etat.rp.h[j].b[0], etat.rp.h[j].b[1]);
      }
      etat.rp.last = i;
      b = mv;
      b.x = L(A.b[0], B.b[0]);
      b.y = L(A.b[1], B.b[1]);
      b.z = L(A.b[2], B.b[2]);
      etat.figs.forEach((g, q) => {
        const a = A.p[q],
          c = B.p[q],
          p = (g.rp = g.rp || {});
        p.x = L(a[0], c[0]);
        p.z = L(a[1], c[1]);
        p.vx = a[2];
        p.vz = a[3];
        p.fx = a[4];
        p.fz = a[5];
        p.slide = a[6];
        p.lean = a[7];
        p.hands = a[8];
        p.throwing = a[9];
        p.jumpT = a[10];
        p.fallT = a[11];
        p.skv = a[12] ? { kind: SKN[a[12]], u: a[19], side: a[20] } : null;
        p.stagv = a[13];
        p.sgx = a[14];
        p.sgz = a[15];
        p.chv = a[16];
        p.shv = a[17];
        p.tcv = a[18];
        p.tpv = a[34];
        p.apv = a[35];
        p.apx = a[36];
        p.apz = a[37];
        p.gk = etat.w.players[q].line === 'G';
        if (a[21]) {
          const d = (p.dv = p.dv || {});
          d.s = a[22];
          const J = c[21] ? c : a;
          d.gx = L(a[23], J[23]);
          d.gy = L(a[24], J[24]);
          d.hx = L(a[25], J[25]);
          d.hy = L(a[26], J[26]);
          d.A = L(a[27], J[27]);
          d.ext = L(a[28], J[28]);
          d.ph = a[29];
          d.r = a[30];
          d.pris = !!a[31];
          d.u = a[32];
          d.debout = !!a[33];
          d.cl = a[38];
        } else p.dv = null;
        p.acro = a[39] ? { k: a[39] === 1 ? 'retourne' : 'plongeante', dy: a[40] } : null;
        p.chestT = a[41];
        pose(g, p, b, dt * 0.5);
        list.push(p);
      });
    }
    etat.ex = damp(etat.ex, 0.5, 1, dt);
  }
  if (etat.w && (etat.phase === 'play' || etat.phase === 'pause' || etat.phase === 'end')) {
    if (etat.phase === 'play') {
      readInput();
      for (let i = 0; i < etat.figs.length; i++) etat.w.players[i].gph = etat.figs[i].phase + 0.12;
      acc += dt;
      let n = 0;
      while (acc >= DT && n < 14 && etat.w && etat.phase === 'play') {
        SIM.step(etat.w, inp, DT);
        acc -= DT;
        n++;
        if (etat.w.events.length) events();
      }
      if (n === 14) acc = 0;
      if (etat.phase === 'play') record(dt);
      if (etat.phase === 'play' && etat.wantReplay && (etat.w.mode !== 'goal' || etat.w.modeT < 0.9)) {
        etat.wantReplay = false;
        if (etat.w.mode === 'goal') startReplay();
      }
    }
    b = etat.w.ball;
    const near = Math.max(0, 1 - (35 - Math.abs(b.z)) / 22);
    etat.ex = damp(
      etat.ex,
      etat.w.mode === 'goal' ? (etat.w.scoredBy === 0 ? 1 : 0.2) : 0.14 + near * 0.3,
      etat.w.mode === 'goal' ? 3 : 0.7,
      dt,
    );
    const pd2 = etat.phase === 'pause' ? 0 : dt;
    etat.w.players.forEach((p, i) => {
      p.slide = p.commitT > 0;
      p.gk = p.line === 'G';
      p.skv = p.sk ? { kind: p.sk.kind, u: 1 - p.sk.t / p.sk.T, side: p.sk.side } : null;
      p.stagv = p.stag > 0 || p.beat > 0 ? (p.stag > 0 ? 1 : 0.0) : 0;
      p.chv = p.chA > 0 ? 1 : 0;
      p.shv = p.shield ? 1 : 0;
      p.tcv = touchOf(p);
      p.tpv = p.tap || 0;
      p.apv = p.ap || 0;
      if (pd2)
        pose(
          etat.figs[i],
          p,
          b,
          pd2,
          ((etat.w.mode === 'goal' && p.team === etat.w.scoredBy) ||
            (etat.w.mode === 'end' && p.team === etat.w.win)) &&
            p.line !== 'G',
        );
    });
    list = etat.w.players;
    {
      const g =
        etat.w.owner && etat.w.owner.hands && !etat.w.owner.dv ? etat.w.owner : etat.w.players.find((p) => p.throwing);
      if (g) {
        etat.figs[etat.w.players.indexOf(g)].paumes(v3, g.throwing ? 0.1 : 0.11);
        b = mv;
        mv.x = v3.x;
        mv.y = v3.y + (g.throwing ? 0.03 : 0.02);
        mv.z = v3.z;
      }
    }
    const h = etat.w.human,
      vis = etat.phase !== 'end' && etat.w.mode !== 'goal';
    ring.visible = arrow.visible = vis;
    const own = etat.w.owner === h;
    disc.visible = vis && own;
    disc.position.x = h.x;
    disc.position.z = h.z;
    const loose = vis && !etat.w.owner && Math.hypot(b.x - h.x, b.z - h.z) < 9;
    bring.visible = loose || (own && vis);
    bring.position.x = b.x;
    bring.position.z = b.z;
    ring.position.x = h.x;
    ring.position.z = h.z;
    arrow.position.x = h.x;
    arrow.position.z = h.z;
    const a = aim();
    arrow.rotation.y = Math.atan2(a[0], a[1]);
    const m =
      vis && (etat.w.owner === h || (etat.w.restart && etat.w.restart.taker === h))
        ? SIM.pickMate(etat.w, a[0], a[1])
        : null;
    tring.visible = !!m;
    if (m) {
      tring.position.x = m.x;
      tring.position.z = m.z;
    }
  } else {
    ring.visible = tring.visible = arrow.visible = disc.visible = bring.visible = false;
  }
  if (C.zone && etat.w && etat.phase === 'play') ZONE.image(etat.w, dt);
  else ZONE.cacher();
  drawBall(b, dt);
  marks(list, b);
  camera(b, etat.w ? etat.w.human : MB, dt, T);
  const fx = cl(ct.x, -16, 16),
    fz = cl(etat.phase === 'menu' ? 0 : ct.z, -30, 30);
  key.target.position.set(fx, 0, fz);
  cadreOmbres(etat.phase === 'menu' ? 'accueil' : 'match');
  if (etat.phase === 'menu') {
    key.position.set(-15, 20, 22); // assez de face pour éclairer les torses
    contre[0].position.set(26, 17, -30);
    contre[1].position.set(30, 12, 20);
    contre[0].intensity = heure.contre.accueil[0];
    contre[1].intensity = heure.contre.accueil[1];
  } else {
    const [dx, dy, dz] = heure.projecteur.place;
    key.position.set(fx + dx, dy, fz + dz);
    if (contre[0].intensity !== heure.contre.force) {
      contre[0].position.set(-40, 32, -50);
      contre[1].position.set(40, 32, 50);
      contre[0].intensity = contre[1].intensity = heure.contre.force;
    }
  }
  stadium.degager(cam);
  stadium.ouvrirCage(
    etat.w && etat.phase !== 'menu' && etat.phase !== 'replay' && etat.w.human.line === 'G' && camMode() === 'pro'
      ? -etat.w.dir
      : 0,
  );
  stadium.grass(cam, list);
  stadium.update(dt, etat.ex);
  imageTemps(dt, ct, b, list, etat.phase === 'play' || etat.phase === 'replay');
  sons(dt);
  const vueG = etat.w && etat.phase === 'play' && etat.w.human.line === 'G' && camMode() === 'pro',
    dG = etat.w
      ? Math.min(DEVANT_CAMERA_M, Math.hypot(etat.w.human.x - cam.position.x, etat.w.human.z - cam.position.z))
      : 0;
  if (etat.w)
    for (let i = 0; i < etat.figs.length; i++) {
      const r = etat.figs[i].root.position,
        d = Math.hypot(r.x - cam.position.x, r.z - cam.position.z);
      etat.figs[i].detail(d * Math.tan(cam.fov * 0.00873) < 1.5);
      /* vue du gardien : un joueur collé à la caméra cacherait tout */
      etat.figs[i].root.visible = !(vueG && etat.w.players[i] !== etat.w.human && d < dG);
    }
  if (etat.w) hud(dt);
  if (etat.editing) $('pad').hidden = false;
  post.render(scene, cam, T);
  {
    const vu = etat.phase === 'play' || etat.phase === 'pause',
      souffle = 0.8 + 0.2 * Math.sin(T * 3.5);
    const pres = camMode() === 'pro' ? 0.72 : 1; // de près, le même flou cache davantage le jeu
    flou(
      vu ? Math.max(vit, FLOU_DEPART * pointe) * (camMode() === 'pro' ? 1 : 0.75) : 0,
      vu ? epuise * souffle * pres : 0,
      etat.ql <= 2 && C.rendu !== '0',
    );
    st($('fat'), 'opacity', vu ? (epuise * souffle * VOILE_BORDS * pres).toFixed(2) : '0');
  }
}
