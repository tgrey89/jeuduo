/* Rotation du téléphone et doigts perdus.
   iOS annonce la rotation avant de donner la nouvelle taille, et oublie parfois de dire qu'un doigt posé est parti :
   on remesure l'écran plusieurs fois, et on relâche tout. */
import { ROTATION } from './reglages/interface.js';

/* ajuste : remet l'image et les boutons à la taille de l'écran. relache : oublie tous les doigts posés. */
export function surveilleEcran({ ajuste, relache }) {
  let vu = '';
  let sens = '';
  const taille = () => innerWidth + 'x' + innerHeight;
  const orientation = () => (innerWidth > innerHeight ? 'paysage' : 'portrait');

  function mesure() {
    if (scrollX || scrollY) scrollTo(0, 0); // une page décalée décale aussi les zones touchées
    if (taille() === vu) return;
    vu = taille();
    if (orientation() !== sens) {
      sens = orientation();
      relache();
    }
    ajuste();
  }

  function tourne() {
    relache();
    for (const delai of ROTATION.RELECTURES_MS) setTimeout(mesure, delai);
  }

  vu = taille();
  sens = orientation();
  addEventListener('resize', mesure);
  addEventListener('orientationchange', tourne);
  if (window.visualViewport) visualViewport.addEventListener('resize', mesure);
  /* plus aucun doigt sur l'écran : rien ne peut rester enfoncé */
  for (const fin of ['touchend', 'touchcancel'])
    addEventListener(fin, (e) => e.touches.length === 0 && setTimeout(() => relache(true), 0), { passive: true });
}
