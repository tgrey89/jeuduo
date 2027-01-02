/* Page du scan, sans le jeu : ni stade, ni joueurs, ni three.js. Chaque étape a sa propre page, rechargée toute seule.
   Une étape encore marquée « en cours » à l'ouverture a été coupée par le téléphone : elle reprend en plus léger, puis
   s'arrête avec un message clair. Rien n'est envoyé : tout reste dans ce navigateur. */
import { SCAN_PAGES } from '../jeu/reglages/scan.js';
import { NOM, VERSION } from '../jeu/version.js';
import { effacer, garder, lireTravail } from './travail.js';

const { AFFICHE_MS, ALLEGE, CONTOUR_ESSAIS, FACE_MAX, QUALITE_VUE, TAILLES } = SCAN_PAGES;
const $ = (id) => document.getElementById(id);
const attendre = (ms) => new Promise((fini) => setTimeout(fini, ms));
const DEPART = { etape: 'prise', enCours: false, coupures: 0, sexe: 'm' };
const PHRASES = {
  visage: 'Aucun visage net trouvé. Recommencez avec plus de lumière, le visage bien visible.',
  face: "Il manque une image de face. Regardez l'objectif au début.",
  video: 'Le téléphone ne peut pas lire cette vidéo. Essayez avec 5 photos : une de face, deux de chaque côté.',
  camera: "La caméra en direct n'est pas disponible ici. Filmez ou prenez des photos avec les autres boutons.",
  place: 'Le téléphone refuse de garder le scan : mémoire pleine ou navigation privée.',
  coupe: 'Le téléphone manque de mémoire. Fermez les autres applis, puis recommencez avec une vidéo courte ou 5 photos.',
  reseau: 'Le visage n’a pas pu être fabriqué. Vérifiez la connexion, puis réessayez : vos images sont gardées.',
};
let travail = DEPART;
let saisie = null; // chargée d'avance : la vidéo doit s'ouvrir juste après le toucher

/* ---- affichage ---- */
function partie(nom) {
  for (const id of ['prise', 'calcul', 'direct']) $(id).hidden = id !== nom;
}
function avance(texte, part) {
  partie('calcul');
  $('texte').textContent = texte;
  $('barre').style.width = Math.round(part * 100) + '%';
}
function montreSexe() {
  for (const b of $('sexe').children) b.setAttribute('aria-pressed', String(b.dataset.v === travail.sexe));
}
function accueille(erreur = '', reessai = false) {
  partie('prise');
  $('erreur').textContent = erreur;
  $('erreur').hidden = !erreur;
  $('reessayer').hidden = !reessai;
  montreSexe();
  scrollTo(0, 0);
  saisie = saisie || import('./saisie.js');
  saisie.catch(() => (saisie = null));
}

/* ---- pages : on remplace, sinon Safari garde l'ancienne en mémoire pour le bouton retour ---- */
const pageSuivante = () => location.replace(location.pathname + '?t=' + Date.now());
const versLeJeu = (suite = '') => location.replace('../' + suite);

/* ---- images ---- */
function toile(largeur, hauteur) {
  const c = document.createElement('canvas');
  c.width = largeur;
  c.height = hauteur;
  return c;
}
/* En octets : Safari refuse de garder un Blob en navigation privée. */
async function enOctets(image) {
  const c = toile(image.width, image.height);
  c.getContext('2d').putImageData(image, 0, 0);
  const jpeg = await new Promise((fini) => c.toBlob(fini, 'image/jpeg', QUALITE_VUE));
  c.width = c.height = 1;
  return jpeg.arrayBuffer();
}
async function enPixels(octets) {
  const adresse = URL.createObjectURL(new Blob([octets], { type: 'image/jpeg' }));
  const image = new Image();
  image.src = adresse;
  await image.decode();
  const c = toile(image.naturalWidth, image.naturalHeight);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const lu = g.getImageData(0, 0, c.width, c.height);
  c.width = c.height = 1;
  URL.revokeObjectURL(adresse);
  return lu;
}
async function ouvrirLesVues(vues) {
  const ouvertes = [];
  for (const v of vues) ouvertes.push({ ...v, img: await enPixels(v.img) });
  return ouvertes;
}

