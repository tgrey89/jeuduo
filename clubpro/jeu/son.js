/* Son : vrais enregistrements de tribunes, mélangés en direct. La rumeur suit le danger, les chants reviennent dans les temps calmes,
   chaque choc de ballon est placé dans l'espace et renvoyé par les tribunes. Entrées : son.play(nom), son.at(nom,x,z), son.update(). */
import { SON } from './reglages/son.js';
import { lireSuivi } from './chargement.js';

const { DEBUT_BOUCLE, CHANTS_CORNER, FONDU_CHANT, SEUIL_PLAFOND, PLAFOND, ENTREE_MAX, PLUIE } = SON;
const { CHOCS, DISTANCE, FUSION_S, GROUPES, FRAPPES, FRAPPE_SANS_GENRE, FORCE_FRAPPE } = SON;
export const { BOUCLE } = SON;
/* « but », « but1 », « but2 »... forment la famille « but » : on demande la famille, la variante est tirée au sort. */
const familles = {};
const derniere = {};

let ac = null,
  B = {},
  out = null,
  echo = null,
  amb = null,
  ten = null,
  chG = null,
  ready = false,
  chant = null,
  nextC = 9,
  style = { liste: [1, 2, 3, 4, 5, 6], pause: 1, vitesse: 1 }, // chants du stade
  last = -1,
  raw = null,
  clap = 0;
