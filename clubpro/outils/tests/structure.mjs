/* Règles de structure du projet (CLAUDE.md) : syntaxe, imports qui existent, dépendances permises, réglages sans calcul.
   node structure.mjs */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const lire = (f) => fs.readFileSync(path.join(RACINE, f), 'utf8');
const sansCommentaire = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
let rates = 0;
const rate = (...m) => {
  rates++;
  console.log('RATÉ ', ...m);
};

function fichiers(dossier) {
  return fs.readdirSync(path.join(RACINE, dossier), { withFileTypes: true }).flatMap((e) => {
    const f = dossier + '/' + e.name;
    return e.isDirectory() ? fichiers(f) : f.endsWith('.js') ? [f] : [];
  });
}

const CLASSIQUES = ['jeu/clubs.js', 'jeu/career.js', 'jeu/garde.js'];
const FOURNIS = ['scan/vision.js', 'jeu/tiers/three.module.min.js'];
const INTERDIT_AUX_REGLES =
  /\b(document|window|localStorage|performance|requestAnimationFrame|setTimeout|navigator)\b|Math\.random|Date\.now|from 'three'/;
const tous = [...fichiers('jeu'), ...fichiers('scan')].filter((f) => !FOURNIS.includes(f));

const liens = {};
for (const f of tous) {
  liens[f] = [];
  const code = lire(f);
  const nu = sansCommentaire(code);
  const type = CLASSIQUES.includes(f) ? 'commonjs' : 'module';
  const r = spawnSync(process.execPath, ['--input-type=' + type, '--check', '-'], { input: code, encoding: 'utf8' });
  if (r.status) rate('syntaxe', f, r.stderr.split('\n').slice(0, 5).join(' '));
  for (const [, lien] of nu.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)) {
    const cible = path.join(path.dirname(f), lien).replaceAll('\\', '/');
    if (!fs.existsSync(path.join(RACINE, cible))) rate(f, 'importe un fichier absent :', lien);
    liens[f].push(cible);
    if (cible === 'jeu/game.js') rate(f, 'importe game.js');
    if (f.startsWith('jeu/match/') && !/^jeu\/(match|reglages)\//.test(cible)) rate(f, 'sort des règles :', lien);
  }
  if ((f === 'jeu/sim.js' || f.startsWith('jeu/match/')) && INTERDIT_AUX_REGLES.test(nu))
    rate(f, 'utilise', nu.match(INTERDIT_AUX_REGLES)[0]);
  if (f.startsWith('jeu/reglages/') && /^\s*import\b|=>|\bfunction\b|Math\./m.test(nu))
    rate(f, 'contient un calcul ou un import');
}
/* Deux fichiers qui s'importent en rond : l'un des deux lit des valeurs pas encore prêtes. */
const ANCIENS = /^jeu\/(match|joueurs)\//;
const vus = new Set();
function enRond(f, chemin) {
  if (ANCIENS.test(f)) return;
  if (chemin.includes(f)) return rate('import en rond :', [...chemin.slice(chemin.indexOf(f)), f].join(' > '));
  if (vus.has(f)) return;
  for (const c of liens[f] || []) enRond(c, [...chemin, f]);
  vus.add(f);
}
/* match/ et joueurs/ s'importent en rond depuis la v41, sans effet au chargement : à démêler quand on y touche. */
for (const f of tous.filter((f) => !ANCIENS.test(f))) enRond(f, []);

console.log(rates ? rates + ' RATÉS' : `STRUCTURE OK, ${tous.length} fichiers`);
process.exitCode = rates ? 1 : 0;
