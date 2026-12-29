/* Façon de courir : une par profil, puis une variation propre à chaque joueur, pour qu'aucun ne coure comme un autre. */
import * as THREE from 'three';

/* bras, buste, rebond : amplitude du mouvement (1 = celle de la capture)
   coude : bras plus ou moins pliés ; ouvert : coudes écartés du corps (rad)
   penche : buste vers l'avant (rad) ; tete : regard levé (rad)
   cadence : pas plus courts et plus rapides au-dessus de 1 ; bas : bassin abaissé (m) */
const PROFILS = {
  finisseur: {
    bras: 1.12,
    buste: 1.1,
    rebond: 1.0,
    coude: 0.08,
    ouvert: 0.02,
    penche: 0.05,
    tete: 0,
    cadence: 1.02,
    bas: 0,
  },
  ailier: {
    bras: 1.32,
    buste: 1.25,
    rebond: 0.85,
    coude: 0.2,
    ouvert: -0.04,
    penche: 0.08,
    tete: 0.03,
    cadence: 1.08,
    bas: 0.005,
  },
  meneur: {
    bras: 0.68,
    buste: 0.8,
    rebond: 1.15,
    coude: -0.18,
    ouvert: 0.08,
    penche: -0.06,
    tete: 0.1,
    cadence: 0.96,
    bas: 0,
  },
  recuperateur: {
    bras: 1.0,
    buste: 0.9,
    rebond: 0.75,
    coude: 0.05,
    ouvert: 0.14,
    penche: 0.11,
    tete: 0.06,
    cadence: 1.04,
    bas: 0.02,
  },
  central: {
    bras: 0.8,
    buste: 0.7,
    rebond: 1.25,
    coude: -0.1,
    ouvert: 0.18,
    penche: -0.04,
    tete: 0.04,
    cadence: 0.93,
    bas: 0,
  },
  lateral: {
    bras: 1.2,
    buste: 1.05,
    rebond: 0.95,
    coude: 0.14,
    ouvert: 0.0,
    penche: 0.03,
    tete: 0.02,
    cadence: 1.05,
    bas: 0,
  },
  gardien: {
    bras: 0.78,
    buste: 0.8,
    rebond: 1.1,
    coude: -0.05,
    ouvert: 0.2,
    penche: 0.0,
    tete: 0.02,
    cadence: 0.96,
    bas: 0,
  },
};
const NEUTRE = { bras: 1, buste: 1, rebond: 1, coude: 0, ouvert: 0, penche: 0, tete: 0, cadence: 1, bas: 0 };
/* les profils doivent se reconnaître de loin, à la caméra du match */
const RELIEF = 1.6;
/* écart maximal d'un joueur à son profil */
const ECART = {
  bras: 0.16,
  buste: 0.15,
  rebond: 0.15,
  coude: 0.12,
  ouvert: 0.06,
  penche: 0.035,
  tete: 0.03,
  cadence: 0.025,
  bas: 0.006,
};
const AMPLES = [
  ['LeftArm', 'bras', 1],
  ['RightArm', 'bras', -1],
  ['Spine1', 'buste', 0],
  ['Spine2', 'buste', 0],
];
const MOYENNE = 0.5; // s : durée sur laquelle on retient la position moyenne d'un membre
const Z = new THREE.Vector3(0, 0, 1);
const X = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();

/* rotation q parcourue k fois (k peut dépasser 1) */
function puissance(q, k) {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const a = Math.acos(Math.min(1, q.w));
  if (a < 1e-4) return q;
  const s = Math.sin(a * k) / Math.sin(a);
  return q.set(q.x * s, q.y * s, q.z * s, Math.cos(a * k));
}

export class Allure {
  constructor(profil) {
    const base = PROFILS[profil] || NEUTRE;
    for (const n in NEUTRE) this[n] = NEUTRE[n] + (base[n] - NEUTRE[n]) * RELIEF + (Math.random() * 2 - 1) * ECART[n];
    this.asym = (Math.random() * 2 - 1) * 0.12; // un bras balance un peu plus que l'autre
    this.moy = {};
    this.haut = null;
  }

  /* os : squelette par nom ; v : vitesse (m/s) ; poids : part de la course dans la pose affichée. Rend la correction de hauteur du bassin. */
  applique(os, hanche, v, poids, dt) {
    const e = poids * Math.min(1, v / 3.5);
    const suit = 1 - Math.exp(-dt / MOYENNE);
    for (const [nom, champ, cote] of AMPLES) {
      const q = os[nom].quaternion;
      const m = this.moy[nom] || (this.moy[nom] = q.clone());
      m.slerp(q, suit);
      const k = 1 + (this[champ] * (1 + cote * this.asym) - 1) * e;
      _q.copy(m).invert().multiply(q);
      q.copy(m).multiply(puissance(_q, k));
    }
    for (const [cote, m] of [
      ['Left', 1],
      ['Right', -1],
    ]) {
      puissance(os[cote + 'ForeArm'].quaternion, 1 + this.coude * e);
      os[cote + 'Arm'].quaternion.premultiply(_r.setFromAxisAngle(Z, m * this.ouvert * e));
    }
    os.Spine.quaternion.premultiply(_r.setFromAxisAngle(X, this.penche * e));
    os.Neck.quaternion.premultiply(_r.setFromAxisAngle(X, -(this.penche * 0.6 + this.tete) * e));
    if (this.haut === null) this.haut = hanche;
    this.haut += (hanche - this.haut) * suit;
    return ((hanche - this.haut) * (this.rebond - 1) - this.bas) * e;
  }
}