/* Pluie : sa boucle n'est lancée qu'au premier match pluvieux. */
let pluie = null;
let pleut = false;
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  rnd = (a, b) => a + Math.random() * (b - a);
/* Valeur entre les deux bornes d'arrivée, selon la place de x entre les deux bornes de départ. */
const entre = (x, [a, b], [de, vers]) => de + (vers - de) * cl((x - a) / (b - a), 0, 1);
/* Heure du dernier choc de chaque groupe. */
const dernierChoc = {};
/* Vrai si un choc du même groupe vient d'être joué : le second ne ferait que claquer par-dessus. */
function double(famille) {
  const groupe = GROUPES[famille];
  if (!ac || !groupe) return false;
  const t = ac.currentTime;
  const avant = dernierChoc[groupe];
  if (avant !== undefined && t - avant < FUSION_S) return true;
  dernierChoc[groupe] = t;
  return false;
}
function plafond() {
  const n = 6001;
  const courbe = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((2 * i) / (n - 1) - 1) * ENTREE_MAX;
    const a = Math.abs(x);
    const marge = PLAFOND - SEUIL_PLAFOND;
    courbe[i] = a < SEUIL_PLAFOND ? x : Math.sign(x) * (SEUIL_PLAFOND + marge * Math.tanh((a - SEUIL_PLAFOND) / marge));
  }
  const entree = ac.createGain();
  entree.gain.value = 1 / ENTREE_MAX;
  const forme = ac.createWaveShaper();
  forme.curve = courbe;
  entree.connect(forme);
  return [entree, forme];
}
export const son = {
  mute: false,
  log: null,
  get ok() {
    return ready;
  },
  preload() {
    raw =
      raw ||
      lireSuivi('donnees/sons.json')
        .then(async (j) => {
          const X = window.OfflineAudioContext || window.webkitOfflineAudioContext,
            o = new X(1, 32000, 32000);
          for (const [k, v] of Object.entries(j)) {
            const s = atob(v),
              y = new Uint8Array(s.length);
            for (let i = 0; i < s.length; i++) y[i] = s.charCodeAt(i);
            B[k] = await new Promise((a, b) => {
              const p = o.decodeAudioData(y.buffer, a, b);
              if (p && p.catch) p.catch(b);
            });
            await new Promise((r) => setTimeout(r, 8));
          }
          for (const k of Object.keys(B)) (familles[k.replace(/\d$/, '')] ||= []).push(k);
          return true;
        })
        .catch((e) => {
          console.warn('son', e && e.message);
          return null;
        });
    return raw;
  },
  start() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
    } catch (e) {
      return;
    }
    if (out) return;
    const cp = ac.createDynamicsCompressor();
    cp.threshold.value = -14;
    cp.ratio.value = 3.5;
    cp.attack.value = 0.006;
    cp.release.value = 0.22;
    out = ac.createGain();
    out.gain.value = 1.15;
    out.connect(cp);
    const [entree, sortie] = plafond();
    cp.connect(entree);
    sortie.connect(ac.destination);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2300;
    echo = ac.createGain();
    echo.gain.value = 0.5;
    const mg = ac.createChannelMerger(2);
    echo.connect(lp);
    for (const [t, g, c] of [
      [0.071, 0.5, 0],
      [0.104, 0.44, 1],
      [0.163, 0.34, 1],
      [0.219, 0.27, 0],
    ]) {
      const d = ac.createDelay(0.4),
        q = ac.createGain();
      d.delayTime.value = t;
      q.gain.value = g;
      lp.connect(d);
      d.connect(q);
      q.connect(mg, 0, c);
      const f = ac.createGain();
      f.gain.value = 0.3;
      d.connect(f);
      f.connect(d);
    }
    mg.connect(out);
    this.preload();
    raw
      .then((ok) => {
        if (!ok) return;
        amb = this.loop('amb');
        ten = this.loop('tension');
        chG = ac.createGain();
        chG.gain.value = 0.8;
        chG.connect(out);
        ready = true;
      })
      .catch((e) => console.warn('son', e.message));
  },
  veille(v) {
    if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {});
  },
  get ctx() {
    return ac;
  },
  get bus() {
    return out;
  },
  loop(k) {
    const s = ac.createBufferSource(),
      g = ac.createGain(),
      f = ac.createBiquadFilter();
    s.buffer = B[k];
    s.loop = true;
    s.loopStart = DEBUT_BOUCLE;
    s.loopEnd = DEBUT_BOUCLE + BOUCLE[k];
    f.type = 'lowpass';
    f.frequency.value = 6000;
    g.gain.value = 0;
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(0, DEBUT_BOUCLE + rnd(0, BOUCLE[k]));
    return { g: g.gain, f: f.frequency };
  },
  /* Variante d'une famille, jamais deux fois de suite la même ; un nom exact hors famille reste tel quel. */
  variante(k) {
    const f = familles[k];
    if (!f) return k;
    const libres = f.length > 1 ? f.filter((n) => n !== derniere[k]) : f;
    return (derniere[k] = libres[(Math.random() * libres.length) | 0]);
  },
  play(nom, o = {}) {
    if (this.log) this.log.push([nom, o.v ?? 1]);
    if (!ready || this.mute) return null;
    const k = this.variante(nom);
    if (!B[k]) return null;
    const s = ac.createBufferSource(),
      g = ac.createGain(),
      t = ac.currentTime + (o.d || 0);
    s.buffer = B[k];
    s.playbackRate.value = o.r || 1;
    g.gain.setValueAtTime(o.v ?? 1, t);
    let n = s;
    if (o.lp) {
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      n.connect(f);
      n = f;
    }
    n.connect(g);
    let e = g;
    if (o.pan != null && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = cl(o.pan, -1, 1);
      g.connect(p);
      e = p;
    }
    e.connect(o.to || out);
    if (o.e) {
      const q = ac.createGain();
      q.gain.value = o.e;
      e.connect(q);
      q.connect(echo);
    }
    s.start(t);
    if (o.stop) s.stop(t + o.stop);
    return { s, g };
  },
  /* Son du terrain : plus loin, donc plus faible et plus sourd. Volume, aigus et écho de chaque famille : SON.CHOCS. */
  cam: null,
  at(k, x, z, force = 1, r = 1) {
    if (double(k)) return null;
    const { volume, coupure, echo: renvoi } = CHOCS[k];
    const v = force * volume;
    let pan = 0,
      d = 14;
    const c = this.cam;
    if (c) {
      const e = c.matrixWorld.elements,
        dx = x - e[12],
        dy = 0.3 - e[13],
        dz = z - e[14];
      d = Math.hypot(dx, dy, dz) || 1;
      pan = ((dx * e[0] + dz * e[2]) / d) * 1.1;
    }
    const a = cl(11 / (d + 3), 0.16, 1.15);
    return this.play(k, {
      v: v * a,
      r: r * rnd(0.965, 1.035),
      pan,
      lp: coupure * entre(d, [DISTANCE.PRES, DISTANCE.LOIN], [1, DISTANCE.PART_LOIN]),
      e: renvoi,
    });
  },
  /* vitesse du ballon en m/s ; genre : 'shot', 'pass', 'throw'... (jeu/match), 'tete' ou 'geste'. */
  frappe(vitesse, x, z, genre) {
    const famille = FRAPPES[genre] || FRAPPE_SANS_GENRE;
    const { vitesses, volumes, hauteurs } = FORCE_FRAPPE[famille];
    this.at(famille, x, z, entre(vitesse, vitesses, volumes), entre(vitesse, vitesses, hauteurs));
  },
  sifflet(n) {
    this.play(['sifc', 'sifc', 'sif2', 'siff'][n] || 'sifl', { v: 0.42, e: 0.35, r: rnd(0.985, 1.015) });
  },
  foule(k, v = 1, o = {}) {
    this.play(k, { v, ...o });
    if (ready && chant && /but|ooh|boo/.test(k) && v > 0.5) {
      this.taireChant(0.25);
      nextC = rnd(9, 16);
    }
  },
  /* Tir manqué : plus il passe près du but (écart en mètres), plus le public réagit. */
  manque(ecart, part = 1) {
    if (ecart > 8) return;
    const v = part * cl(1.1 - ecart * 0.12, 0.2, 1.1);
    this.foule('ooh', v, { d: 0.05 + ecart * 0.03, lp: ecart > 3 ? 3500 : undefined });
    if (ecart < 1 && part === 1) this.foule('appl', 0.35, { d: 1.8 });
  },
  /* Chants du club qui reçoit : { liste, pause, vitesse }, voir stades.js. */
  ambiance(s) {
    style = s;
    last = -1;
  },
  /* Temps du match : 'sec', 'mouille' ou 'pluie' ; seule la pluie fait du bruit. */
  meteo(nom) {
    pleut = nom === 'pluie';
  },
  reglerPluie(scene) {
    if (pleut && !pluie) pluie = this.loop('pluie');
    if (!pluie) return;
    const { volume, coupure } = PLUIE[scene];
    const t = ac.currentTime;
    pluie.g.setTargetAtTime(pleut && !this.mute ? volume : 0, t, PLUIE.FONDU_S);
    pluie.f.setTargetAtTime(coupure, t, PLUIE.FONDU_S);
  },
  corner() {
    if (!ready || this.mute) return;
    this.taireChant(0.4);
    this.lancerChant(CHANTS_CORNER[(Math.random() * CHANTS_CORNER.length) | 0]);
  },
  taireChant(duree) {
    if (chant) chant.gain.setTargetAtTime(0, ac.currentTime, duree);
    chant = null;
  },
  lancerChant(i) {
    last = i;
    const t = ac.currentTime,
      k = 'chant' + i,
      L = B[k].duration / style.vitesse - FONDU_CHANT,
      n = CHANTS_CORNER.includes(i) ? 1 : 2,
      pan = rnd(-0.45, 0.45),
      v = rnd(0.42, 0.72);
    chant = ac.createGain();
    chant.connect(chG);
    for (let j = 0; j < n; j++) {
      const c = this.play(k, { v: 0.001, d: j * L, pan, to: chant, r: style.vitesse });
      if (!c) break;
      const a = t + j * L;
      c.g.gain.setValueAtTime(j ? v : 0.001, a);
      if (!j) c.g.gain.linearRampToValueAtTime(v, a + 1.6);
    }
    nextC = L * n + rnd(6, 17) * style.pause;
  },
  /* danger 0-1, fièvre 0-1 ; menu : rumeur lointaine */
  update(dt, s) {
    if (!ready) return;
    const t = ac.currentTime,
      m = this.mute ? 0 : 1,
      q = s.menu ? 0.22 : s.pause ? 0.3 : 1;
    amb.g.setTargetAtTime(m * q * (1.05 + 0.3 * s.ex), t, 0.5);
    amb.f.setTargetAtTime(s.menu ? 1500 : 3200 + 4500 * s.ex, t, 0.5);
    ten.g.setTargetAtTime(m * q * cl(s.danger * 1.1 + s.ex * 0.4 - 0.12, 0, 1.25), t, s.danger > 0.5 ? 0.35 : 0.9);
    ten.f.setTargetAtTime(1800 + 5500 * s.danger, t, 0.4);
    this.reglerPluie(s.menu ? 'menu' : s.pause ? 'pause' : 'match');
    if (s.menu || s.pause) {
      this.taireChant(0.4);
      return;
    }
    nextC -= dt * (s.danger > 0.6 ? 0.25 : 1);
    if (nextC <= 0) {
      const libres = style.liste.filter((i) => i !== last);
      this.lancerChant(libres[(Math.random() * libres.length) | 0]);
    }
  },
};
