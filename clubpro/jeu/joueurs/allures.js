/* Façon de courir : une par profil, puis une variation propre à chaque joueur, pour qu'aucun ne coure comme un autre. */
import { CORPS_ALLURES } from '../reglages/corps.js';
import * as THREE from 'three';

const { PROFILS, NEUTRE, RELIEF, ECART, AMPLES, MOYENNE, TORSION, REDRESSE } = CORPS_ALLURES;
const { LONGUEURS, LONGUEUR_MS, LONGUEUR_SOUPLESSE, CHOIX } = CORPS_ALLURES;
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

/* valeur d'une courbe de réglage [[m/s, valeur], ...] à la vitesse v */
function lue(courbe, v) {
  const i = courbe.findIndex(([vitesse]) => v < vitesse);
  if (i < 0) return courbe[courbe.length - 1][1];
  if (!i) return courbe[0][1];
  const [[va, a], [vb, b]] = [courbe[i - 1], courbe[i]];
  return a + ((b - a) * (v - va)) / (vb - va);
}

export class Allure {
  constructor(profil) {
    const base = PROFILS[profil] || NEUTRE;
    for (const n in NEUTRE) this[n] = NEUTRE[n] + (base[n] - NEUTRE[n]) * RELIEF + (Math.random() * 2 - 1) * ECART[n];
    this.asym = (Math.random() * 2 - 1) * 0.12; // un bras balance un peu plus que l'autre
    this.moy = {};
    this.haut = null;
  }

  /* pas plus courts et plus fréquents au-dessus de 1 ; v : vitesse (m/s) */
  rythme(v) {
    return 1 + (this.cadence - 1) * Math.min(1, Math.max(0, (v - 2.5) / 2));
  }

  /* prise : nom de la capture jouée, « dossier/trot*1.0 » par exemple */
  longueur(v, prise, dt) {
    const [debut, fin] = LONGUEUR_MS;
    const part = Math.min(1, Math.max(0, (v - debut) / (fin - debut)));
    const visee = 1 + ((LONGUEURS[prise.split('/').pop().split('*')[0]] || 1) - 1) * part;
    this.long = visee + ((this.long || visee) - visee) * Math.exp(-LONGUEUR_SOUPLESSE * dt);
    return this.long;
  }

  choix(v) {
    return lue(CHOIX, v);
  }

  /* os : squelette par nom ; v : vitesse (m/s) ; poids : part de la course dans la pose affichée. Rend la correction de hauteur du bassin. */
  applique(os, hanche, v, poids, dt) {
    const e = poids * Math.min(1, v / 3.5);
    const suit = 1 - Math.exp(-dt / MOYENNE);
    for (const [nom, champ, cote] of AMPLES) {
      const q = os[nom].quaternion;
      const m = this.moy[nom] || (this.moy[nom] = q.clone());
      m.slerp(q, suit);
      const part = cote ? 1 : TORSION;
      const k = 1 + (this[champ] * part * (1 + cote * this.asym) - 1) * e;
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
    const penche = this.penche * e - lue(REDRESSE, v) * poids;
    os.Spine.quaternion.premultiply(_r.setFromAxisAngle(X, penche));
    os.Neck.quaternion.premultiply(_r.setFromAxisAngle(X, -penche * 0.6 - this.tete * e));
    if (this.haut === null) this.haut = hanche;
    this.haut += (hanche - this.haut) * suit;
    return ((hanche - this.haut) * (this.rebond - 1) - this.bas) * e;
  }
}
