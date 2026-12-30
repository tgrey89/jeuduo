/* À l'arrêt : chaque joueur prend une attitude, la garde quelques secondes, puis en change en déplaçant un pied après l'autre. */
import { CORPS_ATTENTES } from '../reglages/corps.js';

const { ATTITUDES, ECART, TEMPS, PASSAGE, PIED } = CORPS_ATTENTES;
const CHAMPS = ['ecart', 'pas', 'plie', 'appui', 'libre', 'buste'];
const alea = (e) => (Math.random() * 2 - 1) * e;

/* attitude tirée au sort, avec un écart propre et, une fois sur deux, en miroir */
function tirer(veille, sauf) {
  const L = ATTITUDES.filter((a) => a !== sauf && (!veille || a.veille));
  const a = L[(Math.random() * L.length) | 0];
  const r = { type: a, cote: Math.random() < 0.5 ? 1 : -1 };
  for (const c of CHAMPS) r[c] = a[c] + alea(ECART[c]);
  r.bg = a.bg.map((v) => v + alea(ECART.bras));
  r.bd = a.bd.map((v) => v + alea(ECART.bras));
  if (r.cote < 0) {
    r.pas = -r.pas;
    r.appui = -r.appui;
    [r.bg, r.bd] = [r.bd, r.bg];
  }
  return r;
}

const mele = (a, b, k) => a + (b - a) * k;

export class Attente {
  constructor() {
    this.va = tirer(false, null);
    this.de = this.va;
    this.k = 1;
    this.t = Math.random() * TEMPS[1];
    this.pieds = [0, 0];
  }

  /* veille : 0 loin du ballon, 1 tout près ; arret : le joueur est immobile. Rend l'attitude du moment ;
     pieds : durée pendant laquelle chaque pied doit se lever, 0 sinon. */
  suit(veille, arret, dt) {
    this.pieds[0] = this.pieds[1] = 0;
    this.t -= dt * (veille > 0.5 && !this.va.type.veille ? 6 : 1);
    if (this.t <= 0 && this.k >= 1) {
      this.de = this.va;
      this.va = tirer(veille > 0.5, this.va.type);
      this.t = TEMPS[0] + Math.random() * (TEMPS[1] - TEMPS[0]);
      this.k = 0;
      this.fait = 0;
    }
    if (this.k < 1) {
      const k0 = this.k;
      this.k = Math.min(1, this.k + dt / PASSAGE);
      if (arret) {
        const premier = this.va.cote > 0 ? 0 : 1;
        if (k0 === 0) this.pieds[premier] = PIED;
        if (k0 < 0.5 && this.k >= 0.5) this.pieds[1 - premier] = PIED;
      }
    }
    const k = this.k * this.k * (3 - 2 * this.k);
    const r = (this.r = this.r || { bg: [0, 0, 0], bd: [0, 0, 0] });
    for (const c of CHAMPS) r[c] = mele(this.de[c], this.va[c], k);
    for (const b of ['bg', 'bd']) for (let i = 0; i < 3; i++) r[b][i] = mele(this.de[b][i], this.va[b][i], k);
    return r;
  }
}
