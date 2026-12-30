/* Pannes : rien ne doit laisser le joueur devant un écran figé sans explication.
   Script classique, chargé avant tout le reste, pour voir aussi les fichiers qui n'arrivent pas.
   GARDE.etape(texte) : travail lourd en cours, GARDE.etape('') : fini. Quand un téléphone manque de mémoire il relance
   la page sans aucune erreur : l'étape retrouvée au lancement suivant dit où c'est arrivé.
   GARDE.pret() : le jeu est chargé. GARDE.arret(erreur) : le match ne peut pas continuer. GARDE.erreurs : à copier avec les mesures. */
(function (root) {
  'use strict';
  const MUET_S = 25; // chargement sans aucun progrès depuis ce temps
  const ERREURS_GARDEES = 5;
  const RETOUR_IMAGE_S = 5; // temps laissé au téléphone pour rendre la carte graphique
  const CLE_ETAPE = 'clubpro-etape';
  const $ = (id) => document.getElementById(id);
  const erreurs = [];
  let charge = false;
  let echoue = false;
  let progres = '';
  let depuis = Date.now();

  function note(e) {
    const texte = String((e && (e.stack || e.message)) || e).slice(0, 600);
    if (erreurs.includes(texte)) return;
    erreurs.push(texte);
    if (erreurs.length > ERREURS_GARDEES) erreurs.shift();
  }

  /* Une ancienne version d'un fichier mêlée aux nouvelles bloque le jeu : on relit tout sur le réseau avant de recharger. */
  async function recharge() {
    $('introRe').disabled = true;
    $('introRe').textContent = 'Un instant…';
    const liens = performance.getEntriesByType('resource').map((r) => r.name);
    const locaux = [...new Set([location.href, ...liens])].filter((l) => l.startsWith(location.origin));
    const relit = Promise.allSettled(locaux.map((l) => fetch(l, { cache: 'reload' })));
    await Promise.race([relit, new Promise((r) => setTimeout(r, MUET_S * 1000))]);
    location.reload();
  }

  function echecChargement(texte) {
    if (charge || echoue) return;
    echoue = true;
    $('introTxt').textContent = texte;
    $('introRe').hidden = false;
  }

  function surveilleChargement() {
    let propose = false; // bouton montré par ce contrôle, et par lui seul
    const minuteur = setInterval(() => {
      if (charge) return clearInterval(minuteur);
      const vu = $('introTxt').textContent;
      if (vu !== progres) {
        progres = vu;
        depuis = Date.now();
        if (propose) $('introRe').hidden = true;
        propose = false;
      } else if ($('introRe').hidden && Date.now() - depuis > MUET_S * 1000) {
        propose = true; // le chargement continue s'il le peut
        $('introRe').hidden = false;
      }
    }, 1000);
  }

  function etape(texte) {
    try {
      if (texte) localStorage.setItem(CLE_ETAPE, texte);
      else localStorage.removeItem(CLE_ETAPE);
    } catch {
      // navigation privée : pas de trace, le jeu marche quand même
    }
  }
  /* page quittée normalement : ce n'est pas une panne */
  root.addEventListener('pagehide', () => etape(''));

  function relanceInattendue() {
    let texte = '';
    try {
      texte = localStorage.getItem(CLE_ETAPE);
    } catch {
      return;
    }
    if (!texte) return;
    etape('');
    note('page relancée par le téléphone pendant : ' + texte);
    arret(null, 'Le téléphone a relancé le jeu', () => ($('panne').hidden = true));
  }

  function rapport() {
    const version = document.querySelector('.ver').getAttribute('aria-label') || '';
    return [version, ...erreurs, innerWidth + ' × ' + innerHeight, navigator.userAgent].join('\n');
  }

  function arret(erreur, titre, retour) {
    if (erreur) note(erreur);
    const e = $('panne');
    if (!e.hidden) return;
    $('panneT').textContent = titre || 'Le match s’est arrêté';
    $('panneD').textContent = rapport();
    $('panneR').onclick = retour || (() => location.reload());
    e.hidden = false;
  }

  async function copie() {
    try {
      await navigator.clipboard.writeText(rapport());
      $('panneC').textContent = 'Copié';
    } catch {
      $('panneC').textContent = 'Copie refusée : faites une capture';
    }
  }

  root.addEventListener(
    'error',
    (e) => {
      const fichier = e.target && (e.target.src || e.target.href);
      note(fichier ? 'introuvable : ' + fichier : e.error || e.message);
      if (!fichier || e.target.tagName === 'SCRIPT') echecChargement('Le chargement a échoué. Vérifiez la connexion.');
    },
    true,
  );
  root.addEventListener('unhandledrejection', (e) => note(e.reason));

  /* La carte graphique peut être reprise par le téléphone ; three.js la retrouve seul, sauf si elle ne revient pas. */
  function surveilleImage(canvas) {
    let minuteur = 0;
    canvas.addEventListener('webglcontextlost', () => {
      note('image coupée par le téléphone');
      minuteur = setTimeout(() => arret(null, 'Le téléphone a coupé l’image'), RETOUR_IMAGE_S * 1000);
    });
    canvas.addEventListener('webglcontextrestored', () => clearTimeout(minuteur));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('introRe').onclick = recharge;
    $('panneC').onclick = copie;
    surveilleImage($('c'));
  });
  surveilleChargement();
  function pret() {
    charge = true;
    relanceInattendue();
  }
  root.GARDE = { arret, note, etape, erreurs, pret };
})(window);
