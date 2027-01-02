/* Assemblage : branche les menus et les commandes, charge les données, lance la boucle. */
import { Figure, autre, chargeVisages, loadPlayers } from './players.js';
import { finie } from './championnat.js';
import { son } from './son.js';
import { creerScan } from '../scan/ecran.js';
import { surveilleEcran } from './rotation.js';
import { REPOS_SCAN } from './reglages/lumiere.js';
import { PANNE } from './reglages/interface.js';
import { DOMICILE, EXTERIEUR, NEUTRE } from './lieu.js';
import { echec, preparation, termine } from './chargement.js';
import { VUE } from './reglages/camera.js';
import { $, SIM, cl } from './partie/base.js';
import { C, K, save } from './partie/sauvegarde.js';
import { etat, inp } from './partie/etat.js';
import { R, ZONE, arrow, cam, disc, key, post, ring, scene, stadium } from './affichage/scene.js';
import { KIT, setKits } from './partie/tenues.js';
import { dispose, newFigs } from './partie/effectif.js';
import { tailles } from './partie/tailles.js';
import { vignette } from './affichage/vignette.js';
import { nextCam } from './affichage/camera.js';
import { buildMenuFig, equipe, montreTout } from './affichage/accueil.js';
import { M, measAdd, measData, measLive, med } from './partie/mesures.js';
import { BD, layout, ori } from './commandes/boutons.js';
import { pose } from './affichage/pose.js';
import { HIST, startReplay } from './partie/ralenti.js';
import { relacheTout } from './commandes/joystick.js';
import { press, release } from './commandes/ordres.js';
import { pleine, rendu, resize } from './affichage/qualite.js';
import { rendreCarte } from './affichage/repos.js';
import { heureAccueil } from './heure.js';
import { meteoAccueil } from './meteo.js';
import { installe } from './partie/lieu_match.js';
import { fillMenu, sheet } from './menus/menu.js';
import './menus/club.js';
import { quality } from './affichage/adaptation.js';
import { showCup, showLig } from './menus/competitions.js';
import { editButtons, pause, start, toMenu } from './partie/deroule.js';
import { tick } from './partie/image.js';

const { ATTENTE_SONS_MS, ECRAN_60_MS } = VUE;
/* Tout ce qu'un match affiche est compilé et envoyé à la puce graphique pendant le chargement : pas de saccade au premier plan rapproché. */
function chauffe() {
  const L = ['a', 'b', 'c', 'd', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((c, i) => {
    const f = new Figure({
      gant: i === 3,
      char: i < 4 ? c : 'a',
      visage: i < 4 ? null : autre(c),
      kit: { ...KIT[0], small: true, number: 1, name: '' },
      mv: SIM.MV[Object.keys(SIM.MV)[i % 4]],
    });
    f.root.position.set(i - 1.5, 0, -2);
    scene.add(f.root);
    return f;
  });
  ring.visible = disc.visible = arrow.visible = true;
  resize();
  for (const near of [true, false]) {
    for (const f of [...L, etat.menuFig]) f.detail(near);
    R.compile(scene, cam);
    post.render(scene, cam, 0);
  }
  etat.menuFig.detail(true);
  ring.visible = disc.visible = arrow.visible = false;
  L.forEach(dispose);
}
function jouerLigue() {
  if (C.lig.saison && finie(C.lig.saison)) {
    C.lig.saison = null;
    showLig();
  } else start(null, false, false, true);
}
$('bLig').onclick = showLig;
$('ligBack').onclick = () => {
  sheet('menu');
  fillMenu();
};
$('ligGo').onclick = jouerLigue;
$('bCup').onclick = showCup;
$('cupBack').onclick = () => {
  sheet('menu');
  fillMenu();
};
$('cupGo').onclick = () => {
  if (C.cup.out) showCup();
  else start(null, false, true);
};
$('go').onclick = start;
$('bTrain').onclick = (e) => start(e, true);
$('bEdit').onclick = () => editButtons('menu');
$('iSize').oninput = (e) => {
  C.bs = e.target.value / 100;
  layout();
};
$('eRst').onclick = () => {
  C.bs = 1;
  C.btn = null;
  C.left = false;
  $('iSize').value = 100;
  layout();
};
$('eSide').onclick = () => {
  C.left = !C.left;
  /* les places par défaut changent de côté d'elles-mêmes ; celles choisies à la main, dans les deux sens de l'écran */
  for (const [sens, places] of Object.entries(C.btn || {})) {
    const largeur = sens === ori() ? innerWidth : innerHeight;
    for (const id in places) places[id][0] = largeur - places[id][0] - BD[id][2] * (C.bs || 1);
  }
  layout();
};
/* pendant qu'un pouce tient le joystick, le navigateur n'envoie pas de « click » pour le deuxième doigt */
function auDoigt(e, action) {
  e.addEventListener('pointerdown', (q) => {
    q.preventDefault();
    action();
  });
  e.onclick = (q) => q.detail === 0 && action(); // clavier
}
auDoigt($('bCam'), nextCam);
auDoigt($('bPause'), pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    relacheTout();
    pause();
    son.veille(true);
  } else son.veille(false);
});
surveilleEcran({
  ajuste: () => {
    resize();
    layout();
  },
  relache: relacheTout,
});
resize();
layout();
/* Pendant un scan, le téléphone n'a pas la place pour le visage et pour le décor : l'équipe est retirée, l'image et les
   ombres passent en petite définition, la carte graphique est vidée, un voile animé cache le stade et rien n'est redessiné. */
