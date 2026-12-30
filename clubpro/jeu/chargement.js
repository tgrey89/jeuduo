/* Écran de chargement : avancement réel, compté en octets lus. Chargé avant le reste du jeu pour s'afficher tout de suite. */
import { NOM, VERSION } from './version.js';

/* Octets une fois décompressés ; contrôlés par outils/tests/accueil.mjs. */
export const POIDS = {
  'players.json': 2810070,
  'anims.json': 442394,
  'pas.json': 1124202,
  'tete.json': 2754190,
  'main.json': 51319,
  'sons.json': 2030336,
};
/* Part de la barre gardée pour la préparation des joueurs, après les téléchargements. */
const PART_PREPARATION = 0.12;
const DUREE_BUT_MS = 650;
const DUREE_FONDU_MS = 450;
/* Conseil « tournez le téléphone », en portrait seulement : aux premiers lancements, puis plus jamais. */
const CONSEIL_LANCEMENTS = 4;
const CONSEIL_CLE = 'clubpro-tourne';

const total = Object.values(POIDS).reduce((a, b) => a + b, 0);
const lus = {};
const $ = (id) => document.getElementById(id);
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let affiche = 0;
let enPanne = false;

for (const e of document.querySelectorAll('.ver')) {
  e.textContent = 'v' + VERSION;
  e.setAttribute('aria-label', NOM + ', version ' + VERSION);
}

function conseilTourner() {
  if (innerWidth > innerHeight) return;
  try {
    const fois = +localStorage.getItem(CONSEIL_CLE) || 0;
    if (fois >= CONSEIL_LANCEMENTS) return;
    localStorage.setItem(CONSEIL_CLE, fois + 1);
  } catch {
    return; // navigation privée : pas de mémoire, on ne répète pas
  }
  $('introTourne').hidden = false;
}
conseilTourner();

function montrer(part) {
  if (enPanne) return;
  affiche = Math.max(affiche, part);
  const pour = Math.round(affiche * 100);
  document.querySelector('#intro .plein').style.clipPath = `inset(-10% ${100 - pour}% 0 0)`;
  document.querySelector('#intro .lg').setAttribute('aria-valuenow', pour);
  $('introTxt').textContent = 'Chargement ' + pour + ' %';
}

export function lu(nom, octets) {
  lus[nom] = Math.min(POIDS[nom], (lus[nom] || 0) + octets);
  const somme = Object.values(lus).reduce((a, b) => a + b, 0);
  montrer((somme / total) * (1 - PART_PREPARATION));
}

/* Lit un fichier JSON en comptant ses octets. */
export async function lireSuivi(url) {
  const nom = url.split('/').pop();
  const r = await fetch(url);
  if (!r.ok) throw Error('téléchargement ' + nom);
  const lecteur = r.body.getReader();
  const morceaux = [];
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    morceaux.push(value);
    lu(nom, value.length);
  }
  return JSON.parse(await new Blob(morceaux).text());
}

/* Laisse le navigateur dessiner avant un calcul qui bloque la page. */
export async function preparation() {
  montrer(1 - PART_PREPARATION / 2);
  $('introTxt').textContent = 'Préparation des joueurs';
  await attendre(60);
}

export async function termine() {
  montrer(1);
  $('intro').classList.add('but');
  await attendre(DUREE_BUT_MS);
  $('intro').classList.add('fin');
  setTimeout(() => ($('intro').hidden = true), DUREE_FONDU_MS);
}

export function echec() {
  enPanne = true;
  $('introTxt').textContent = 'Le chargement a échoué. Vérifiez la connexion.';
  $('introRe').hidden = false;
}
$('introRe').onclick = () => location.reload();
