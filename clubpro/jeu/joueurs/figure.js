/* Le joueur animé : squelette, gestes, appuis. */
import * as THREE from 'three';
import { Marche } from '../mm.js';
import { Allure } from './allures.js';
import { Attente } from './attentes.js';
import { AN, BI, D, PAS, TX } from './donnees.js';
import {
  PRO,
  Q,
  X,
  Y,
  Z,
  _a,
  _a0,
  _b,
  _d1,
  _d2,
  _e,
  _fq,
  _fr,
  _h,
  _hp,
  _hq,
  _i,
  _k,
  _lq,
  _n,
  _p0,
  _ph,
  _pt,
  _q,
  _q1,
  _q2b,
  _q3,
  _qa,
  _qb,
  _t,
  _u,
  _uq,
  _v,
  _v2,
  _va,
  _vb,
  _vc,
  _vd,
  _w,
  _z0,
  clamp,
  damp,
  lisse,
} from './calculs.js';
import { carrure } from './silhouette.js';
import { ecarte } from './ecartement.js';
import { tientBras } from './tenue_bras.js';
import { geo } from './corps.js';
import { deposer, porter, trierTetes } from './memoire_tetes.js';
import { geoScan } from './tete.js';
import { gabarit } from './corpulence.js';
import { kitTexture } from './tenue.js';
import { dress, far, hairMaterial, skinMaterial } from './matieres.js';
import { couches } from './meches.js';

let CL5 = null,
  CV = null;

const CORPS = {
  tete: 1,
  tete2: 1,
  chute: 1,
  releve: 1,
  joie: 1,
  joie2: 1,
  roue: 1,
  salto: 1,
  poulet: 1,
  tacle: 1,
  tacle2: 1,
  retourne: 1,
  plongeante: 1,
  chute2: 1,
};

/* gestes qui finissent au sol : pieds libres jusqu'à ce que le joueur soit debout, tête non tenue vers le ballon */
const SOL = { tacle: 0.1, tacle2: 0.1, retourne: 0.12, plongeante: 0.12, chute2: 0.08 };

/* joueur de champ aux aguets : part de la pose fléchie de la capture, trop accroupie si on la prend entière */
const FLECHI = 0.45;
/* debout : écart (m) au-delà duquel un pied se replace */
/* rad : plus grande rotation du bassin vers la direction réelle ; au-delà de DEVIE_MAX, la capture va ailleurs (demi-tour), on ne corrige pas */
const PAUME_AVANT = 0.12; // paumes vers les cuisses, à peine tournées vers l'avant : le pouce se voit
const PAUME_PART = 0.8; // le reste vient de la capture
const DEVIE = 0.8;
const DEVIE_MAX = 1.3;
const REPLACE = 0.08;
const CRANE = 0.22; // m, de l'articulation de la tête au sommet du crâne

export const trierLesTetes = () => trierTetes((corps) => geo(corps, 'skin'));