function repos(oui) {
  $('sVoile').hidden = !oui;
  if (!oui) {
    if (etat.phase === 'menu') pleine();
    return;
  }
  equipe.vider();
  R.setPixelRatio(REPOS_SCAN.definition);
  R.setSize(innerWidth, innerHeight, false);
  key.shadow.mapSize.set(REPOS_SCAN.ombre, REPOS_SCAN.ombre);
  if (key.shadow.map) {
    key.shadow.map.dispose();
    key.shadow.map = null;
  }
  tick(0.016, true);
  rendreCarte(R, scene);
}
/* Écran du scan et visages enregistrés. */
etat.visages = creerScan({
  $,
  C,
  save,
  portrait: vignette,
  tailles,
  profils: () => sheet('prof'),
  repos,
  ouvre: () => sheet('scan'),
  ferme: () => {
    sheet('prof');
    etat.visages.cartes();
    fillMenu();
  },
  redessine: () => {
    if (etat.ready && etat.phase === 'menu') buildMenuFig();
  },
});
etat.ql = cl(C.ql || 0, 0, 4);
rendu();

/* Une image ratée ne compte pas ; plusieurs de suite : le jeu est cassé, on le dit au lieu de rester figé. */
let ratees = 0;
function essaie(action) {
  try {
    action();
    ratees = 0;
  } catch (e) {
    console.error(e);
    window.GARDE.note(e);
    if (++ratees >= PANNE.ERREURS_DE_SUITE) window.GARDE.arret(e, etat.phase === 'menu' && 'Le jeu s’est arrêté');
  }
}
const pr = [];
let last = 0;
function loop(n) {
  if (ratees >= PANNE.ERREURS_DE_SUITE) return;
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (n - last) / 1000);
  const raw = n - last;
  last = n;
  if (etat.visages.occupe()) return;
  if (etat.phase === 'menu' && raw < 120) {
    pr.push(raw);
    if (pr.length >= 45) {
      let m = med(pr);
      if (etat.page === 'menu') equipe.mesure(m);
      /* un écran à 60 images par seconde ralenti par l'équipe n'est pas un écran à 30 : quelques images courtes le trahissent */
      const courte = [...pr].sort((a, b) => a - b)[Math.floor(pr.length / 10)];
      if (m > ECRAN_60_MS * 1.12 && courte < ECRAN_60_MS * 1.2) m = ECRAN_60_MS;
      const k = [8.33, 11.1, 16.67, 33.33].find((v) => m < v * 1.12) || 33.33;
      etat.capMs = Math.min(etat.capMs || 99, k);
      pr.length = 0;
    }
  }
  if (!window.__hold) {
    /* avant l'image : changer la définition efface l'écran, il doit être redessiné aussitôt */
    if (etat.phase === 'play') quality(raw);
    const t = performance.now();
    essaie(() => tick(dt || 0.016, true));
    if (etat.phase === 'play') {
      measAdd(raw, performance.now() - t);
      measLive(dt);
    } else $('meas').hidden = true;
  }
}
fillMenu();
window.__g = {
  pose1: (i, b, dt) => {
    const p = etat.w.players[i];
    p.gk = p.line === 'G';
    p.slide = false;
    p.skv = null;
    p.stagv = p.chv = p.shv = p.tcv = p.tpv = p.apv = 0;
    pose(etat.figs[i], p, b, dt, false);
  },
  son,
  post,
  scene,
  zone: ZONE,
  cam3: cam,
  stadium,
  tick,
  M,
  layout,
  measData,
  figs: () => etat.figs,
  get w() {
    return etat.w;
  },
  get state() {
    return etat.phase;
  },
  set cam(v) {
    C.cam = v;
    etat.snap = true;
  },
  R,
  inp,
  start,
  /* contrôle des stades : match chez ce club, ou chez nous avec 'moi', à l'heure et par le temps donnés ; rend la durée en ms et le nombre de spectateurs */
  visite: (id, heure = 'nuit', meteo = 'sec') => {
    start(null);
    etat.lieu = id === 'moi' ? DOMICILE : id === 'finale' ? NEUTRE : EXTERIEUR;
    etat.heure = heure;
    etat.meteo = etat.w.meteo = meteo;
    if (K.CUP.CLUBS[id]) etat.foe = K.CUP.CLUBS[id];
    setKits();
    newFigs();
    const debut = performance.now();
    installe();
    stadium.deployer();
    return [performance.now() - debut, stadium.crowd];
  },
  heure: () => etat.heure,
  meteo: () => etat.meteo,
  menu: toMenu,
  startReplay,
  HIST,
  release,
  press,
};
const sonsPrets = son.preload();
etat.visages
  .reprendLeScan()
  .then((ailleurs) => (ailleurs ? new Promise(() => {}) : loadPlayers('')))
  .then(async () => {
    await Promise.all([etat.visages.charge(), chargeVisages()]);
    await preparation();
    etat.ready = true;
    fillMenu();
    buildMenuFig();
    etat.heure = heureAccueil(C.heure);
    etat.meteo = meteoAccueil(C.meteo);
    installe();
    chauffe();
    await Promise.race([sonsPrets, new Promise((r) => setTimeout(r, ATTENTE_SONS_MS))]);
    montreTout();
    window.GARDE.pret();
    await termine();
    $('go').disabled = $('bTrain').disabled = false;
    $('go').textContent = 'Jouer';
    await etat.visages.revientDuScan();
  })
  .catch((e) => {
    console.error(e);
    echec();
  });
requestAnimationFrame((n) => {
  last = n;
  loop(n);
});
