/* « Mon joueur » : réglages de taille et de poids, et ce qu'ils changent aux statistiques, en direct.
   Ne décide rien : les effets sont dans match/gabarit.js. */
const { TAILLES, bornesPoids, corpulence, effets, habituel, poidsPour } = globalThis.SIM.gabarit;

const MILIEU = 65; // note d'une qualité physique moyenne
const TETE_CM = 1.1; // points de jeu de tête par cm au-dessus de 179

/* [nom, effet, points par unité d'effet] ; la note de départ vient de `depart` */
const CHAMP = [
  ['Vitesse', 'top', 50],
  ['Démarrage', 'acc', 110],
  ['Agilité', 'turn', 110],
  ['Force, chocs', 'duel', 90],
  ['Puissance de tir', 'tir', 12],
  ['Jeu de tête', 'saut', 80],
  ['Acrobaties', 'acro', 55],
  ['Endurance', 'usure', -90],
];
const BUT = [
  ['Vitesse', 'top', 50],
  ['Démarrage', 'acc', 110],
  ['Agilité', 'turn', 110],
  ['Force, chocs', 'duel', 90],
  ['Détente', 'plongeon', 30],
  ['Endurance', 'usure', -90],
];

const borne = (v) => Math.max(1, Math.min(99, Math.round(v)));

/* mv : style du profil ; notes : qualités de carrière, 0 à 100 */
function depart(mv, notes, base) {
  return {
    top: notes.speed,
    acc: MILIEU + (mv.acc - 1) * 110,
    turn: MILIEU + (mv.turn - 1) * 110,
    duel: MILIEU + (mv.duel - 1) * 90,
    tir: notes.shot,
    saut: MILIEU + (base.cm - 179) * TETE_CM,
    acro: MILIEU,
    plongeon: notes.dive,
    usure: notes.stam,
  };
}

export function statistiques({ profil, femme, gab, mv, notes }) {
  const e = effets(profil, femme, gab);
  const d = depart(mv, notes, habituel(profil, femme));
  return (profil === 'gardien' ? BUT : CHAMP).map(([nom, cle, points]) => {
    const avant = borne(d[cle]);
    const note = borne(d[cle] + e[cle] * points);
    return { nom, avant, note, ecart: note - avant };
  });
}

const ligne = ({ nom, avant, note, ecart }) => {
  const sens = ecart > 0 ? 'plus' : ecart < 0 ? 'moins' : '';
  const signe = ecart > 0 ? '+' + ecart : ecart < 0 ? '−' + -ecart : '';
  const large = Math.abs(ecart);
  return `<div class="gl ${sens}"><span>${nom}</span><div class="gb"><i style="width:${Math.min(avant, note)}%"></i>
    <b style="left:${Math.min(avant, note)}%;width:${large}%"></b></div><span class="num">${note}</span><em>${signe}</em></div>`;
};

const metres = (cm) => (cm / 100).toFixed(2).replace('.', ',') + ' m';

/* $ : élément par identifiant ; lire() rend { profil, femme, gab, mv, notes } ;
   ecrire(gab, fini) : fini est faux tant que le doigt glisse, null remet le gabarit habituel. */
export function creerEcranGabarit($, lire, ecrire) {
  const taille = $('gTaille');
  const poids = $('gPoids');
  function montrer() {
    const o = lire();
    const { cm, kg } = o.gab;
    const [mini, maxi] = bornesPoids(o.profil, o.femme, cm);
    [taille.min, taille.max] = TAILLES;
    [poids.min, poids.max] = [mini, maxi];
    taille.value = cm;
    poids.value = kg;
    $('gTailleV').textContent = metres(cm);
    $('gPoidsV').textContent = kg + ' kg';
    taille.setAttribute('aria-valuetext', metres(cm));
    poids.setAttribute('aria-valuetext', kg + ' kg');
    const h = habituel(o.profil, o.femme);
    $('gNeutre').disabled = h.cm === cm && h.kg === kg;
    $('gStats').innerHTML = statistiques(o).map(ligne).join('');
  }
  /* la taille change : la silhouette reste la même, le poids suit */
  const change = (fini, parTaille) => {
    const o = lire();
    const cm = +taille.value;
    const kg = parTaille ? poidsPour(o.profil, o.femme, cm, corpulence(o.profil, o.femme, o.gab)) : +poids.value;
    ecrire({ cm, kg }, fini);
    montrer();
  };
  for (const [el, parTaille] of [
    [taille, true],
    [poids, false],
  ]) {
    el.oninput = () => change(false, parTaille);
    el.onchange = () => change(true, parTaille);
  }
  $('gNeutre').onclick = () => {
    ecrire(null, true);
    montrer();
  };
  /* réglages à l'écran : le joueur se montre en entier, et le panneau s'affiche à côté */
  const page = $('moi');
  new IntersectionObserver(([v]) => page.classList.toggle('gabarit', v.isIntersecting), {
    root: page,
    threshold: 0.6,
  }).observe($('gRegle'));
  return montrer;
}