export class Figure {
  constructor(o) {
    const V = o.visage;
    this.char = o.char = V ? V.h : o.char;
    const base = o.char + '_' + ((o.mv && o.mv.build) || 's');
    carrure(base);
    /* o.corpulence, de -1 à 1, passe avant celle du visage enregistré ; o.cm : taille debout voulue */
    const bk = gabarit(base, o.corpulence ?? (V && V.f.poids), geo),
      c = D.h.chars[bk],
      N = D.h.bones.length;
    this.bones = D.h.bones.map((n) => {
      const b = new THREE.Bone();
      b.name = n;
      return b;
    });
    this.tete = V && { visage: V, corps: bk };
    if (V) porter(V, bk);
    if (o.cm) o.scale = o.cm / (100 * (c.joints[BI('Head')][1] + CRANE));
    const inv = [];
    D.h.parent.forEach((p, i) => {
      const j = c.joints[i];
      if (p < 0) this.bones[i].position.fromArray(j);
      else {
        this.bones[p].add(this.bones[i]);
        const q = c.joints[p];
        this.bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]);
      }
      inv.push(new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]));
    });
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.root.add(this.tilt);
    this.tilt.add(this.bones[0]);
    const sk = new THREE.Skeleton(this.bones, inv);
    this.kitMat = dress(
      new THREE.MeshStandardMaterial({
        map: kitTexture(o.kit),
        normalMap: TX.kit_n,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.72,
        side: THREE.DoubleSide,
      }),
      'kit',
    );
    this.meshes = [
      [geo(bk, 'kit'), this.kitMat],
      [
        V ? geoScan(V, bk)[0] : geo(bk, 'skin'),
        V
          ? o.gant
            ? (V.gants =
                V.gants ||
                dress(
                  Object.assign(new THREE.MeshStandardMaterial({ map: V.peau.map, roughness: 0.5, metalness: 0 }), {
                    userData: { gant: true },
                  }),
                  'skin',
                  false,
                  V.peau.userData.rac,
                ))
            : V.peau
          : skinMaterial(o.char, o.tint, o.gant),
      ],
      [V ? geoScan(V, bk)[1] : couches(bk, o.char), (V ? V.poil : hairMaterial(o.char, o.hair))[0]],
      ...(V && V.tete
        ? [
            [geoScan(V, bk)[2], V.tete],
            [geoScan(V, bk)[3], V.cils],
          ]
        : []),
      ...(V && V.barbe ? [[geoScan(V, bk)[4], V.barbe[0]]] : []),
    ].map(([g, m]) => {
      const s = new THREE.SkinnedMesh(g, m);
      s.bind(sk, new THREE.Matrix4());
      s.castShadow = true;
      s.receiveShadow = true;
      s.frustumCulled = false;
      this.tilt.add(s);
      return s;
    });
    this.hi = this.meshes[0].geometry;
    this.poil = V ? V.poil : hairMaterial(o.char, o.hair);
    this.poilBarbe = V && V.barbe && V.barbe[1];
    this.hair = this.meshes[2].geometry;
    this.peauG = this.meshes[1].geometry;
    this.meshes[2].castShadow = false;
    this.vt = this.meshes[3];
    if (this.vt) {
      this.vc = this.meshes[4];
      this.vc.castShadow = false;
      this.vtG = this.vt.geometry;
      this.vb = this.meshes[5];
      if (this.vb) {
        this.vb.castShadow = false;
        this.vbG = this.vb.geometry;
      }
      this.cligne = 1 + Math.random() * 2;
      this.rire = 0;
    }
    if (V && V.souple) {
      this.ba = [0, 0, 0];
      this.bv = [0, 0, 0];
      const M = this.meshes[2],
        b = this.ba;
      M.onBeforeRender = (a, c, d, e, m) => {
        if (m.userData.bal) {
          m.userData.bal.value.set(b[0], b[1], b[2]);
          m.uniformsNeedUpdate = true;
        }
      };
    }
    this.scale = o.scale || 1;
    this.root.scale.setScalar(this.scale);
    this.hip0 = c.joints[0][1];
    this.hipK = this.hip0 / D.h.chars.a_s.joints[0][1];
    this.phase = Math.random();
    this.idleT = Math.random() * 3;
    this.act = null;
    this.yaw = 0;
    this.hipYaw = 0;
    this.lean = 0;
    this.roll = 0;
    this.sp = 0;
    this.bk = 0;
    this.px = 0;
    this.pz = 0;
    this.acc = new Float32Array(N * 4);
    this.N = N;
    this.W = new Float32Array(6);
    this.hx = 0;
    this.hz = 0;
    this.sh = 0;
    this.shD = 1;
    this.al = 0;
    this.yr = 0;
    {
      const m = o.mv || { cad: 1, arm: 1, lean: 0 };
      this.legK = (c.joints[0][1] / D.h.chars.a_s.joints[0][1]) * (o.scale || 1);
      this.allure = new Allure(o.profil);
      this.attente = new Attente();
      this.indiv = {
        cad: m.cad * (0.975 + Math.random() * 0.05),
        arm: m.arm * (0.94 + Math.random() * 0.12),
        post: m.lean + (Math.random() - 0.5) * 0.04,
      };
    }
    this.ft = [1, -1].map((m) => ({
      m,
      up: m > 0 ? 'LeftUpLeg' : 'RightUpLeg',
      lo: m > 0 ? 'LeftLeg' : 'RightLeg',
      an: m > 0 ? 'LeftFoot' : 'RightFoot',
      to: m > 0 ? 'LeftToeBase' : 'RightToeBase',
      on: false,
      kd: 1,
      sw: 0,
      pt: 0,
      x: 0,
      z: 0,
      ox: 0,
      oz: 0,
      oy: 0,
      ...((a) => {
        const t = c.joints[BI(m > 0 ? 'LeftToeBase' : 'RightToeBase')];
        return { tv: new THREE.Vector3(t[0] - a[0], -a[1], t[2] - a[2]), hv: new THREE.Vector3(0, -a[1], -0.055) };
      })(c.joints[BI(m > 0 ? 'LeftFoot' : 'RightFoot')]),
    }));
    this.pau = c.joints.paume;
    this.hd = 0;
    this.bn = {};
    D.h.bones.forEach((n, i) => (this.bn[n] = this.bones[i]));
    const J = c.joints,
      dir = (a, b) =>
        new THREE.Vector3()
          .fromArray(J[BI(b)])
          .sub(new THREE.Vector3().fromArray(J[BI(a)]))
          .normalize();
    this.rd = {
      la: dir('LeftArm', 'LeftForeArm'),
      lf: dir('LeftForeArm', 'LeftHand'),
      ra: dir('RightArm', 'RightForeArm'),
      rf: dir('RightForeArm', 'RightHand'),
    };
    this.pro = [];
    for (const m of [1, -1]) {
      const S = m > 0 ? 'Left' : 'Right',
        v = m > 0 ? this.rd.lf : this.rd.rf;
      this.pro.push(
        [this.bn[S + 'ForeArm'], new Q().setFromAxisAngle(v, m * PRO * 0.5)],
        [this.bn[S + 'Hand'], new Q().setFromAxisAngle(v, m * PRO * 0.6)],
      );
    }
    if (!CL5) {
      CL5 = ['idle', 'walk', 'jog', 'run', 'fast', 'sprint'].map((n) => AN[n]);
      CV = CL5.map((c) => c.speed);
    }
  }
  rx(n, a) {
    this.bn[n].quaternion.multiply(_q.setFromAxisAngle(X, a));
  }
  set(n, x, y, z, k) {
    this.bn[n].quaternion.slerp(_q.setFromEuler(_e.set(x, y, z)), k);
  }
  /* le joueur quitte l'écran pour de bon : sa tête pourra être jetée */
  rendre() {
    if (this.tete) deposer(this.tete.visage, this.tete.corps);
    this.tete = null;
  }
  detail(on) {
    if (this.near === on) return;
    this.near = on;
    this.meshes[0].geometry = on ? this.hi : this.hi.userData.low;
    this.meshes[2].geometry = on ? this.hair : this.hair.userData.low;
    this.meshes[1].geometry = on ? this.peauG : this.peauG.userData.low;
    if (this.vt) {
      this.vt.geometry = on ? this.vtG : this.vtG.userData.low;
      this.vc.visible = on;
    }
    if (this.vb) {
      this.vb.geometry = on ? this.vbG : this.vbG.userData.low;
      this.vb.visible = on || !!this.vb.geometry.index.count;
    }
    if (!this.nm) {
      this.nm = this.meshes.map((m) => m.material);
      this.fm = this.nm.map((m, i) =>
        i === 2
          ? this.poil[1]
          : i === 4
            ? m
            : i === 5
              ? this.poilBarbe
              : i
                ? far(m, 'skin')
                : (this.kitFar = dress(
                    new THREE.MeshLambertMaterial({ map: m.map, side: THREE.DoubleSide }),
                    'kit',
                    true,
                  )),
      );
    }
    this.meshes.forEach((m, i) => (m.material = on ? this.nm[i] : this.fm[i]));
  }
  cut() {
    if (this.act) this.act.out = true;
  }
  /* bras : direction voulue dans le repère du buste (gauche, miroir pour la droite) */
  arms(ux, uy, uz, fx, fy, fz, k) {
    const R = this.rd,
      B = this.bn;
    for (let m = 1; m > -2; m -= 2) {
      const l = m > 0;
      _a.setFromUnitVectors(l ? R.la : R.ra, _v.set(ux * m, uy, uz).normalize());
      _b.setFromUnitVectors(l ? R.lf : R.rf, _v.set(fx * m, fy, fz).normalize());
      B[l ? 'LeftShoulder' : 'RightShoulder'].quaternion.slerp(_q.identity(), k);
      B[l ? 'LeftArm' : 'RightArm'].quaternion.slerp(_a, k);
      B[l ? 'LeftForeArm' : 'RightForeArm'].quaternion.slerp(_a.invert().multiply(_b), k);
    }
  }
  arm1(m, ux, uy, uz, fx, fy, fz, k) {
    const R = this.rd,
      B = this.bn,
      l = m > 0;
    _a.setFromUnitVectors(l ? R.la : R.ra, _v.set(ux * m, uy, uz).normalize());
    _b.setFromUnitVectors(l ? R.lf : R.rf, _v.set(fx * m, fy, fz).normalize());
    B[l ? 'LeftShoulder' : 'RightShoulder'].quaternion.slerp(_q.identity(), k);
    B[l ? 'LeftArm' : 'RightArm'].quaternion.slerp(_a, k);
    B[l ? 'LeftForeArm' : 'RightForeArm'].quaternion.slerp(_a.invert().multiply(_b), k);
  }
  /* oriente une paume : le bras garde sa direction, l'avant-bras et le poignet se partagent la rotation. Direction dans le repère du buste, x vers l'extérieur ; leve : poignet cassé, doigts vers le haut */
  paume(m, x, y, z, k, leve, doux) {
    const L = m > 0,
      B = this.bn,
      R = this.rd,
      S = L ? 'Left' : 'Right',
      f0 = L ? R.lf : R.rf,
      F = B[S + 'ForeArm'].quaternion,
      M = B[S + 'Hand'].quaternion,
      p = this.pau;
    if (!p || k <= 0) return;
    M.slerp(_qa.identity(), k);
    _qa
      .copy(B[S + 'Shoulder'].quaternion)
      .multiply(B[S + 'Arm'].quaternion)
      .multiply(F);
    const f = _va.copy(f0).applyQuaternion(_qa).normalize(),
      n = _vb.set(p.x * (L ? -1 : 1), p.y, p.z).applyQuaternion(_qa),
      t = _vc.set(x * m, y, z);
    n.addScaledVector(f, -n.dot(f)).normalize();
    t.addScaledVector(f, -t.dot(f));
    if (t.lengthSq() < 0.01) return;
    t.normalize();
    let a = Math.acos(clamp(n.dot(t), -1, 1));
    if (_vd.crossVectors(n, t).dot(f) < 0) a = -a;
    /* près du demi-tour, le sens hésite d'une image à l'autre : en mouvement, on laisse alors la capture */
    if (doux) a *= 1 - lisse(Math.abs(a), 1.5, 2.9);
    a = clamp(a, -2.4, 2.4) * k;
    F.multiply(_qb.setFromAxisAngle(f0, a * 0.6));
    M.premultiply(_qb.setFromAxisAngle(f0, a * 0.4));
    if (leve) {
      _vb.set(-p.x * (L ? -1 : 1), -p.y, -p.z);
      M.multiply(_qb.setFromAxisAngle(_vd.crossVectors(f0, _vb).normalize(), leve * k));
    }
  }
  /* point entre les deux paumes, dans le monde */
  paumes(v, av = 0.09) {
    this.root.updateMatrixWorld(true);
    const B = this.bn;
    B.LeftHand.getWorldPosition(v);
    B.RightHand.getWorldPosition(_w);
    _u.copy(v);
    v.add(_w).multiplyScalar(0.5);
    B.LeftForeArm.getWorldPosition(_t);
    _u.sub(_t);
    B.RightForeArm.getWorldPosition(_t);
    _w.sub(_t);
    return v.addScaledVector(_u.add(_w).normalize(), av);
  }
  /* action ponctuelle : 'shot' | 'pass' calée sur l'instant de contact */
  play(name, at, mirror) {
    const c = AN[name];
    if (!c) return;
    this.act = { c, nom: name, t: c.contact + 0.035 - (at ?? 0.05), mirror: !!mirror, w: 0 };
  }
  /* geste joué depuis son début */
  joue(name, mirror) {
    const c = AN[name];
    if (c) this.act = { c, nom: name, t: 0, mirror: !!mirror, w: 0 };
  }
  sample(c, t, w, mirror, A, mask) {
    if (w <= 0) return 0;
    const N = this.N;
    let f = c.loop ? ((((t / c.dur) % 1) + 1) % 1) * c.n : clamp(t / c.dur, 0, 1) * (c.n - 1);
    let i = Math.floor(f),
      u = f - i,
      j = i + 1;
    if (c.loop) j %= c.n;
    else j = Math.min(j, c.n - 1);
    const q = c.q;
    for (let b = 0; b < N; b++) {
      const ww = mask ? w * mask[b] : w;
      if (ww <= 0) continue;
      const s = mirror ? D.mir[b] : b,
        o = (i * N + s) * 4,
        p = (j * N + s) * 4,
        d = b * 4;
      let x = q[o] + (q[p] - q[o]) * u,
        y = q[o + 1] + (q[p + 1] - q[o + 1]) * u,
        z = q[o + 2] + (q[p + 2] - q[o + 2]) * u,
        v = q[o + 3] + (q[p + 3] - q[o + 3]) * u;
      if (mirror) {
        y = -y;
        z = -z;
      }
      let k = ww / 32767;
      if (A[d] * x + A[d + 1] * y + A[d + 2] * z + A[d + 3] * v < 0) k = -k;
      A[d] += x * k;
      A[d + 1] += y * k;
      A[d + 2] += z * k;
      A[d + 3] += v * k;
    }
    const px = c.p[i * 3] + (c.p[j * 3] - c.p[i * 3]) * u,
      pz = c.p[i * 3 + 2] + (c.p[j * 3 + 2] - c.p[i * 3 + 2]) * u;
    this.hx += ((mirror ? -px : px) / 1000) * w;
    this.hz += (pz / 1000) * w;
    return ((c.p[i * 3 + 1] + (c.p[j * 3 + 1] - c.p[i * 3 + 1]) * u) / 1000) * w;
  }
  update(s, dt) {
    /* s : x,z,vx,vz,fx,fz + pose ('dive','slide','hold','throw','joy'), k (0-1), side, headX/headZ */
    if (!D.mir)
      D.mir = D.h.bones.map((n) =>
        BI(n.startsWith('Left') ? 'Right' + n.slice(4) : n.startsWith('Right') ? 'Left' + n.slice(5) : n),
      );
    if (this.vt && this.near !== false) {
      this.cligne -= dt;
      if (this.cligne < -0.16) this.cligne = 1.6 + Math.random() * 3.4;
      const q = this.cligne < 0 ? Math.sin(Math.PI * clamp(-this.cligne / 0.16, 0, 1)) : 0;
      this.rire = damp(this.rire, s.pose === 'joy' || this.gai ? 1 : 0, 4, dt);
      for (const m of [this.vt, this.vc])
        if (m.morphTargetInfluences) {
          m.morphTargetInfluences[0] = q;
          m.morphTargetInfluences[1] = this.rire;
        }
      if (this.vb) this.vb.morphTargetInfluences[0] = this.rire;
    }
    this.root.position.set(s.x, 0, s.z);
    const spd = Math.hypot(s.vx, s.vz);
    this.sp = damp(this.sp, spd, 12, dt);
    const face = Math.atan2(s.fx, s.fz);
    let dy = ((((face - this.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    {
      const st = dy * (1 - Math.exp(-(spd > 3 ? 11 : 7) * dt)),
        mx = (spd > 3 ? 9 : 5.5) * dt,
        q = clamp(st, -mx, mx);
      this.yaw += q;
      this.yr = damp(this.yr, Math.abs(q) / Math.max(dt, 1e-3), 10, dt);
    }
    this.root.rotation.y = this.yaw;
    const fwd = spd > 0.3 ? (s.vx * s.fx + s.vz * s.fz) / spd : 1;
    let rel = 0,
      back = 0;
    if (spd > 0.4) {
      rel = Math.atan2(s.vx * s.fz - s.vz * s.fx, s.vx * s.fx + s.vz * s.fz);
      if (Math.abs(rel) > 1.75) {
        back = 1;
        rel = rel > 0 ? rel - Math.PI : rel + Math.PI;
      }
    }
    this.bk = damp(this.bk, back, 10, dt);
    this.hipYaw = damp(this.hipYaw, clamp(rel, -1.1, 1.1), 9, dt);
    /* part de pas chassés : déplacement franchement latéral, à allure modérée */
    let sw = 0;
    if (spd > 0.35) {
      const c = (s.vx * s.fx + s.vz * s.fz) / spd,
        l = (s.vx * s.fz - s.vz * s.fx) / spd;
      sw = clamp((Math.abs(l) - 0.55) / 0.25, 0, 1) * clamp((4.6 - spd) / 1.2, 0, 1);
      if (sw > 0.05 && Math.abs(l) > 0.3) this.shT = l > 0 ? 1 : -1;
    }
    this.sh = damp(this.sh, sw * ((this.shT || 1) === this.shD ? 1 : 0), 11, dt);
    if (this.sh < 0.12) this.shD = this.shT || 1;
    this.al = damp(this.al, (s.alert || 0) * (1 - clamp(spd / 2.2, 0, 1) * 0.6), 6, dt);
    /* déplacements capturés : la base choisit l'image qui suit le mieux la trajectoire voulue */
    if (PAS) {
      const c = Math.cos(this.yaw),
        z = Math.sin(this.yaw),
        cad = 1 + (this.allure.cadence - 1) * clamp((spd - 2.5) / 2, 0, 1),
        k = 1 / (this.scale * this.hipK * cad),
        ix = s.ix ?? s.vx,
        iz = s.iz ?? s.vz,
        wv = Math.hypot(ix, iz),
        dm = (this.dm = this.dm || {});
      dm.cad = cad;
      dm.vx = (s.vx * c - s.vz * z) * k;
      dm.vz = (s.vx * z + s.vz * c) * k;
      dm.wx = (ix * c - iz * z) * k;
      dm.wz = (ix * z + iz * c) * k;
      const cap = wv > 3.4 && !s.fixe ? Math.atan2(ix, iz) : face;
      let e = cap - this.yaw;
      e -= 2 * Math.PI * Math.round(e / (2 * Math.PI));
      dm.dy = e;
      const va = (spd > 0.4 || wv > 0.9 || this.yr > 1.5) && s.pose !== 'menu' ? 1 : 0;
      this.wm = damp(this.wm || 0, va, va ? 14 : 7, dt);
      if (this.wm > 0.01) {
        this.mm = this.mm || new Marche(PAS);
        this.mm.pas(dm, Math.min(dt, 0.06));
      } else if (this.mm) this.mm.i = -1;
    }
    const wm = this.wm || 0,
      turn = Math.max(0, this.yr - 1.2) * 0.34,
      v = Math.max(this.sp, Math.min(turn, 1.1)) / this.scale,
      A = this.acc;
    A.fill(0);
    this.hx = this.hz = 0;
    let hip = 0;
    const sh = this.sh * (1 - wm);
    /* mélange idle / marche / trot / course / sprint synchronisé en phase */
    const L = CL5,
      V = CV;
    let i = 0;
    while (i < 4 && v > V[i + 1]) i++;
    const u = clamp((v - V[i]) / (V[i + 1] - V[i]), 0, 1);
    const W = this.W;
    W.fill(0);
    W[i] = 1 - u;
    W[i + 1] = u;
    if (v < 0.15) {
      W.fill(0);
      W[0] = 1;
    }
    let num = 0,
      den = 0;
    for (let k = 1; k < 6; k++)
      if (W[k] > 0) {
        num += W[k] * L[k].speed * L[k].dur;
        den += W[k];
      }
    const qk =
      clamp((Math.hypot(s.vx - this.px, s.vz - this.pz) / Math.max(dt, 1e-3) - 3) / 7, 0, 1) * clamp(v / 2, 0, 1);
    this.qk = damp(this.qk || 0, qk, 10, dt);
    const stride = (den ? num / den : 1) * (1 - 0.3 * this.qk);
    const bk = this.bk;
    const bf = clamp((v - 1.5) / 0.8, 0, 1);
    this.phase +=
      (dt * v) /
      (this.legK *
        (1 + (this.indiv.cad - 1) * clamp((v - 3) / 3, 0, 1)) *
        Math.max(0.9, (1 - bk) * stride + bk * ((1 - bf) * AN.back.speed * AN.back.dur + bf * L[2].speed * L[2].dur)));
    this.sph =
      (this.sph || 0) +
      (dt * Math.max(0.8, this.sp)) / (AN.shuf.speed * AN.shuf.dur * clamp(0.55 + this.sp * 0.18, 0.6, 1.15));
    this.idleT += dt;
    const mv = 1 - sh,
      al = this.al * (s.gk ? 1 : FLECHI);
    hip +=
      this.sample(L[0], this.idleT, W[0] * (1 - al) * mv, false, A) +
      this.sample(AN.ready, this.idleT * 0.8, W[0] * al * mv, this.phase % 2 > 1, A);
    if (sh > 0.01) hip += this.sample(AN.shuf, this.sph * AN.shuf.dur, sh, this.shD > 0, A);
    for (let k = 1; k < 6; k++) hip += this.sample(L[k], this.phase * L[k].dur, W[k] * (1 - bk) * mv, false, A);
    if (bk > 0.01) {
      hip += this.sample(AN.back, this.phase * AN.back.dur, (1 - W[0]) * bk * mv * (1 - bf), false, A);
      if (bf > 0.01) hip += this.sample(L[2], -this.phase * L[2].dur, (1 - W[0]) * bk * mv * bf, false, A);
    }
    if (wm > 0.01) {
      const M = this.mm,
        Q = M.A,
        o = 1 - wm;
      for (let b = 0; b < this.N; b++) {
        const d = b * 4,
          l =
            (o / (Math.hypot(A[d], A[d + 1], A[d + 2], A[d + 3]) || 1)) *
            (A[d] * Q[d] + A[d + 1] * Q[d + 1] + A[d + 2] * Q[d + 2] + A[d + 3] * Q[d + 3] < 0 ? -1 : 1);
        for (let e = 0; e < 4; e++) A[d + e] = A[d + e] * l + Q[d + e] * wm;
      }
      hip = hip * o + M.ab[1] * wm;
      this.hx = this.hx * o + M.ab[0] * wm;
      this.hz = this.hz * o + M.ab[2] * wm;
      this.dbg = PAS.clips[PAS.cd[M.i]].f;
    }
    /* frappe */
    let a = this.act;
    if (a) {
      if (!a.out) a.t += dt;
      const e = a.c.dur - a.t;
      a.w = a.out ? a.w - dt / (a.fo || 0.16) : clamp(Math.min(a.w + dt / 0.07, e / 0.28), 0, 1);
      if (e <= 0 || a.w <= 0) {
        this.act = null;
        a = null;
      } else {
        const w = a.w,
          r = 1 - w;
        for (let b = 0; b < A.length; b++) A[b] *= r;
        hip = hip * r + this.sample(a.c, a.t, w, a.mirror, A);
      }
    }
    for (let b = 0; b < this.N; b++) {
      const d = b * 4;
      this.bones[b].quaternion.set(A[d], A[d + 1], A[d + 2], A[d + 3]).normalize();
    }
    const B = this.bn;
    if (wm > 0.01) hip += this.allure.applique(B, hip, spd, wm * (a ? 1 - a.w : 1), dt);
    /* la capture ne va pas toujours exactement où va le joueur : le bassin tourne de l'écart, le buste compense, les pieds ne dérapent plus */
    {
      let e = 0;
      if (wm > 0.01 && spd > 0.6 && !a) {
        const M = this.mm;
        const cx = M.B.v[M.i * 2] * (M.m ? -1 : 1);
        const cz = M.B.v[M.i * 2 + 1];
        if (Math.hypot(cx, cz) > 0.6) {
          e = Math.atan2(this.dm.vx, this.dm.vz) - Math.atan2(cx, cz);
          e -= 2 * Math.PI * Math.round(e / (2 * Math.PI));
          e = Math.abs(e) > DEVIE_MAX ? 0 : clamp(e, -DEVIE, DEVIE);
        }
      }
      this.devie = damp(this.devie || 0, e, 9, dt);
      const q = this.devie * wm;
      if (Math.abs(q) > 0.01) {
        this.bones[0].quaternion.premultiply(_q.setFromAxisAngle(Y, q));
        B.Spine.quaternion.premultiply(_q.setFromAxisAngle(Y, -q * 0.5));
        B.Spine2.quaternion.premultiply(_q.setFromAxisAngle(Y, -q * 0.5));
      }
    }
    {
      const r = (1 - 0.95 * clamp((v - 1.6) / 1.4, 0, 1) * (1 - sh)) * (1 - wm);
      for (let n = 0; n < 4; n++) this.pro[n][0].quaternion.multiply(_q.identity().slerp(this.pro[n][1], r));
    } // pronation : paumes vers les cuisses
    if (wm > 0.01) {
      const part = wm * (a ? 1 - a.w : 1);
      tientBras(B, this.rd, spd, part);
      for (const m of [1, -1]) this.paume(m, -1, -0.1, PAUME_AVANT, PAUME_PART * part, 0, true);
    }
    const H = this.bones[0];
    H.position.set(this.hx * this.hipK, hip * this.hipK, this.hz * this.hipK);
    /* bassin orienté vers la course, buste vers le ballon */
    if (Math.abs(this.hipYaw) * (1 - sh) * (1 - wm) > 0.02 && !a) {
      const hy = this.hipYaw * (1 - sh) * (1 - wm);
      H.quaternion.premultiply(_q.setFromAxisAngle(Y, hy));
      B.Spine.quaternion.premultiply(_q.setFromAxisAngle(Y, -hy * 0.45));
      B.Spine2.quaternion.premultiply(_q.setFromAxisAngle(Y, -hy * 0.4));
    }
    /* inclinaison dans les virages et à l'accélération */
    const ax = (s.vx - this.px) / Math.max(dt, 1e-3),
      az = (s.vz - this.pz) / Math.max(dt, 1e-3);
    this.px = s.vx;
    this.pz = s.vz;
    const lat = ax * s.fz - az * s.fx,
      lon = ax * s.fx + az * s.fz;
    this.roll = damp(this.roll, clamp(-lat * (0.036 - 0.014 * wm), -0.36, 0.36), 6, dt);
    this.lean = damp(this.lean, clamp(lon * (lon > 0 ? 0.037 : 0.026) * (1 - 0.7 * wm), -0.2, 0.34), 6, dt);
    /* style propre à chaque joueur : tenue du buste, amplitude des bras */
    this.rx('Spine1', this.indiv.post * (1 - wm) + this.al * 0.05);
    {
      const q = (this.indiv.arm - 1) * 1.1 * Math.min(1, v / 4) * (1 - wm);
      if (!a) {
        this.rx('LeftArm', q * Math.sin(this.phase * 6.283));
        this.rx('RightArm', -q * Math.sin(this.phase * 6.283));
      }
    }
    /* chaque joueur vit un peu : buste, tête et bras dérivent lentement, jamais deux fois pareil */
    {
      const n =
          this.nz || (this.nz = [Math.random() * 9, Math.random() * 9, Math.random() * 9, 0.6 + Math.random() * 0.8]),
        t = this.idleT,
        m = Math.min(1, v / 3),
        q = Math.sin(t * 0.83 + n[0]) + 0.6 * Math.sin(t * 1.37 + n[1]);
      if (!a && !s.pose) {
        B.Spine2.quaternion.multiply(_q.setFromAxisAngle(Y, 0.024 * q * n[3]));
        this.rx('Head', 0.022 * Math.sin(t * 0.61 + n[2]) * n[3]);
        const r = 0.07 * m * n[3] * Math.sin(t * 0.47 + n[1]);
        this.rx('LeftArm', r);
        this.rx('RightArm', -r * 0.6);
        this.rx('Spine', 0.012 * m * Math.sin(t * 0.39 + n[2]));
        if (v < 0.3) H.position.x += 0.011 * Math.sin(t * 0.42 + n[0]) * n[3];
        const id = W[0] * (1 - this.al);
        if (id > 0.02) {
          this.rx('Spine2', -0.06 * id);
          this.rx('Neck', -0.17 * id);
          this.rx('Head', -0.13 * id);
        }
      }
    } // à l'arrêt : buste et tête redressés
    /* gardien prêt : fléchi, bras écartés, léger sautillement ; figé quand le tireur arme */
    {
      const q = (this.stK = damp(this.stK || 0, s.set || 0, 7, dt));
      if (q > 0.02 && !s.pose && !a) {
        H.position.y -= 0.075 * q - 0.011 * Math.sin(this.idleT * 13) * Math.min(1, q * 2) * (s.set < 0.9 ? 1 : 0);
        this.rx('Spine', 0.15 * q);
        this.rx('Spine1', 0.1 * q);
        this.rx('Neck', -0.16 * q);
      }
    }
    {
      const fr = clamp(-lon / 8, 0, 1) * clamp(v / 3, 0, 1) * (1 - 0.65 * wm);
      this.fr = damp(this.fr || 0, fr, 9, dt);
    }
    H.position.y -= 0.085 * this.fr;
    if (this.fr > 0.03 && !a) {
      this.rx('Spine', 0.22 * this.fr);
      this.rx('LeftUpLeg', -0.16 * this.fr);
      this.rx('RightUpLeg', -0.16 * this.fr);
    } // freinage : bassin bas et en arrière, pieds devant
    /* à l'arrêt, chacun sa posture : appui sur une jambe, mains sur les hanches, mains sur les cuisses ; un bras levé pour demander le ballon */
    if (!a && !s.pose && this.nz) {
      const n = this.nz,
        cl_ = v < 0.35 && !(s.set > 0.05);
      const R = this.rep || (this.rep = { k: 0, t: 1 + n[0] * 0.4, w: 0, q: 0, m: n[1] > 4.5 ? 1 : -1 });
      if (s.decu && R.d !== 1) {
        R.d = 1;
        R.q = [4, 4, 1, 2, 0][(Math.random() * 5) | 0];
        R.t = 6;
      } else if (!s.decu) R.d = 0;
      R.t -= dt;
      if (R.t <= 0) {
        const r = Math.random();
        R.q = r < 0.38 ? 0 : r < 0.74 ? 1 : r < 0.9 ? 2 : 3;
        R.t = 2.6 + Math.random() * 4.5;
      }
      const veut = !cl_ ? 0 : s.repos && this.st < 0.05 ? R.q : 0;
      if (veut !== R.k && R.w < 0.03) R.k = veut;
      R.w = damp(R.w, R.k && veut === R.k ? 1 : 0, cl_ ? 3.6 : 9, dt);
      if (cl_) {
        const h = Math.sin(this.idleT * 0.21 + n[2]) * (1 - this.al);
        H.position.x += 0.032 * h;
        H.quaternion.premultiply(_q.setFromAxisAngle(Z, 0.05 * h));
        this.bn.Spine.quaternion.multiply(_q.setFromAxisAngle(Z, -0.045 * h));
      }
      const e = R.w * R.w * (3 - 2 * R.w);
      if (e > 0.01) {
        if (R.k === 1) {
          this.arms(0.6, -0.74, -0.3, -0.7, -0.6, 0.38, 0.94 * e);
          this.rx('Spine2', -0.05 * e);
        } else if (R.k === 2) {
          H.position.y -= 0.12 * e;
          H.position.z -= 0.08 * e;
          this.rx('Spine', 0.52 * e);
          this.rx('Spine1', 0.4 * e);
          this.rx('Neck', -0.38 * e);
          this.rx('Head', -0.22 * e);
          this.arms(0.1, -0.84, 0.52, -0.3, -0.9, 0.34, 0.97 * e);
        } else if (R.k === 4) {
          this.arms(0.8, 0.3, 0.05, -0.78, 0.6, -0.12, 0.95 * e);
          this.rx('Neck', 0.16 * e);
          this.rx('Head', 0.14 * e);
        } // mains sur la tête
        else if (R.k === 3) {
          this.arm1(R.m, 0.5, -0.62, 0.6, -0.62, 0.12, 0.78, 0.9 * e);
          this.arm1(-R.m, 0.55, -0.78, -0.28, -0.7, -0.6, 0.36, 0.9 * e);
        }
      }
      const ap = (this.ap = damp(this.ap || 0, s.appel ? 1 : 0, 7, dt));
      if (ap > 0.02) this.arm1(R.m, 0.32, 0.86 + 0.06 * Math.sin(this.idleT * 9), 0.38, 0.1, 0.95, 0.28, 0.95 * ap);
    }
    let ry = 0,
      tx = this.lean,
      tz = this.roll,
      ty = 0,
      corps = a && CORPS[a.nom] ? a.w : 0,
      ox = a && !corps ? (a.mirror ? -1 : 1) * 0.22 * a.w : 0;
    if (corps) {
      tx *= 1 - corps;
      tz *= 1 - corps;
    }
    if (a && (a.nom === 'tete' || a.nom === 'tete2')) {
      const u = (a.t - a.c.contact) / 0.16,
        h = Math.exp(-u * u * 1.2),
        r = Math.exp(-(u + 1.9) * (u + 1.9) * 0.7);
      this.rx('Spine1', (0.34 * h - 0.26 * r) * a.w);
      this.rx('Neck', (0.3 * h - 0.2 * r) * a.w);
      this.rx('Head', (0.22 * h - 0.12 * r) * a.w);
    } // coup de tête : le buste s'arme puis fouette
    {
      const q = (this.ct = damp(this.ct || 0, s.ctl ? 1 : 0, s.ctl ? 26 : 8, dt));
      if (q > 0.02 && !s.pose && !corps) {
        H.position.y -= 0.05 * q;
        this.rx('Spine', 0.1 * q);
        this.rx('Head', 0.14 * q);
        this.arms(0.72, -0.62, 0.05, 0.42, -0.55, 0.55, 0.55 * q);
      }
    } // contrôle : on amortit, bras écartés
    const k = s.k || 0,
      sd = s.side || 1;
    if (s.pose === 'dive') {
      if (s.rise) {
        // se relever : appui sur le bras et le genou, puis debout
        const u = 1 - k,
          e = u < 0.35 ? 1 - 0.35 * (u / 0.35) : 0.65 * Math.pow(1 - (u - 0.35) / 0.65, 1.6),
          c = Math.sin(Math.PI * Math.min(1, u * 1.05));
        tz = -sd * 1.42 * e;
        ox = -sd * 1.15 * e;
        ty = 0.12 * e;
        H.position.y -= 0.42 * c * (1 - e * 0.6);
        this.set('LeftUpLeg', -1.25, 0, 0.15, c * 0.8);
        this.set('RightUpLeg', -0.7, 0, -0.15, c * 0.8);
        this.set('LeftLeg', 1.9, 0, 0, c * 0.8);
        this.set('RightLeg', 1.75, 0, 0, c * 0.8);
        this.set('Spine', 0.4, 0, 0, c * 0.7);
        this.arms(0.45, -0.8, 0.45, 0.15, -0.9, 0.35, Math.max(c, e) * 0.85);
      } else {
        const pu = clamp(k / 0.28, 0, 1),
          fl = clamp((k - 0.18) / 0.82, 0, 1),
          e = fl * fl * (3 - 2 * fl),
          c = Math.sin(Math.PI * clamp(k / 0.45, 0, 1)); // appel, vol, réception
        tz = -sd * (1.45 * e + 0.28 * pu * (1 - e));
        ox = -sd * 1.15 * e;
        ty = 0.13 * e + Math.sin(Math.PI * fl) * (0.22 + 0.62 * (s.high || 0));
        H.position.y -= 0.2 * c;
        tx += 0.12 * c;
        const near = sd > 0 ? 'Left' : 'Right',
          far = sd > 0 ? 'Right' : 'Left';
        this.set(near + 'UpLeg', -0.95 * c - 0.35 * e, 0, sd * 0.1, Math.max(c, e) * 0.85);
        this.set(near + 'Leg', 1.2 * c + 0.75 * e, 0, 0, Math.max(c, e) * 0.85);
        this.set(far + 'UpLeg', -0.35 * c + 0.12 * e, 0, -sd * 0.18 * e, Math.max(c, e) * 0.85);
        this.set(far + 'Leg', 0.7 * c + 0.12 * e, 0, 0, Math.max(c, e) * 0.85);
        this.set('Spine1', 0, 0, -sd * 0.18 * e, e);
        this.arms(
          0.16 + 0.2 * (1 - e),
          0.35 + 0.65 * e,
          0.45 - 0.2 * e,
          -0.05,
          0.6 + 0.4 * e,
          0.55 - 0.35 * e,
          Math.min(1, pu * 1.1),
        );
      }
    } else if (s.pose === 'plonge') {
      tx = tz = ty = ox = 0;
      this.plongeon(s.pg, dt);
    } // arrêt : bassin et gants viennent du calcul du match, le corps d'un geste capté
    else if (s.pose === 'hold') {
      this.arms(0.16, -0.93, 0.22, -0.3, 0.3, 0.9, k);
    } else if (s.pose === 'throw') {
      const g = s.lache ? 1 - k : 0;
      this.arms(
        0.14,
        0.95 - 0.75 * g,
        0.1 + 0.95 * g,
        -0.34 + 0.2 * g,
        0.86 - 0.7 * g,
        -0.42 + 1.3 * g,
        Math.min(1, k * 1.6),
      );
      this.rx('Spine1', -0.16 * k + 0.3 * g * k);
      this.rx('Spine2', -0.12 * k);
    } else if (s.pose === 'avion') {
      const q = Math.sin(this.idleT * 2.6) * 0.3;
      this.arms(0.98, 0.14, -0.06, 0.98, 0.1, 0.02, k);
      tz += q * k;
      this.rx('Head', -0.12 * k);
    } else if (s.pose === 'genoux') {
      // glissade sur les genoux, buste en arrière, bras ouverts
      const e = k;
      H.position.y = H.position.y * (1 - e) + 0.47 * this.hipK * e;
      for (const S of ['Left', 'Right']) {
        const m = S === 'Left' ? 1 : -1;
        this.set(S + 'UpLeg', 0.1, 0, m * 0.2, e);
        this.set(S + 'Leg', 1.62, 0, 0, e);
        this.set(S + 'Foot', 0.75, 0, 0, e);
      }
      this.set('Spine', -0.1, 0, 0, e);
      this.set('Spine1', -0.16, 0, 0, e);
      this.set('Spine2', -0.12, 0, 0, e);
      this.set('Neck', -0.1, 0, 0, e);
      this.set('Head', -0.16, 0, 0, e);
      this.arms(0.8, 0.42 + 0.1 * Math.sin(this.idleT * 7), -0.1, 0.55, 0.8, 0.15, e);
      tx -= 0.1 * e;
    } else if (s.pose === 'joy') {
      this.arms(0.8, 0.6 + 0.12 * Math.sin(this.idleT * 9), 0.1, 0.35, 0.9, 0.15, k);
    } else if (s.pose === 'ready') {
      const bo = Math.sin(this.idleT * 7.5) * 0.012 * k;
      this.arms(0.55, -0.78, 0.3 + bo * 4, 0.12, -0.12 + bo * 6, 0.95, k * 0.7);
      H.position.y += bo;
    }
    if (s.pose !== 'plonge' && this.kp > 0) {
      this.kp = Math.max(0, this.kp - dt / 0.16);
      const e = this.kp * this.kp * (3 - 2 * this.kp),
        K = this.kq;
      for (let b = 0; b < this.N; b++) this.bones[b].quaternion.slerp(_q.fromArray(K, b * 4), e);
      H.position.y += (this.ky - H.position.y) * e;
    } // fin d'arrêt : retour en douceur
    /* gestes et duels, par-dessus la course */
    this.gk = damp(this.gk || 0, s.sk ? 1 : 0, s.sk ? 26 : 9, dt);
    if (s.sk) {
      if (this.gu === undefined || s.sk.u < this.gu - 0.2)
        this.gv = [0.8 + Math.random() * 0.42, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.35];
      this.gu = s.sk.u;
      this.gs = s.sk;
    } else this.gu = undefined;
    if (this.gk > 0.02 && this.gs && s.pose !== 'dive' && s.pose !== 'plonge') {
      const g = this.gs,
        gv = this.gv || [1, 0, 0],
        e = this.gk * gv[0],
        sd = g.side,
        u = g.u;
      this.rx('Spine1', gv[2] * 0.3 * this.gk);
      if (g.kind === 'passement') {
        const w = Math.sin(Math.PI * u);
        tz -= sd * 0.2 * w * e;
        H.position.y -= 0.05 * e;
        this.arms(0.72, -0.6, 0.2, 0.45, -0.55, 0.7, 0.45 * e);
      } else if (g.kind === 'crochet') {
        tz -= sd * 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.3)) * e;
        H.position.y -= 0.08 * e;
        this.arms(0.8, -0.45, 0.05, 0.5, -0.4, 0.5, 0.5 * e);
      } else if (g.kind === 'retour') {
        tx -= 0.16 * Math.sin(Math.PI * u) * e;
        H.position.y -= 0.09 * e;
        this.arms(0.75, -0.5, 0.2, 0.45, -0.4, 0.6, 0.5 * e);
      } else if (g.kind === 'pont') tx += 0.14 * (1 - u) * e;
      else if (g.kind === 'roulette') {
        ry = sd * 6.2832 * clamp((u - 0.06) / 0.82, 0, 1);
        if (ry > 6.28 || ry < -6.28) ry = 0;
        H.position.y -= 0.07 * e * Math.sin(Math.PI * u);
        tx -= 0.06 * e;
        this.arms(0.9, -0.25, 0.05, 0.6, -0.2, 0.45, 0.7 * e);
      } // tour complet autour du ballon
      else if (g.kind === 'elastico') {
        const q = u < 0.42 ? -Math.sin((Math.PI * u) / 0.42) : Math.sin((Math.PI * (u - 0.42)) / 0.58) * 1.25;
        tz -= sd * 0.27 * q * e;
        H.position.y -= 0.09 * e;
        this.arms(0.85, -0.5, 0.1, 0.55, -0.35, 0.5, 0.6 * e);
      } else if (g.kind === 'double') {
        const q = u < 0.5 ? -Math.sin(Math.PI * u * 2) * 0.8 : Math.sin(Math.PI * (u - 0.5) * 2) * 1.1;
        tz -= sd * 0.24 * q * e;
        H.position.y -= 0.07 * e;
        this.arms(0.75, -0.55, 0.2, 0.5, -0.45, 0.6, 0.5 * e);
      } else if (g.kind === 'talonnade') {
        tx += 0.16 * Math.sin(Math.PI * u) * e;
        this.set('RightLeg', 1.35 * Math.sin(Math.PI * Math.min(1, u * 1.7)), 0, 0, 0.7 * e * (u < 0.6 ? 1 : 0));
      } else if (g.kind === 'foulard') {
        const q = Math.sin(Math.PI * Math.min(1, u * 2.2)) * (u < 0.46 ? 1 : 0);
        tx += 0.24 * q * e;
        this.set('RightLeg', 1.9 * q, 0, 0, q * e);
        this.set('LeftLeg', 0.9 * q, 0, 0, q * 0.8 * e);
        this.arms(0.9, -0.1, -0.15, 0.7, 0.05, 0.3, 0.6 * e);
        this.rx('Head', 0.25 * u * e);
      }
    }
    {
      const cible =
          s.gk && !s.pose && !a
            ? clamp(Math.max(((s.alert || 0) - 0.28) * 2.5, (s.set || 0) * 1.4), 0, 1) *
              (1 - clamp((spd - 4.4) / 1.4, 0, 1))
            : 0,
        G = (this.gd = damp(this.gd || 0, cible, 6, dt));
      this.debout = 0;
      /* debout : coudes un peu pliés, paumes vers les cuisses, un appui après l'autre */
      if (!s.pose && !a) {
        const e = clamp(1 - v / 2.2, 0, 1) * (1 - G) * (1 - this.gk) * (1 - wm);
        if (e > 0.01) {
          const o = Math.sin(this.idleT * 0.9 + (this.nz ? this.nz[0] : 0)) * 0.02;
          this.debout = e;
          const p = this.attente.suit(this.al, v < 0.2, dt);
          /* mains sur les hanches ou sur les cuisses : l'attitude ne reprend pas les bras */
          const bras = e * (1 - (this.rep ? this.rep.w : 0));
          for (const m of [1, -1]) {
            const S = m > 0 ? 'Left' : 'Right',
              [x, z, c] = m > 0 ? p.bg : p.bd,
              libre = p.appui * m < 0 ? p.libre : 0,
              genou = p.plie + libre,
              U = this.bn[S + 'UpLeg'].quaternion;
            this.arm1(m, x + o * m, -0.96, z, 0.1, -0.9, c + z + o, 0.8 * bras);
            this.paume(m, -1, -0.1, -0.05, 0.85 * bras);
            U.premultiply(_q.setFromAxisAngle(Z, m * (p.ecart - 0.022) * e));
            U.premultiply(_q.setFromAxisAngle(X, -(p.pas * m + genou * 0.5) * e));
            this.rx(S + 'Leg', genou * e);
            this.rx(S + 'Foot', (p.pas * m - genou * 0.5) * e);
            this.bn[S + 'Foot'].quaternion.premultiply(_q.setFromAxisAngle(Y, -m * 0.13 * e));
            const f = this.ft[m > 0 ? 0 : 1],
              leve = this.attente.pieds[m > 0 ? 0 : 1];
            if (leve) {
              f.on = false;
              f.sw = leve;
            }
          }
          H.position.x += p.appui * e;
          H.position.y -= (0.1 * p.plie + 0.35 * p.pas * p.pas) * e;
          H.quaternion.premultiply(_q.setFromAxisAngle(Z, p.appui * 1.3 * e));
          this.rx('Spine', (p.buste - 0.03) * e);
          this.bn.Spine1.quaternion.premultiply(_q.setFromAxisAngle(Z, -p.appui * 1.3 * e));
          this.rx('Neck', -p.buste * 0.7 * e);
          this.rx('Spine2', -0.03 * e);
        }
      }
      /* garde du gardien : mains devant, à hauteur de taille, paumes ouvertes ; il rebondit sur l'avant du pied, puis se fige quand on tire */
      if (G > 0.02 && !s.pose && !a) {
        const pr = clamp((s.set || 0) * 1.2, 0, 1),
          b = Math.sin(this.idleT * (6 + 3 * pr)) * (s.set > 0.9 ? 0 : 1);
        this.arms(0.5, -0.78, 0.38 + 0.03 * b, 0.12, 0.02 + 0.2 * pr, 0.98, Math.min(1, 1.15 * G));
        for (const m of [1, -1]) this.paume(m, -0.7, -0.7, 0.1, 0.95 * G, 0.7);
        H.position.y -= (0.035 + 0.03 * pr) * G - 0.007 * b * G;
        this.rx('Spine', 0.05 * G);
        this.rx('Neck', -0.05 * G);
      }
      /* joueur de champ en pas chassés : fléchi, pas accroupi */
      if (!s.gk && sh > 0.02 && !a) {
        H.position.y += 0.045 * sh;
        this.rx('Spine', -0.24 * sh);
        this.rx('Spine1', -0.14 * sh);
        this.rx('Neck', 0.22 * sh);
      }
    }
    this.st = damp(this.st || 0, s.stag ? 1 : 0, s.stag ? 22 : 7, dt);
    if (s.stag) {
      this.sx = s.sgx;
      this.sz = s.sgz;
    }
    if (this.st > 0.02 && s.pose !== 'dive' && s.pose !== 'plonge') {
      const e = this.st,
        cy = Math.cos(this.yaw),
        sy = Math.sin(this.yaw),
        l = this.sx * cy - this.sz * sy,
        f = this.sx * sy + this.sz * cy,
        wb = 1 + 0.25 * Math.sin(this.idleT * 17);
      tz -= l * 0.42 * e * wb;
      tx += f * 0.34 * e * wb;
      H.position.y -= 0.07 * e;
      this.arms(0.85, -0.05, 0.1, 0.75, 0.05, 0.45, 0.75 * e);
    }
    this.ch = damp(this.ch || 0, s.chg ? 1 : 0, s.chg ? 24 : 9, dt);
    if (s.chg) {
      this.sx = s.sgx;
      this.sz = s.sgz;
    }
    if (this.ch > 0.02 && s.pose !== 'dive' && s.pose !== 'plonge') {
      const e = this.ch,
        cy = Math.cos(this.yaw),
        sy = Math.sin(this.yaw),
        l = this.sx * cy - this.sz * sy,
        f = this.sx * sy + this.sz * cy;
      tz -= l * 0.36 * e;
      tx += f * 0.2 * e;
      this.arms(0.18, -0.95, -0.1, 0.05, -0.5, 0.85, 0.8 * e);
    }
    /* au contact : on s'appuie sur l'adversaire, l'avant-bras de ce côté se place entre les deux corps */
    this.apu = damp(this.apu || 0, (s.appui || 0) * (1 - Math.max(this.st, this.ch)), 12, dt);
    if (this.apu > 0.03 && !s.pose && !a) {
      const e = this.apu,
        cy = Math.cos(this.yaw),
        sy = Math.sin(this.yaw);
      this.al2 = damp(this.al2 || 0, s.apx * cy - s.apz * sy, 14, dt);
      this.af2 = damp(this.af2 || 0, s.apx * sy + s.apz * cy, 14, dt);
      const l = this.al2,
        f = this.af2,
        m = l >= 0 ? 1 : -1,
        c = Math.min(1, Math.abs(l) * 1.3);
      tz -= l * 0.15 * e;
      tx += f * 0.12 * e;
      this.arm1(m, 0.66, -0.68, -0.1 + 0.35 * Math.max(0, f), 0.1, -0.35, 0.92, 0.78 * e * c);
      if (f > 0.55) this.arms(0.42, -0.62, 0.55, -0.15, 0.25, 0.95, 0.6 * e * (f - 0.55) * 2.2);
      H.position.y -= 0.035 * e;
    }
    this.pr = damp(this.pr || 0, s.shield ? 1 : 0, 9, dt);
    if (this.pr > 0.02 && !s.pose) {
      const e = this.pr;
      H.position.y -= 0.09 * e;
      tx -= 0.1 * e;
      this.rx('Spine', 0.16 * e);
      this.arms(0.88, -0.42, -0.2, 0.7, -0.35, 0.15, 0.8 * e);
    }
    /* la tête suit le ballon */
    if (s.pose === 'menu') {
      // présentation : pose tenue, calculée sans capture, seuls le souffle et le regard bougent
      const t = this.idleT,
        br = Math.sin(t * 1.5),
        I = _q.identity();
      for (const b of this.bones) b.quaternion.copy(I);
      H.position.set(0.012, this.hip0 - 0.006, 0);
      tx = tz = ty = ox = 0;
      /* appui sur la jambe droite, l'autre relâchée ; en miroir, l'inverse */
      const m = s.miroir ? -1 : 1;
      const [appui, libre] = s.miroir ? ['Left', 'Right'] : ['Right', 'Left'];
      H.position.x = -0.022 * m;
      H.quaternion.setFromEuler(_e.set(0, -0.05 * m, -0.035 * m));
      this.set(appui + 'UpLeg', 0.015, 0.04 * m, 0.055 * m, 1);
      this.set(appui + 'Leg', 0, 0, 0, 1);
      this.set(appui + 'Foot', -0.01, -0.04 * m, 0.03 * m, 1);
      this.set(libre + 'UpLeg', -0.13, 0.1 * m, -0.085 * m, 1);
      this.set(libre + 'Leg', 0.2, 0, 0, 1);
      this.set(libre + 'Foot', -0.06, 0.1 * m, 0.075 * m, 1);
      this.arm1(1, 0.22, -0.97, -0.09, 0.08, -0.91, 0.4, 1);
      this.arm1(-1, 0.24, -0.96, -0.07, 0.07, -0.89, 0.44, 1);
      this.paume(1, -1, -0.1, -0.5, 1);
      this.paume(-1, -1, -0.1, -0.5, 1);
      this.set('Spine', 0.02, 0.02 * m, 0.03 * m, 1);
      this.set('Spine1', -0.045 + 0.007 * br, 0, 0, 1);
      this.set('Spine2', -0.03 + 0.006 * br, 0, 0, 1);
      this.rx('LeftShoulder', -0.01 * br);
      this.rx('RightShoulder', -0.01 * br);
      B.Neck.quaternion.setFromEuler(_e.set(0.05, 0.05 * Math.sin(t * 0.4), 0));
      B.Head.quaternion.setFromEuler(
        _e.set(0.02 - 0.006 * br, -0.12 + 0.1 * Math.sin(t * 0.4), 0.015 * Math.sin(t * 0.31)),
      );
    }
    /* cheveux longs : un ressort, poussé par la course, les virages et les appuis */
    if (this.ba) {
      const n = Math.min(dt, 0.033),
        c = Math.cos(this.yaw),
        z = Math.sin(this.yaw),
        lx = s.vx * c - s.vz * z,
        lz = s.vx * z + s.vz * c,
        hy = H.position.y,
        vy = this.hy0 === undefined ? 0 : (hy - this.hy0) / Math.max(dt, 1e-3);
      this.hy0 = hy;
      /* les cheveux passent d'une épaule à l'autre à chaque foulée */
      const foulee = clamp(B.LeftUpLeg.quaternion.x - B.RightUpLeg.quaternion.x, -0.7, 0.7);
      const t = [
        -lx * 0.014 - lat * 0.006 + foulee * 0.13 * Math.min(1, v / 4.5),
        Math.min(0.08, Math.abs(lz) * 0.011),
        -Math.max(0, lz) * 0.019 + Math.max(0, -lz) * 0.008,
      ];
      for (let e = 0; e < 3; e++) {
        const f = (t[e] - this.ba[e]) * 95 - this.bv[e] * 7 - (e === 1 ? clamp(vy, -2, 2) * 2.4 : 0);
        this.bv[e] += f * n;
        this.ba[e] = clamp(this.ba[e] + this.bv[e] * n, -0.17, e === 2 ? 0 : 0.17);
      }
    }
    if (
      s.lookX !== undefined &&
      !(corps > 0.3 && (a.nom === 'chute' || a.nom === 'releve' || SOL[a.nom])) &&
      s.pose !== 'dive' &&
      s.pose !== 'plonge'
    ) {
      let r = Math.atan2(s.lookX - s.x, s.lookZ - s.z) - this.yaw;
      r = ((((r + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
      this.hd = damp(this.hd || 0, Math.abs(r) < 2.2 ? clamp(r, -1, 1) : 0, 6, dt);
      const d = Math.hypot(s.lookX - s.x, s.lookZ - s.z);
      B.Neck.quaternion.premultiply(_q.setFromAxisAngle(Y, this.hd * 0.45));
      B.Head.quaternion.premultiply(_q.setFromAxisAngle(Y, this.hd * 0.45));
      const m = clamp((v - 1.5) / 2, 0, 1);
      this.haut = damp(
        this.haut ?? 1,
        s.porte ? (s.touch > 0.05 || Math.sin(this.idleT * 2.3 + (this.nz ? this.nz[1] : 0)) < -0.35 ? 1 : 0.1) : 1,
        7,
        dt,
      );
      this.rx('Head', clamp(0.9 / Math.max(d, 1.6), 0, 0.35) * 0.75 * this.haut - 0.13 * m);
      this.rx('Neck', -0.09 * m * (1.3 - 0.3 * this.haut));
    } // balle au pied : la tête se lève pour regarder le jeu, et ne replonge qu'à la touche
    if (!s.pose && !corps && Math.abs(tz) > 0.02) {
      B.Spine2.quaternion.premultiply(_q.setFromAxisAngle(Z, -tz * 0.24));
      B.Neck.quaternion.premultiply(_q.setFromAxisAngle(Z, -tz * 0.26));
      B.Head.quaternion.premultiply(_q.setFromAxisAngle(Z, -tz * 0.24));
    } // dans un virage le corps penche, la tête reste droite
    if (corps && s.acy) ty += s.acy * a.w * Math.exp(-(((a.t - a.c.contact) / 0.17) ** 2)); // un ballon un peu plus haut ou plus bas : le saut s'adapte
    this.tilt.rotation.set(tx, ry, tz);
    this.tilt.position.set(ox, ty + (s.jump || 0), 0);
    this.tn = s.tend || 0;
    this.ball = s.touch > 0.02 || this.gk > 0.3 ? s : null;
    const free =
      corps > 0.25 && SOL[a.nom]
        ? a.t > SOL[a.nom] && a.t < a.c.dur - 0.2
        : (corps > 0.25 &&
            a.nom !== 'joie' &&
            a.nom !== 'poulet' &&
            !(
              (a.nom === 'releve' && a.t > 0.75) ||
              (a.nom === 'chute' && a.t > 2.1) ||
              (a.nom[0] !== 'c' &&
                a.nom !== 'releve' &&
                hip < (this.hip0 / this.hipK) * 0.985 &&
                a.t < a.c.contact - 0.12)
            )) ||
          (s.pose === 'plonge' && !s.pg.debout) ||
          s.pose === 'dive' ||
          s.pose === 'slide' ||
          s.pose === 'genoux' ||
          (s.jump || 0) > 0.02;
    if (s.pose !== 'menu') this.plant(dt, free, Math.hypot(s.x - (this.lx ?? s.x), s.z - (this.lz ?? s.z)) > 0.9);
    this.lx = s.x;
    this.lz = s.z;
  }
  /* Gardien : la pose vient d'un clip choisi selon la hauteur du ballon (g.cl), calé sur le vol, la réception puis le relevé.
     Le bassin (gx, gy) et les gants (hx, hy) restent ceux du match : ce que l'on voit est ce qui arrête. */
  plongeon(g, dt) {
    const S = this.scale,
      sd = g.s,
      B = this.bn,
      H = this.bones[0],
      N = this.N,
      c = AN[g.cl] || AN.g_mi,
      deb = !!g.debout,
      mir = !deb && sd < 0,
      A = this.ka || (this.ka = new Float32Array(N * 4)),
      L = this.kb || (this.kb = new Float32Array(N * 4)),
      K = this.kq || (this.kq = new Float32Array(N * 4)),
      hx0 = this.hx,
      hz0 = this.hz;
    if (!(this.kp > 0) || (g.ph === 0 && this.kph > 0)) this.kt = 0;
    this.kp = Math.min(1, (this.kp || 0) + dt / 0.08);
    this.kph = g.ph;
    if (g.ph === 0) this.kt = Math.max(this.kt, c.contact * Math.min(1, g.u));
    else if (g.ph === 1) this.kt = Math.min(c.dur, Math.max(this.kt, c.contact) + dt * (deb ? 0.8 : 1.25));
    A.fill(0);
    let y = this.sample(c, this.kt, 1, mir, A) * this.hipK,
      e = 0;
    if (g.ph === 2) {
      const r = clamp(g.r, 0, 1);
      e = lisse(r, 0, 0.32);
      L.fill(0);
      const yl = this.sample(AN.g_leve, r * AN.g_leve.dur, 1, mir, L) * this.hipK;
      y = (g.gy / S) * (1 - e) + yl * e;
    }
    this.hx = hx0;
    this.hz = hz0;
    for (let b = 0; b < N; b++) {
      const d = b * 4;
      _qa.set(A[d], A[d + 1], A[d + 2], A[d + 3]).normalize();
      if (b === 0 && !deb) {
        // inclinaison du corps : celle du match, partagée entre le bassin et le dos
        _va.set(0, 1, 0).applyQuaternion(_qa);
        const a0 = Math.atan2(_va.x, _va.y);
        let q = sd * g.A - a0;
        q -= 6.28318 * Math.round(q / 6.28318);
        this.kd = clamp(q, -0.9, 0.9) * (1 - e);
        _qa.premultiply(_q.setFromAxisAngle(Z, -this.kd * 0.6));
      }
      if (e > 0) {
        _qb.set(L[d], L[d + 1], L[d + 2], L[d + 3]).normalize();
        if (b === 0) _qb.premultiply(_q.setFromAxisAngle(Y, sd * 1.5708 * (1 - lisse(g.r, 0.15, 0.9))));
        _qa.slerp(_qb, e);
      }
      this.bones[b].quaternion.slerp(_qa, this.kp);
    }
    if (!deb) {
      const q = -this.kd * 0.2 * this.kp;
      for (const n of ['Spine1', 'Spine2']) B[n].quaternion.multiply(_q.setFromAxisAngle(Z, q));
    }
    if (g.ph !== 2) y = deb ? Math.max(y, g.gy > 0.95 ? g.gy / S : 0) : g.gy / S;
    H.position.x = g.gx / S;
    H.position.z = 0;
    H.position.y += (y - H.position.y) * this.kp;
    /* gants : ils vont au ballon du calcul ; après une parade, les bras reprennent le geste */
    const ap = g.ph === 0 ? 1 : Math.max(0, 1 - (this.kt - c.contact) / 0.22),
      k = (g.pris ? 1 : ap) * Math.min(1, g.ext * (deb ? 1.6 : 1.5)) * this.kp;
    if (k > 0.01) {
      const ux = g.hx - g.gx,
        uy = g.hy - g.gy - 0.4,
        l = Math.hypot(ux, uy) || 1,
        px = (uy / l) * 0.105,
        py = (-ux / l) * 0.105,
        loin = !deb && !g.pris && g.A > 0.9;
      let df = 0,
        dx = 0,
        dy = 0;
      for (const m of [1, -1]) {
        const q = deb ? m : px >= 0 ? m : -m;
        this.bras(
          m,
          (g.hx + px * q) / S,
          Math.max(0.07, (g.hy + py * q) / S),
          0.17 / S,
          loin && m !== sd ? k * 0.5 : k,
        );
        if (this.brD > df) {
          df = this.brD;
          dx = this.brX;
          dy = this.brY;
        }
        this.paume(m, 0, -0.15, 1, 0.85 * k, 0.35);
      }
      df = Math.min(df, 0.32) * k;
      H.position.x += dx * df;
      H.position.y += dy * df;
    } // trop court : le corps s'étire vers le ballon
    if (!deb && g.ph > 0) {
      let bas = 9;
      for (const n of ['Left', 'Right']) {
        _va.copy(B[n + 'UpLeg'].position).applyQuaternion(H.quaternion);
        _vb.copy(B[n + 'Leg'].position).applyQuaternion(_q.copy(H.quaternion).multiply(B[n + 'UpLeg'].quaternion));
        bas = Math.min(bas, H.position.y + _va.y + _vb.y);
      }
      if (bas < 0.06) H.position.y += 0.06 - bas;
    } // genoux sur l'herbe
    for (const m of [1, -1]) {
      const h = this.main(m);
      if (h.y < 0.075 / S) this.bras(m, h.x + (h.x - H.position.x) * 0.12, 0.085 / S, h.z, 1, 0);
    } // les mains se posent sur l'herbe, jamais dessous
    for (let b = 0; b < N; b++) this.bones[b].quaternion.toArray(K, b * 4);
    this.ky = H.position.y;
  }
  /* amène une main (m : 1 gauche, -1 droite) sur un point du repère du joueur ; l'épaule tourne, le coude plie dans son plan */
  main(m) {
    const B = this.bn,
      S = m > 0 ? 'Left' : 'Right',
      p = this.mnP || (this.mnP = new THREE.Vector3()),
      q = this.mnQ || (this.mnQ = new Q());
    p.copy(this.bones[0].position);
    q.copy(this.bones[0].quaternion);
    for (const o of [B.Spine, B.Spine1, B.Spine2, B[S + 'Shoulder'], B[S + 'Arm'], B[S + 'ForeArm'], B[S + 'Hand']]) {
      p.add(_va.copy(o.position).applyQuaternion(q));
      q.multiply(o.quaternion);
    }
    return p;
  }
  bras(m, x, y, z, k, pa_ = 0.09) {
    const B = this.bn,
      S = m > 0 ? 'Left' : 'Right',
      U = B[S + 'Arm'],
      F = B[S + 'ForeArm'],
      h = this.brP || (this.brP = [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Vector3())),
      q = this.brQ || (this.brQ = [0, 1, 2, 3].map(() => new Q())),
      [pa, pc, ph, a, b, n, t] = h,
      [qp, qa, qf, r] = q;
    pa.copy(this.bones[0].position);
    qp.copy(this.bones[0].quaternion);
    for (const o of [B.Spine, B.Spine1, B.Spine2, B[S + 'Shoulder']]) {
      pa.add(a.copy(o.position).applyQuaternion(qp));
      qp.multiply(o.quaternion);
    }
    pa.add(a.copy(U.position).applyQuaternion(qp));
    qa.copy(qp).multiply(U.quaternion);
    pc.copy(F.position).applyQuaternion(qa).add(pa);
    qf.copy(qa).multiply(F.quaternion);
    ph.copy(B[S + 'Hand'].position)
      .applyQuaternion(qf)
      .add(pc);
    t.set(x, y, z).sub(pa);
    const l1 = pc.distanceTo(pa),
      l2 = ph.distanceTo(pc),
      L = t.length() || 1,
      d = clamp(L - pa_, Math.abs(l1 - l2) + 0.13, (l1 + l2) * 0.992);
    t.multiplyScalar(1 / L);
    this.brD = Math.max(0, L - pa_ - (l1 + l2) * 0.992);
    this.brX = t.x;
    this.brY = t.y;
    a.copy(pc).sub(pa);
    b.copy(ph).sub(pc);
    n.crossVectors(a, b);
    if (n.lengthSq() < 1e-6) n.set(1, 0, 0).applyQuaternion(qa);
    n.normalize();
    const cur = a.angleTo(b),
      veut = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    r.setFromAxisAngle(n, veut - cur);
    b.applyQuaternion(r);
    qf.premultiply(r);
    a.add(b).normalize();
    r.setFromUnitVectors(a, t);
    qa.premultiply(r);
    qf.premultiply(r);
    r.copy(qa).invert().multiply(qf);
    F.quaternion.slerp(r, k);
    r.copy(qp).invert().multiply(qa);
    U.quaternion.slerp(r, k);
  }
  /* hauteur de la semelle au-dessus de l'herbe, pour le bassin en cours (_hp, _hq) */
  semelle(f) {
    const B = this.bn,
      S = this.scale;
    _uq.copy(_hq).multiply(B[f.up].quaternion);
    _lq.copy(_uq).multiply(B[f.lo].quaternion);
    _fq.copy(_lq).multiply(B[f.an].quaternion);
    let y = _hp.y + _h.copy(B[f.up].position).applyQuaternion(_hq).y * S;
    y += _h.copy(B[f.lo].position).applyQuaternion(_uq).y * S;
    y += _h.copy(B[f.an].position).applyQuaternion(_lq).y * S;
    return y + Math.min(_h.copy(f.tv).applyQuaternion(_fq).y, _h.copy(f.hv).applyQuaternion(_fq).y) * S;
  }
  /* Appuis. Le point fixe est la semelle, pas la cheville : on pose le talon, on roule, on pousse sur la pointe.
     Tant que l'appui dure, ce point ne bouge pas ; si la jambe devient trop courte, le talon se lève autour de la pointe. */
  plant(dt, free, jump) {
    const B = this.bn,
      S = this.scale;
    _q1.setFromAxisAngle(Y, this.yaw);
    _q2b.setFromEuler(this.tilt.rotation);
    const Q0 = _q3.copy(_q1).multiply(_q2b);
    _p0.copy(this.tilt.position).applyQuaternion(_q1).multiplyScalar(S).add(this.root.position);
    const H = this.bones[0];
    _hp.copy(H.position).applyQuaternion(Q0).multiplyScalar(S).add(_p0);
    _hq.copy(Q0).multiply(H.quaternion);
    /* debout : le bassin descend ou remonte jusqu'à ce que la semelle la plus basse touche l'herbe */
    const deb = free || jump ? 0 : this.debout || 0;
    {
      const bas = deb > 0.01 ? Math.min(this.semelle(this.ft[0]), this.semelle(this.ft[1])) : 0;
      this.assise = damp(this.assise || 0, clamp(-bas, -0.12, 0.12) * deb, 14, dt);
      _hp.y += this.assise;
      H.position.y += this.assise / S;
    }
    /* pied qui joue le ballon : le plus proche parmi les pieds en l'air ; pendant un geste, c'est le pied du côté du geste */
    let play = null;
    const bl = this.ball;
    if (bl && !free) {
      if (this.gk > 0.3 && this.gs)
        play =
          this.ft[
            this.gs.kind === 'passement' || this.gs.kind === 'crochet'
              ? this.gs.side > 0
                ? 0
                : 1
              : this.phase % 1 < 0.5
                ? 0
                : 1
          ];
      else if (this.tn > 0.02) {
        if (!this.tn0) {
          const dx = bl.lookX - this.root.position.x,
            dz = bl.lookZ - this.root.position.z;
          this.tn0 = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) >= 0 ? 1 : 2;
        }
        play = this.ft[this.tn0 - 1];
      } else {
        const a = this.ft[0],
          c = this.ft[1];
        play = a.on && !c.on ? c : c.on && !a.on ? a : this.lastPlay || a;
      }
      this.lastPlay = play;
    }
    if (!(this.tn > 0.02)) this.tn0 = 0;
    ecarte(B, this.ft, _hq, {
      echelle: S,
      vitesse: this.sp,
      part: free || this.act || this.gk > 0.3 || this.tn > 0.25 ? 0 : 1,
      dt,
    });
    const wq = this.wm || 0,
      tol = 0.11 * Math.abs(Math.sin(this.tilt.rotation.z)) + 0.05 * Math.abs(Math.sin(this.tilt.rotation.x)); // penché dans un virage, le pied extérieur se soulève un peu : il reste un appui
    for (const f of this.ft) {
      if (f === play && (this.gk > 0.3 || this.tn > 0.25)) {
        f.on = false;
        f.sw = Math.max(f.sw, 0.05);
      } // seul un geste technique lève un pied d'appui ; une simple touche se fait avec le pied déjà en l'air
      /* debout, un pied resté trop loin de sa place : un petit pas, l'autre pied tenant le sol */
      const autre = this.ft[f.m > 0 ? 1 : 0];
      if (deb > 0.5 && f.on && Math.hypot(f.ox, f.oz) > REPLACE * S && autre.on && autre.sw <= 0) {
        f.on = false;
        f.sw = 0.2;
      }
      const U = B[f.up],
        L = B[f.lo],
        N = B[f.an];
      _h.copy(U.position).applyQuaternion(_hq).multiplyScalar(S).add(_hp);
      _uq.copy(_hq).multiply(U.quaternion);
      _k.copy(L.position).applyQuaternion(_uq).multiplyScalar(S).add(_h);
      _lq.copy(_uq).multiply(L.quaternion);
      _a0.copy(N.position).applyQuaternion(_lq).multiplyScalar(S).add(_k);
      _fq.copy(_lq).multiply(N.quaternion);
      const l1 = _k.distanceTo(_h),
        l2 = _a0.distanceTo(_k),
        reach = (l1 + l2) * 0.997;
      _pt.copy(f.tv).applyQuaternion(_fq).multiplyScalar(S).add(_a0);
      _ph.copy(f.hv).applyQuaternion(_fq).multiplyScalar(S).add(_a0);
      f.sw = Math.max(0, f.sw - dt);
      /* un pied qui file encore vers l'avant au ras de l'herbe n'est pas posé : on attend qu'il ralentisse */
      const file = Math.hypot(_a0.x - (f.ax ?? _a0.x), _a0.z - (f.az ?? _a0.z)) / Math.max(dt, 1e-3);
      f.ax = _a0.x;
      f.az = _a0.z;
      const low = Math.min(_pt.y, _ph.y),
        pose = f.on || file < 1.5 + 0.25 * this.sp,
        down =
          !free && pose && f.sw <= 0 && low < ((f.on ? 0.05 + 0.02 * wq : 0.032 + 0.012 * wq) + tol + 0.1 * deb) * S;
      let kd = f.kd;
      if (kd ? _ph.y < _pt.y - 0.015 : _pt.y < _ph.y - 0.015) kd = 1 - kd; // kd : 1 pointe, 0 talon
      if (free || jump) {
        f.on = false;
        f.ox = f.oz = f.oy = f.pt = 0;
      }
      const c = kd ? _pt : _ph;
      if (down && (!f.on || kd !== f.kd)) {
        f.on = true;
        f.x = c.x + f.ox;
        f.z = c.z + f.oz;
      }
      f.kd = kd;
      if (!down) f.on = false;
      let pit = 0;
      if (f.on) {
        f.ox = f.x - c.x;
        f.oz = f.z - c.z;
        f.oy = damp(f.oy, -low, 25, dt);
        _t.set(_a0.x + f.ox, _a0.y + f.oy, _a0.z + f.oz);
        if (_t.distanceTo(_h) > reach) {
          // jambe tendue : le talon se lève, la pointe reste
          const tx = _pt.x + f.ox,
            tz = _pt.z + f.oz,
            ty = Math.max(0, _pt.y + f.oy);
          _n.set(1, 0, 0).applyQuaternion(_fq);
          for (pit = 0.12; pit < 1.1; pit += 0.12) {
            _fr.setFromAxisAngle(_n, pit).multiply(_fq);
            _w.copy(f.tv).applyQuaternion(_fr).multiplyScalar(S);
            _t.set(tx - _w.x, ty - _w.y, tz - _w.z);
            if (_t.distanceTo(_h) <= reach) break;
          }
          if (!f.kd) {
            f.kd = 1;
            f.x = tx;
            f.z = tz;
          }
        }
        if (pit >= 1.1 || Math.hypot(f.ox, f.oz) > 0.42 * S) {
          f.on = false;
          f.sw = 0.13;
        }
      }
      f.pt = f.on ? damp(f.pt, pit, 40, dt) : f.pt * Math.exp(-12 * dt);
      if (!f.on) {
        const d = Math.exp(-11 * dt);
        f.ox *= d;
        f.oz *= d;
        f.oy *= d;
        if (f.sw > 0) f.oy = damp(f.oy, Math.max(0, 0.075 - low) * S, 30, dt);
      } // appui rompu : petit pas, le pied quitte le sol
      if (f.pt > 0.01) {
        _n.set(1, 0, 0).applyQuaternion(_fq);
        _fr.setFromAxisAngle(_n, f.pt).multiply(_fq);
      } else _fr.copy(_fq);
      _w.copy(f.on && f.pt > 0.01 ? f.tv : _z0)
        .applyQuaternion(_fr)
        .multiplyScalar(S);
      if (f.on && f.pt > 0.01) _t.set(_pt.x + f.ox - _w.x, Math.max(0, _pt.y + f.oy) - _w.y, _pt.z + f.oz - _w.z);
      else _t.set(_a0.x + f.ox, _a0.y + f.oy, _a0.z + f.oz);
      {
        const y1 = _v2.copy(f.tv).applyQuaternion(_fr).y * S + _t.y,
          y2 = _v2.copy(f.hv).applyQuaternion(_fr).y * S + _t.y,
          m = Math.min(y1, y2);
        if (m < 0) _t.y -= m;
      } // jamais sous l'herbe
      if (f === play && (!f.on || this.gk > 0.3 || this.tn > 0.25)) {
        // la chaussure vient au contact du ballon
        let k = bl.touch * 0.85,
          gx = bl.lookX,
          gz = bl.lookZ,
          gy = 0.175 * S;
        const g = this.gs,
          e = this.gk;
        if (e > 0.3 && g) {
          const u = g.u;
          if (g.kind === 'passement') {
            const an = this.yaw + g.side * (-1.1 + 4.4 * u);
            gx += Math.sin(an) * 0.24;
            gz += Math.cos(an) * 0.24;
            gy = (0.13 + 0.12 * Math.sin(Math.PI * u)) * S;
            k = e * Math.sin(Math.PI * u);
          } else if (g.kind === 'retour') {
            gy = 0.24 * S;
            k = e * (1 - u);
          } else if (g.kind !== 'feinte') k = e * Math.max(0, 1 - u * 1.6);
          else k = 0;
        }
        const dx = _a0.x - gx,
          dz = _a0.z - gz,
          d = Math.hypot(dx, dz) || 1;
        if (d < (this.tn > 0 ? 1.15 : 0.95) && k > 0) {
          if (this.tn > 0) gy = Math.min(0.62, Math.max(gy, (bl.ballY || 0) + 0.06));
          gx += (dx / d) * 0.13;
          gz += (dz / d) * 0.13;
          _t.x += (gx - _t.x) * k;
          _t.z += (gz - _t.z) * k;
          _t.y += (gy - _t.y) * k;
        }
      }
      f.wx = _t.x;
      f.wz = _t.z;
      if (Math.abs(_t.x - _a0.x) + Math.abs(_t.y - _a0.y) + Math.abs(_t.z - _a0.z) < 0.002 && f.pt < 0.01) continue;
      const d = clamp(_t.distanceTo(_h), 0.25, reach);
      _u.copy(_k).sub(_h);
      _v2.copy(_a0).sub(_k);
      _n.crossVectors(_u, _v2);
      if (_n.lengthSq() < 1e-7) _n.set(1, 0, 0).applyQuaternion(_uq);
      _n.normalize();
      const cur = _u.angleTo(_v2),
        want = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
      _d1.setFromAxisAngle(_n, want - cur);
      _v2.applyQuaternion(_d1);
      _w.copy(_k).add(_v2).sub(_h).normalize();
      _u.copy(_t).sub(_h).normalize();
      _d2.setFromUnitVectors(_w, _u);
      _uq.premultiply(_d2);
      _lq.premultiply(_d1).premultiply(_d2);
      U.quaternion.copy(_i.copy(_hq).invert()).multiply(_uq);
      L.quaternion.copy(_i.copy(_uq).invert()).multiply(_lq);
      N.quaternion.copy(_i.copy(_lq).invert()).multiply(_fr);
      if (f.pt > 0.01) B[f.to].quaternion.multiply(_i.setFromAxisAngle(X, -f.pt * 0.6)); // les orteils plient
    }
  }
  bone(n, v) {
    return this.bn[n].getWorldPosition(v);
  }
}

export const CHARS = ['a', 'b', 'c', 'd'];
