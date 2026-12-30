/* Façon de courir : une par profil, puis une variation propre à chaque joueur, pour qu'aucun ne coure comme un autre. */
import { CORPS_ALLURES } from '../reglages/corps.js';
import * as THREE from 'three';

const { PROFILS, NEUTRE, RELIEF, ECART, AMPLES, MOYENNE } = CORPS_ALLURES;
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
