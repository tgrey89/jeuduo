/* À l'arrêt : chaque joueur prend une attitude, la garde quelques secondes, puis en change en déplaçant un pied après l'autre. */

/* ecart : jambes plus ou moins ouvertes (rad) ; pas : pied gauche devant, droit derrière (rad) ; plie : genoux (rad)
   appui : bassin porté sur la jambe gauche (m) ; libre : genou de l'autre jambe relâché (rad) ; buste : penché vers l'avant (rad)
   bg, bd : bras gauche et droit = [écarté, en avant, coude plié] ; veille : attitude possible quand le ballon est près */
const ATTITUDES = [
  {
    ecart: -0.07,
    pas: 0,
    plie: 0.02,
    appui: 0,
    libre: 0,
    buste: -0.02,
    bg: [0.18, -0.06, 0.3],
    bd: [0.2, -0.04, 0.36],
  },
  {
    ecart: -0.03,
    pas: 0.05,
    plie: 0.02,
    appui: 0.045,
    libre: 0.3,
    buste: -0.02,
    bg: [0.24, -0.12, 0.3],
    bd: [0.18, 0.04, 0.5],
  },
  {
    ecart: -0.05,
    pas: 0.2,
    plie: 0.08,
    appui: 0,
    libre: 0.05,
    buste: 0.05,
    bg: [0.24, -0.16, 0.62],
    bd: [0.24, 0.12, 0.85],
    veille: 1,
  },
  {
    ecart: 0.02,
    pas: 0.06,
    plie: 0.3,
    appui: 0,
    libre: 0,
    buste: 0.16,
    bg: [0.34, 0.1, 0.95],
    bd: [0.34, 0.14, 1.05],
    veille: 1,
  },
  {
    ecart: 0.04,
    pas: -0.04,
    plie: 0.06,
    appui: 0.02,
    libre: 0.06,
    buste: 0.02,
    bg: [0.36, -0.08, 0.42],
    bd: [0.34, -0.1, 0.5],
    veille: 1,
  },
  {
    ecart: -0.04,
    pas: 0.12,
    plie: 0.04,
    appui: 0.035,
    libre: 0.2,
    buste: 0,
    bg: [0.2, -0.02, 0.4],
    bd: [0.3, -0.18, 0.75],
  },
];
const CHAMPS = ['ecart', 'pas', 'plie', 'appui', 'libre', 'buste'];
const ECART = { ecart: 0.03, pas: 0.05, plie: 0.05, appui: 0.012, libre: 0.06, buste: 0.03, bras: 0.09 };
const TEMPS = [3.5, 9]; // s : durée d'une attitude
const PASSAGE = 0.55; // s : durée du changement
const PIED = 0.2; // s : pied levé pendant le changement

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
