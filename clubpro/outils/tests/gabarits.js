/* Taille et poids. 1 : au gabarit habituel, rien ne change. 2 : aucun réglage ne domine. 3 : matchs, une équipe d'un gabarit contre une équipe habituelle.
   node gabarits.js <sim.js> [de] [à] [cas, par défaut tous] */
const path = require('node:path');

const [fichier, de = '0', a = '10', seul = ''] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const G = S.gabarit;
const DT = 1 / 120;
const PROFILS = S.BOTMV;

let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, detail);
};
for (const profil of new Set(PROFILS))
  for (const femme of [false, true]) {
    const e = G.effets(profil, femme, G.habituel(profil, femme));
    if (Object.values(e).some((x) => Math.abs(x) > 1e-9)) controle('neutre ' + profil, false, JSON.stringify(e));
  }
for (const [nom, dcm, part] of [
  ['grand', 20, 0],
  ['petit', -16, 0],
  ['lourd', 0, 1],
  ['léger', 0, -1],
]) {
  const h = G.habituel('finisseur', false);
  const cm = h.cm + dcm;
  const e = G.effets('finisseur', false, { cm, kg: G.poidsPour('finisseur', false, cm, part) });
  e.usure *= -1;
  const sens = Object.values(e).map((x) => Math.sign(Math.round(x * 1000)));
  controle(nom + ' : des plus et des moins', sens.includes(1) && sens.includes(-1), JSON.stringify(e));
}

const uni = (dcm, part) => () =>
  PROFILS.map((p) => {
    const cm = G.habituel(p, false).cm + dcm;
    return { cm, kg: G.poidsPour(p, false, cm, part), femme: false };
  });
const suite = (graine) => () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const habituels = uni(0, 0);
const CAS = {
  temoin: habituels,
  hasard: (s) => PROFILS.map((p, i) => G.tireGabarit(p, false, suite(s * 7919 + i * 104729 + 1))),
  grands: uni(10, 0),
  petits: uni(-10, 0),
  lourds: uni(0, 0.55),
  legers: uni(0, -0.8),
};
for (const [nom, equipe] of Object.entries(CAS)) {
  if (seul && !seul.split(',').includes(nom)) continue;
  const r = { points: 0, pour: 0, contre: 0, tete: 0, faute: 0, tirs: 0, chocs: 0 };
  for (let s = +de; s < +a; s++) {
    const cote = s % 2;
    const autres = nom === 'hasard' ? equipe(s + 5000) : habituels(s);
    const gab = cote ? [autres, equipe(s)] : [equipe(s), autres];
    const w = S.create(s * 17, { humanSlot: -1, half: 120, level: 1, gab });
    for (let i = 0; i < 500 * 120 && w.mode !== 'end'; i++) {
      S.step(w, { mx: 0, mz: 0 }, DT);
      for (const e of w.events) if (e.type in r) r[e.type]++;
      w.events.length = 0;
    }
    const [moi, eux] = [w.score[cote], w.score[1 - cote]];
    r.pour += moi;
    r.contre += eux;
    r.points += moi > eux ? 3 : moi === eux ? 1 : 0;
    r.tirs += w.shots[0] + w.shots[1];
  }
  const n = a - de;
  console.log(
    nom.padEnd(8),
    n,
    'matchs',
    Object.entries(r)
      .map(([k, v]) => `${k} ${(v / n).toFixed(2)}`)
      .join('  '),
  );
}
console.log(rates ? rates + ' RATÉS' : 'GABARITS OK');
process.exitCode = rates ? 1 : 0;
