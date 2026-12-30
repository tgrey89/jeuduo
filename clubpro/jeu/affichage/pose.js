/* Pose des joueurs et du ballon à chaque image, ombres de contact. */
import * as THREE from 'three';
import { VUE } from '../reglages/camera.js';
import { P, cl, damp } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { FL, ball, blobs, fls } from './scene.js';

const { AN_C } = VUE;
const O = new THREE.Object3D();
const ax = new THREE.Vector3();
const pb = new THREE.Vector3();
export function pose(f, p, b, dt, joy) {
  const e = f.fx,
    s = (f.s = f.s || {});
  s.x = p.x;
  s.z = p.z;
  s.vx = p.vx;
  s.vz = p.vz;
  s.fx = p.fx;
  s.fz = p.fz;
  s.ix = etat.phase === 'replay' ? undefined : p.ix;
  s.iz = etat.phase === 'replay' ? undefined : p.iz;
  s.fixe = p.gk || p.sk;
  s.lookX = b.x;
  s.lookZ = b.z;
  s.lache = !p.throwing;
  if (p.throwing || p.hands) {
    s.lookX = p.x + p.fx * 12;
    s.lookZ = p.z + p.fz * 12;
  }
  s.jump = 0;
  /* mouvements capturés, déclenchés par l'état du joueur : ils marchent aussi au ralenti */
  {
    const bt0 = joy && etat.w && etat.w.shotBy === p,
      J = p.jumpT > 0,
      F = p.fallT > 0,
      v = Math.hypot(p.vx, p.vz),
      A = f.act && f.act.nom;
    const ac = p.acro;
    if (ac && !e.ac) f.joue(ac.k, ((p.x * 7) | 0) & 1);
    e.ac = !!ac;
    s.acy = ac ? ac.dy || 0 : damp(s.acy || 0, 0, 8, dt);
    if (p.chestT > 0 && !e.ch && !f.act) f.play('poitrine', 0.03, ((p.x * 7) | 0) & 1);
    e.ch = p.chestT > 0;
    if (J && !e.jp) f.play(v > 2.6 ? 'tete2' : 'tete', Math.max(0, p.jumpT - 0.3), ((p.x * 7) | 0) & 1);
    e.jp = J;
    if (F && !e.fp) {
      if (v > 2.4 && p.vx * p.fx + p.vz * p.fz > 0.5 * v) f.joue('chute2', ((p.x * 7) | 0) & 1);
      else f.play('chute', 0.385, ((p.x * 7) | 0) & 1);
    }
    e.fp = F; // lancé, il part en avant ; sinon il tombe assis
    if (p.slide && !e.sp && !F) f.joue(((p.x * 13) | 0) & 1 ? 'tacle' : 'tacle2', ((p.z * 7) | 0) & 1);
    e.sp = !!p.slide;
    if (
      (A === 'tacle' || A === 'tacle2') &&
      !p.slide &&
      !f.act.out &&
      ((etat.w && etat.w.owner === p && etat.phase !== 'replay') || (v > 2.6 && f.act.t > 1))
    ) {
      f.cut();
      f.act.fo = 0.34;
    } // ballon gagné : il se remet debout en repartant
    if (A === 'chute2' && v > 1.8 && f.act.t > 1.7 && !f.act.out) f.cut();
    if (
      ((A === 'releve' && v > 1.6) ||
        (A === 'tete' && v > 2.2 && !J && f.act.t > 0.72) ||
        (A === 'tete2' && !J && f.act.t > 0.66) ||
        ((A === 'joie' || A === 'joie2' || A === 'poulet') && (v > (bt0 ? 3.6 : 1.6) || !joy))) &&
      !f.act.out
    )
      f.cut();
    /* buteur : il file bras écartés, puis fait sa célébration à lui ; les autres sautent, dansent ou lèvent les bras */
    const bt_ = joy && etat.w && etat.w.mode === 'goal' && etat.w.shotBy === p;
    if (!joy) e.cel = null;
    else if (bt_ && !e.cel)
      e.cel = {
        n:
          C.cel && p.isHuman && C.cel !== 'hasard'
            ? C.cel
            : ['roue', 'salto', 'genoux', 'genoux', 'saut', 'poulet'][(Math.random() * 6) | 0],
        t: 0,
        ok: 0,
        av: Math.random() < 0.65,
      };
    if (e.cel && bt_ && !p.acro) {
      const q = e.cel;
      q.t += dt;
      if (!q.ok && q.t > 0.7 && (v < 3.4 || q.t > 1.25)) {
        q.ok = 1;
        q.g = 1.7;
        if (q.n !== 'genoux')
          f.play(q.n === 'saut' ? 'joie2' : q.n, q.n === 'saut' ? 0.75 : AN_C[q.n], Math.random() < 0.5);
      }
      if (q.ok && q.n === 'genoux') q.g -= dt;
    }
    if (
      joy &&
      !(e.cel && !e.cel.ok) &&
      !(e.cel && e.cel.g > 0 && e.cel.n === 'genoux') &&
      !f.act &&
      !p.acro &&
      v < 1.1 &&
      (e.jw = (e.jw ?? Math.random() * 0.5) - dt) <= 0
    ) {
      {
        const r = Math.random();
        f.play(r < 0.45 ? 'joie2' : r < 0.85 ? 'joie' : 'poulet', 0.5, Math.random() < 0.5);
      }
      e.jw = 0.2 + Math.random() * 0.9;
    }
  }
  const L = Math.abs(p.lean);
  if (p.gk && L > 0.18 && !(e.rise && e.dk > 0.02)) {
    if (e.dk < 0.05) {
      e.hi = b.y > 0.9 ? 1 : 0;
      e.ds = Math.sign(p.lean * p.fz) || 1;
    }
    e.dk = Math.min(1, e.dk + dt * 3);
    e.hold2 = 0.22;
  } else if (e.dk > 0) {
    if (!e.rise && e.dk < 0.45) e.dk = Math.max(0, e.dk - dt * 3);
    else if ((e.hold2 -= dt) <= 0) {
      e.rise = true;
      e.dk = Math.max(0, e.dk - dt * 1.35);
    } else e.dk = Math.min(1, e.dk + dt * 3);
  }
  if (e.dk <= 0.02) {
    e.rise = false;
    if (L <= 0.18) e.dk = 0;
  }
  e.hold = damp(e.hold, p.hands ? 1 : 0, 14, dt);
  e.thr = damp(e.thr, p.throwing ? 1 : 0, 12, dt);
  const terre = !!p.acro || (f.act && /^(tacle|retourne|plongeante|chute)/.test(f.act.nom));
  if (terre) e.joy = 0;
  e.joy = damp(e.joy || 0, joy && !terre && !(f.act && f.act.nom === 'joie') ? 1 : 0, 6, dt);
  s.porte = (etat.w && etat.w.owner === p) || (etat.phase === 'replay' && p.tcv > 0.02);
  s.repos =
    etat.w &&
    !(etat.w.restart && etat.w.restart.taker === p) &&
    etat.phase !== 'replay' &&
    (etat.w.mode !== 'play' || Math.hypot(b.x - p.x, b.z - p.z) > 15) &&
    !p.gk;
  s.decu = !!(
    etat.w &&
    etat.phase !== 'replay' &&
    ((etat.w.mode === 'goal' && p.team !== etat.w.scoredBy) ||
      (etat.w.mode === 'end' && etat.w.win >= 0 && p.team !== etat.w.win))
  );
  s.appel = !!(
    p.run &&
    p.run.kind !== 'court' &&
    etat.w &&
    etat.w.owner &&
    etat.w.owner.team === p.team &&
    etat.w.owner !== p &&
    (p.slot * 37 + (etat.w.kickId | 0) * 13) % 5 < 2
  );
  s.ctl = p.ctlT > 0 && !p.hands && b.y < 1;
  s.pose = null;
  s.k = 0;
  const dv = p.dv;
  if (dv) {
    const m = p.fz < 0 ? -1 : 1,
      q = (s.pg = s.pg || {});
    q.s = dv.s * m;
    q.gx = dv.gx * m;
    q.hx = dv.hx * m;
    q.gy = dv.gy;
    q.hy = dv.hy;
    q.A = dv.A;
    q.ext = dv.ext;
    q.ph = dv.ph;
    q.r = dv.r || 0;
    q.pris = dv.pris;
    q.u = dv.ph ? 1 : dv.u !== undefined ? dv.u : Math.min(1, dv.t / dv.D);
    q.debout = dv.debout !== undefined ? dv.debout : dv.type === 'face' || dv.type === 'haut';
    q.cl = GCL[dv.cl !== undefined ? dv.cl : gclip(dv)];
    s.pose = 'plonge';
    s.k = 1;
    if (dv.pris) e.hold = 1;
    e.dk = 0;
    e.rise = false;
  } else if (e.dk > 0.02) {
    s.pose = 'dive';
    s.k = e.dk;
    s.rise = e.rise;
    s.side = e.ds;
    s.high = e.hi;
  } else if (e.thr > 0.05) {
    s.pose = 'throw';
    s.k = e.thr;
  } else if (e.hold > 0.05) {
    s.pose = 'hold';
    s.k = e.hold;
  } else if (e.cel && !e.cel.ok && e.cel.av && joy) {
    s.pose = 'avion';
    s.k = cl(e.joy * 1.2, 0, 1);
  } else if (e.cel && e.cel.ok && e.cel.n === 'genoux' && e.cel.g > -0.35 && joy) {
    s.pose = 'genoux';
    s.k = cl(Math.min((1.7 - e.cel.g) * 6, (e.cel.g + 0.35) * 3), 0, 1);
  } else if (e.joy > 0.05 && !(f.act && /roue|salto|poulet/.test(f.act.nom))) {
    s.pose = 'joy';
    s.k = e.joy;
  }
  s.gk = !!p.gk;
  s.sk = p.skv || null;
  s.stag = p.stagv || 0;
  s.sgx = p.sgx;
  s.sgz = p.sgz;
  s.chg = p.chv || 0;
  s.shield = p.shv || 0;
  s.touch = Math.max(p.tcv || 0, p.dv ? 0 : p.tpv || 0);
  s.tend =
    p.dv || p.skv || (f.act && (f.act.nom === 'shot' || f.act.nom === 'shot2' || f.act.nom === 'pass'))
      ? 0
      : p.tpv || 0;
  s.ballY = b.y;
  s.appui = p.dv ? 0 : p.apv || 0;
  s.apx = p.apx || 0;
  s.apz = p.apz || 0;
  s.set =
    p.gk && etat.phase !== 'replay' && etat.w.owner && etat.w.owner.team !== p.team && !p.dv
      ? p.fixe
        ? 1
        : cl(1.6 - Math.hypot(b.x - p.x, b.z - p.z) / 13, 0, 0.6)
      : 0;
  s.alert = p.gk
    ? cl(1.3 - Math.hypot(b.x - p.x, b.z - p.z) / 26, 0, 1)
    : cl(1.4 - Math.hypot(b.x - p.x, b.z - p.z) / 9, 0, 0.5);
  f.update(s, dt);
}
/* geste du gardien selon la hauteur visée ; près du corps il bloque, loin il détourne */
const GCL = [
  'g_mi',
  'g_solp',
  'g_sol',
  'g_mip',
  'g_buste',
  'g_haut',
  'g_bas',
  'g_genou',
  'g_face',
  'g_prise',
  'g_boxe',
];
export function gclip(d) {
  if (d.gc) return d.gc;
  const y = d.Y,
    x = Math.abs(d.X);
  return (d.gc =
    d.type === 'haut'
      ? y > 2.2
        ? 10
        : 9
      : d.type === 'face'
        ? y < 0.5
          ? 6
          : y < 0.95
            ? 7
            : y < 1.75
              ? 8
              : 9
        : d.type === 'pieds'
          ? 1
          : y < 0.5
            ? x < 1.3
              ? 1
              : 2
            : y < 1.05
              ? x < 1.2
                ? 3
                : 0
              : y < 1.55
                ? 4
                : 5);
}
export const mv = {};
const YB = new THREE.Vector3(0, 1, 0);
export function drawBall(b, dt) {
  if (etat.w && b.spin && dt) ball.rotateOnWorldAxis(YB, cl(b.spin * 0.16, -22, 22) * dt);
  const dx = b.x - pb.x,
    dz = b.z - pb.z,
    d = Math.hypot(dx, dz);
  if (d > 0.0005 && d < 2) {
    ax.set(dz / d, 0, -dx / d);
    ball.rotateOnWorldAxis(ax, d / P.R);
  }
  pb.set(b.x, b.y, b.z);
  ball.position.copy(pb);
}
export function marks(list, b) {
  let i = 0;
  for (const p of list) {
    O.position.set(p.x + (p.dv && p.dv.ph < 2 ? p.dv.gx : 0), 0.012, p.z);
    O.scale.setScalar(1.15);
    O.updateMatrix();
    blobs.setMatrixAt(i++, O.matrix);
  }
  O.position.set(b.x, 0.014, b.z);
  O.scale.setScalar(0.42 + b.y * 0.12);
  O.updateMatrix();
  blobs.setMatrixAt(i++, O.matrix);
  blobs.count = i;
  blobs.instanceMatrix.needsUpdate = true;
  let k = 0;
  for (const p of list)
    for (const f of FL) {
      O.position.set(p.x + f[0] * 0.04, 0.008 + k * 0.00004, p.z + f[1] * 0.04);
      O.rotation.set(0, Math.atan2(f[0], f[1]), 0);
      O.scale.set(0.95, 1, 2.5);
      O.updateMatrix();
      fls.setMatrixAt(k++, O.matrix);
    }
  O.rotation.set(0, 0, 0);
  fls.count = k;
  fls.instanceMatrix.needsUpdate = true;
}