/* ---- 1. la vidéo, les photos ou la caméra ---- */
const dite = (nom) => Object.assign(Error(nom), { dite: true });
async function gardeLesVues(module, tri) {
  const vues = tri.vues();
  if (!vues.length) throw dite('visage');
  if (Math.abs(vues[0].lacet) > FACE_MAX) throw dite('face');
  /* le moteur et les images de travail d'abord : ranger les vues demande encore de la place */
  module.vider();
  await module.fermer();
  const gardees = [];
  for (const v of vues) gardees.push({ ...v, img: await enOctets(v.img) });
  travail = { ...travail, etape: 'contour', enCours: false, coupures: 0, vues: gardees };
  await garder(travail).catch(() => {
    throw dite('place');
  });
}
/* prendre(module) rend les vues triées, ou rien si la personne a annulé */
async function lecture(prendre) {
  $('erreur').hidden = true;
  /* pas attendu : Safari veut que le film s'ouvre juste après le toucher */
  const note = garder({ ...travail, etape: 'lecture', enCours: true }).catch(() => null);
  try {
    const module = await (saisie || import('./saisie.js'));
    module.alleger(ALLEGE[Math.min(travail.coupures, ALLEGE.length - 1)]);
    const tri = await prendre(module);
    await note;
    if (tri) {
      await gardeLesVues(module, tri);
      return pageSuivante();
    }
    await garder(travail);
    accueille();
  } catch (e) {
    console.warn(e);
    await note;
    travail = { ...travail, etape: 'prise', enCours: false, vues: null };
    await garder(travail).catch(() => null);
    const detail = e.detail ? ` (${e.detail})` : '';
    accueille((PHRASES[e.message] || 'Le scan a échoué. Vérifiez la connexion, puis réessayez.') + detail);
  }
}
const preparation = (part) => avance('Préparation du scanner…', part * 0.2);
function depuisFichiers(liste) {
  const film = liste.find((f) => !f.type.startsWith('image/'));
  avance('Préparation du scanner…', 0);
  return lecture((module) =>
    film
      ? module.depuisVideo(film, preparation, (part, tri) => {
          const n = tri.vues().length;
          avance(`Lecture de la vidéo : ${n} angle${n > 1 ? 's' : ''}`, 0.2 + 0.4 * part);
        })
      : module.depuisPhotos(liste, preparation),
  );
}
let arret = null;
function enDirect() {
  const barres = [...document.querySelectorAll('#direct .pas b')];
  const dit = (texte, part, rang) => {
    if ($('consigne').textContent !== texte) $('consigne').textContent = texte;
    barres.forEach((b, i) => (b.style.width = i < rang ? '100%' : i === rang ? Math.min(1, part) * 100 + '%' : '0'));
  };
  arret = { on: false };
  dit('Autorisez la caméra…', 0, 0);
  partie('direct');
  return lecture((module) => module.enDirect($('image'), $('trait'), dit, arret));
}

/* ---- 2. contour de la tête et des cheveux ; le visage peut se faire sans lui ---- */
async function contour() {
  avance('Contour de la tête…', 0.65);
  if (travail.coupures < CONTOUR_ESSAIS) {
    try {
      const vues = await ouvrirLesVues(travail.vues);
      const { lireMasques } = await import('./masques.js');
      await lireMasques(vues);
      vues.forEach((v, i) => (travail.vues[i].masques = v.masques));
    } catch (e) {
      console.warn(e);
    }
  }
  travail = { ...travail, etape: 'tete', enCours: false, coupures: 0 };
  await garder(travail);
  pageSuivante();
}

/* ---- 3. le visage ---- */
async function tete() {
  avance('Fabrication du visage…', 0.8);
  await attendre(AFFICHE_MS);
  const { fabriquer } = await import('./fabrique.js');
  const lacets = travail.vues.map((v) => Math.round(v.lacet));
  const vues = await ouvrirLesVues(travail.vues);
  const fiche = await fabriquer(vues, travail.sexe, TAILLES[travail.coupures]);
  avance('Votre joueur arrive…', 1);
  const { sexe, reglages } = travail;
  await garder({ etape: 'pret', enCours: false, coupures: 0, ouvertures: 0, sexe, reglages, fiche, lacets });
  versLeJeu();
}

/* ---- ouverture ---- */
async function reprend(etape) {
  try {
    await garder({ ...travail, enCours: true });
    await etape();
  } catch (e) {
    console.warn(e);
    await garder({ ...travail, enCours: false }).catch(() => null);
    accueille(PHRASES.reseau, true);
  }
}
async function ouvre() {
  travail = (await lireTravail()) || DEPART;
  if (travail.etape === 'pret') return versLeJeu();
  const coupee = travail.enCours;
  travail = { ...travail, enCours: false, coupures: travail.coupures + (coupee ? 1 : 0) };
  const suite = { contour, tete }[travail.etape];
  if (suite && travail.coupures < TAILLES.length) return reprend(suite);
  /* lecture coupée : les images sont perdues, l'essai suivant les garde plus petites */
  travail = { ...travail, etape: 'prise', vues: null };
  await garder(travail).catch(() => null);
  accueille(coupee ? PHRASES.coupe : '');
}

for (const id of ['film', 'photo', 'choix'])
  $(id).onchange = (e) => {
    const liste = [...e.target.files];
    e.target.value = '';
    if (liste.length) depuisFichiers(liste);
  };
$('camera').hidden = !navigator.mediaDevices?.getUserMedia;
$('camera').onclick = enDirect;
$('annuler').onclick = () => arret && (arret.on = true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && arret) arret.on = true;
});
$('sexe').onclick = (e) => {
  if (!e.target.dataset.v) return;
  travail = { ...travail, sexe: e.target.dataset.v };
  montreSexe();
};
$('reessayer').onclick = pageSuivante;
$('retour').onclick = async () => {
  await effacer();
  versLeJeu('#visages');
};
$('version').textContent = `${NOM}, version ${VERSION}`;
ouvre();
