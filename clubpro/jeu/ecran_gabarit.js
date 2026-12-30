/* « Mon joueur » : réglages de taille et de poids. La fiche à côté montre leurs effets en direct, voir fiche.js. */
import { metres } from './fiche.js';

const { TAILLES, bornesPoids, corpulence, habituel, poidsPour } = globalThis.SIM.gabarit;

/* $ : élément par identifiant ; lire() rend { profil, femme, gab } ;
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
