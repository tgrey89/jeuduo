/* ============================================================
   CARRIÈRE — profils, progression, équilibre. Aucune dépendance au rendu, au DOM ni au moteur.
   Entrées : CAREER.fresh(profil) ; CAREER.apply(etat, profil, statsDuMatch, note)
   Sorties : { gains:{attribut:points}, xp, exploits } ; CAREER.simAttr(profil, etat) pour le moteur (échelle 1 à 10, volontairement resserrée)
   Règle d'équité : tous les profils partent du même total et plafonnent au même total.
   ============================================================ */
(function (root) {
  'use strict';
  const FIELD = ['speed', 'pass', 'shot', 'drib', 'def', 'stam'],
    GK = ['ref', 'dive', 'hand', 'pass', 'speed', 'stam'];
  const LABEL = {
    speed: 'Vitesse',
    pass: 'Passe',
    shot: 'Tir',
    drib: 'Contrôle',
    def: 'Défense',
    stam: 'Endurance',
    ref: 'Réflexes',
    dive: 'Plongeon',
    hand: 'Prise de balle',
  };
  const START = 20; // écart entre départ et plafond, identique partout
  const PROFILES = {
    finisseur: {
      name: 'Finisseur',
      slots: [7, 6],
      cap: { speed: 84, pass: 72, shot: 92, drib: 84, def: 60, stam: 88 },
    },
    ailier: { name: 'Ailier', slots: [5, 3], cap: { speed: 92, pass: 80, shot: 78, drib: 90, def: 60, stam: 80 } },
    meneur: { name: 'Meneur', slots: [4, 3, 5], cap: { speed: 76, pass: 92, shot: 80, drib: 88, def: 66, stam: 78 } },
    recuperateur: {
      name: 'Récupérateur',
      slots: [4],
      cap: { speed: 78, pass: 84, shot: 66, drib: 74, def: 90, stam: 88 },
    },
    central: {
      name: 'Défenseur central',
      slots: [1, 2],
      cap: { speed: 80, pass: 78, shot: 66, drib: 72, def: 94, stam: 90 },
    },
    lateral: {
      name: 'Latéral',
      slots: [2, 1, 5, 3],
      cap: { speed: 90, pass: 80, shot: 66, drib: 78, def: 84, stam: 82 },
    },
    gardien: { name: 'Gardien', slots: [0], cap: { ref: 92, dive: 90, hand: 88, pass: 78, speed: 72, stam: 60 } },
  };
  const keys = (p) => (p === 'gardien' ? GK : FIELD);
  const fresh = (p) => {
    const r = {},
      x = {};
    for (const k of keys(p)) {
      r[k] = PROFILES[p].cap[k] - START;
      x[k] = 0;
    }
    return { r, x, m: 0, g: 0, a: 0, s: 0, sum: 0, notes: [] };
  };
  /* Coût du prochain point : bas au début, puis de plus en plus haut. */
  const cost = (gained) => 4.2 * (1 + 0.034 * gained * gained);
  /* Exploits du match : une expérience en plus dans la qualité concernée, au-delà du plafond par match. */
  const EXPLOITS = [
    { id: 'double', t: 'Doublé', k: 'shot', xp: 8, f: (s) => s.goals === 2 },
    { id: 'triple', t: 'Coup du chapeau', k: 'shot', xp: 16, f: (s) => s.goals >= 3 },
    { id: 'passeur', t: 'Deux passes décisives', k: 'pass', xp: 10, f: (s) => s.assists >= 2 },
    { id: 'dribbleur', t: 'Trois défenseurs éliminés', k: 'drib', xp: 8, f: (s) => (s.beat || 0) >= 3 },
    {
      id: 'mur',
      t: 'Six ballons récupérés',
      k: 'def',
      xp: 8,
      f: (s) => s.tackles + s.inter + (s.duels || 0) >= 6,
    },
    { id: 'arrets', t: 'Quatre arrêts', k: 'ref', xp: 10, f: (s) => (s.saves || 0) >= 4 },
    { id: 'zero', t: 'Cage inviolée', k: 'hand', xp: 8, f: (s) => (s.saves || 0) >= 1 && !s.conceded },
    { id: 'grand', t: 'Grand match', k: 'stam', xp: 6, f: (s, note) => note >= 8.5 },
  ];
  const exploitsDe = (p, s, note) => EXPLOITS.filter((x) => keys(p).includes(x.k) && x.f(s, note));
  const CAPXP = 26; // plafond d'expérience par qualité et par match
  function xpOf(p, s, note) {
    const bonus = Math.max(0, note - 5) * 1.1,
      q = {
        speed: (s.sprintM || 0) / 30,
        pass: s.passOk * 1.0 + s.assists * 4,
        shot: s.goals * 5 + s.onTarget * 2 + s.shots * 0.6,
        drib: (s.ballM || 0) / 18 + (s.beat || 0) * 1.6,
        def: (s.tackles + (s.duels || 0)) * 2.2 + s.inter * 1.8,
        stam: (s.distM || 0) / 110,
        ref: (s.saves || 0) * 3,
        dive: (s.dives || 0) * 2.4,
        hand: (s.catches || 0) * 2.4,
      },
      o = {};
    for (const k of keys(p)) o[k] = Math.min(CAPXP, q[k] + bonus);
    return o;
  }
  function apply(st, p, s, note) {
    const xp = xpOf(p, s, note),
      exploits = exploitsDe(p, s, note),
      gains = {},
      cap = PROFILES[p].cap;
    st.ex = st.ex || {};
    for (const x of exploits) {
      st.ex[x.id] = (st.ex[x.id] || 0) + 1;
      xp[x.k] += x.xp;
    }
    for (const k of keys(p)) {
      st.x[k] += xp[k];
      gains[k] = 0;
      while (st.r[k] < cap[k]) {
        const c = cost(st.r[k] - (cap[k] - START));
        if (st.x[k] < c) break;
        st.x[k] -= c;
        st.r[k]++;
        gains[k]++;
      }
      if (st.r[k] >= cap[k]) st.x[k] = 0;
    }
    st.m++;
    st.g += s.goals;
    st.a += s.assists;
    st.s += s.saves || 0;
    st.sum += note;
    st.notes.push(Math.round(note * 10) / 10);
    if (st.notes.length > 10) st.notes.shift();
    return { gains, xp, exploits };
  }
  const overall = (st) => {
    const v = Object.values(st.r);
    return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
  };
  const next = (st, p, k) => {
    const g = st.r[k] - (PROFILES[p].cap[k] - START);
    return g >= START ? 1 : Math.min(1, st.x[k] / cost(g));
  };
  const simAttr = (p, st) => {
    const o = {};
    for (const k of keys(p)) o[k] = 3 + (st.r[k] - 60) * 0.09;
    return o;
  };
  /* ----- Clubs fictifs et coupe à élimination directe (8 clubs) -----
   Entrées : CUP.fresh(rnd) ; CUP.play(coupe, gagne, 'score', rnd). Sortie : 'suite', 'perdu' ou 'champion'. Le club du joueur est 'moi'. */
  const CLUBS = root.CLUBS; // jeu/clubs.js, chargé avant
  const ROUND = ['Quart de finale', 'Demi-finale', 'Finale'];
  const mix = (a, r) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  /* ----- Défi du match : un objectif personnel, tiré selon le profil. f(stats, match) rend l'avancement ; n le but. ----- */
  const DEFIS = [
    {
      id: 'passes',
      t: 'Réussir 6 passes',
      n: 6,
      f: (s) => s.passOk,
      p: 'meneur recuperateur central lateral ailier finisseur',
    },
    { id: 'but', t: 'Marquer un but', n: 1, f: (s) => s.goals, p: 'finisseur ailier meneur' },
    { id: 'cadres', t: 'Cadrer 3 tirs', n: 3, f: (s) => s.onTarget, p: 'finisseur ailier meneur' },
    { id: 'decisive', t: 'Faire une passe décisive', n: 1, f: (s) => s.assists, p: 'meneur ailier lateral' },
    {
      id: 'recup',
      t: 'Récupérer 4 ballons',
      n: 4,
      f: (s) => s.tackles + s.inter + (s.duels || 0),
      p: 'recuperateur central lateral',
    },
    { id: 'dribble', t: 'Éliminer 2 défenseurs', n: 2, f: (s) => s.beat, p: 'ailier finisseur meneur lateral' },
    {
      id: 'feu',
      t: "Mettre l'équipe en feu",
      n: 1,
      f: (s, w) => w.feux || 0,
      p: 'finisseur ailier meneur recuperateur central lateral',
    },
    {
      id: 'chaine',
      t: 'Une série de 6 passes en équipe',
      n: 6,
      f: (s, w) => w.serie || 0,
      p: 'meneur recuperateur central lateral',
    },
    { id: 'arrets', t: 'Faire 2 arrêts', n: 2, f: (s) => s.saves, p: 'gardien' },
    { id: 'zero', t: 'Capter un ballon', n: 1, f: (s) => s.catches, p: 'gardien' },
  ];
  /* court : match de 90 secondes, le gardien n'y voit qu'un tir cadré en moyenne */
  const defi = (p, r, av, court) => {
    const l = DEFIS.filter((d) => d.p.split(' ').includes(p) && d.id !== av);
    const d = l[Math.floor(r() * l.length)];
    return court && d.id === 'arrets' ? { ...d, t: 'Faire un arrêt', n: 1 } : d;
  };
  /* ----- Championnat : cinq divisions, des saisons de six matchs. 11 points : montée ; 4 ou moins : descente. ----- */
  const LIGUE = {
    N: 6,
    UP: 11,
    DOWN: 4,
    NOM: ['', 'Division 1', 'Division 2', 'Division 3', 'Division 4', 'Division 5'],
    LV: [0, 2, 2, 1, 1, 0],
    AJ: [0, 7, 1, 3, -3, 0],
    fresh: () => ({ d: 5, j: 0, pts: 0, r: [], best: 5, titres: 0 }),
    play(c, res, score, club) {
      const g = res > 0 ? 3 : res === 0 ? 1 : 0;
      c.pts += g;
      c.j++;
      c.r.push([club, score, res]);
      if (c.j < LIGUE.N) return '';
      const o =
        c.pts >= LIGUE.UP ? (c.d === 1 ? 'titre' : 'montee') : c.pts <= LIGUE.DOWN && c.d < 5 ? 'descente' : 'maintien';
      if (o === 'montee') c.d--;
      if (o === 'descente') c.d++;
      if (o === 'titre') c.titres++;
      c.best = Math.min(c.best, c.d);
      c.av = { pts: c.pts, o };
      c.j = 0;
      c.pts = 0;
      c.r = [];
      return o;
    },
  };
  const STY = {
    possession: 'Garde le ballon, passes courtes',
    pressing: 'Presse haut, très agressif',
    bloc: 'Défend bas, difficile à percer',
    direct: 'Joue long, tire tôt',
    contre: 'Attend, puis contre très vite',
    ailes: 'Passe par les côtés, provoque et centre',
    physique: 'Joue dur, gagne les duels, ballons hauts',
  };
  const CUP = {
    CLUBS,
    ROUND,
    STY,
    fresh(r) {
      const t = mix(Object.keys(CLUBS), r);
      t.splice(Math.floor(r() * 8), 0, 'moi');
      return { n: 0, t: [t], res: [[]], out: '' };
    },
    foe(c) {
      const t = c.t[c.n],
        i = t.indexOf('moi');
      return t[i ^ 1];
    },
    play(c, won, score, r) {
      const t = c.t[c.n],
        nx = [],
        res = [];
      for (let i = 0; i < t.length; i += 2) {
        if (t[i] === 'moi' || t[i + 1] === 'moi') {
          const me = t[i] === 'moi' ? 0 : 1;
          nx.push(won ? 'moi' : t[i + (1 - me)]);
          res.push(me ? score.split('-').reverse().join('-') : score);
          continue;
        }
        const a = CLUBS[t[i]].r,
          b = CLUBS[t[i + 1]].r,
          w = r() < 1 / (1 + Math.pow(10, (b - a) / 14)),
          l = Math.floor(r() * 2.4),
          h = l + 1 + Math.floor(r() * r() * 3);
        nx.push(w ? t[i] : t[i + 1]);
        res.push(w ? h + '-' + l : l + '-' + h);
      }
      c.res[c.n] = res;
      c.t[c.n + 1] = nx;
      if (!won) {
        c.out = 'perdu';
        while (nx.length && c.t[c.t.length - 1].length > 1) {
          c.n++;
          CUP.rest(c, r);
        }
        return c.out;
      }
      c.n++;
      if (nx.length === 1) c.out = 'champion';
      return c.out || 'suite';
    },
    rest(c, r) {
      const t = c.t[c.n],
        nx = [],
        res = [];
      for (let i = 0; i < t.length; i += 2) {
        const w = r() < 1 / (1 + Math.pow(10, (CLUBS[t[i + 1]].r - CLUBS[t[i]].r) / 14)),
          l = Math.floor(r() * 2);
        nx.push(w ? t[i] : t[i + 1]);
        res.push(w ? l + 1 + '-' + l : l + '-' + (l + 1));
      }
      c.res[c.n] = res;
      c.t[c.n + 1] = nx;
    },
  };
  root.CAREER = {
    DEFIS,
    EXPLOITS,
    defi,
    LIGUE,
    CUP,
    PROFILES,
    LABEL,
    START,
    keys,
    fresh,
    apply,
    overall,
    next,
    simAttr,
    cost,
  };
})(typeof window !== 'undefined' ? window : globalThis);
