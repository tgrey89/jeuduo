/* L'équipe autour du joueur sur l'écran d'accueil. Dès qu'il y a des visages « Avec moi », eux seuls sont là ;
   sinon, les mêmes coéquipiers qu'en match. Un joueur est fabriqué par image, pour ne pas bloquer l'écran. */
import { EQUIPE_ACCUEIL } from './reglages/corps.js';

const { PLACES, OUVERTURE, NET, LENT_MS, LENT_SUITE, DEVANT } = EQUIPE_ACCUEIL;
/* scene ; fabrique(rang) : la figure du rang demandé ; retire(figure) : l'enlève et libère sa mémoire */
export function creerEquipe(scene, fabrique, retire) {
  let figures = [];
  let cle = '';
  let maximum = Infinity;
  let lentes = 0;

  function vider() {
    figures.forEach(retire);
    figures = [];
    cle = '';
  }

  function placer(f, i, [x, z], net, dt) {
    const angle = x * OUVERTURE;
    f.root.visible = true;
    f.detail(net);
    f.update(
      {
        x,
        z,
        vx: 0,
        vz: 0,
        fx: Math.sin(angle),
        fz: Math.cos(angle),
        pose: 'menu', // tenue sans bouger les pieds : c'est une photo d'équipe
        miroir: i % 2 === 0,
        k: 1,
      },
      dt,
    );
  }

  return {
    vider,
    /* nombre : joueurs à montrer au plus ; nouvelle : tout ce qui change l'aspect de l'équipe ; si elle diffère, l'équipe est refaite */
    montrer(vue, nombre, nouvelle, dt) {
      if (nouvelle !== cle) {
        vider();
        cle = nouvelle;
      }
      const places = PLACES[vue].slice(0, Math.min(maximum, nombre));
      if (figures.length < places.length) {
        const f = fabrique(figures.length);
        scene.add(f.root);
        figures.push(f);
      }
      figures.forEach((f, i) => {
        if (places[i]) placer(f, i, places[i], i < NET[vue], dt);
        else f.root.visible = false;
      });
    },
    cacher() {
      for (const f of figures) f.root.visible = false;
    },
    /* ms : image médiane de l'accueil, mesurée toutes les 45 images */
    mesure(ms) {
      lentes = ms < LENT_MS ? 0 : lentes + 1;
      if (lentes >= LENT_SUITE) maximum = DEVANT;
    },
    complete: (vue, nombre) => figures.length >= Math.min(maximum, nombre, PLACES[vue].length),
  };
}
