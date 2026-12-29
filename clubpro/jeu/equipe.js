/* L'équipe autour du joueur sur l'écran d'accueil. Dès qu'il y a des visages « Avec moi », eux seuls sont là ;
   sinon, les mêmes coéquipiers qu'en match. Un joueur est fabriqué par image, pour ne pas bloquer l'écran. */

/* Place de chacun, le joueur étant en 0, 0 et la caméra vers +z (m). Les premiers sont les plus visibles. */
const PLACES = {
  portrait: [
    [-0.58, -0.75],
    [0.6, -0.8],
    [-0.36, -1.75],
    [0.36, -1.8],
    [-0.9, -1.75],
    [0.92, -1.8],
  ],
  paysage: [
    [-0.72, -0.65],
    [0.74, -0.7],
    [-0.38, -1.6],
    [0.4, -1.65],
    [-1.16, -1.5],
    [1.18, -1.55],
    [1.62, -0.95],
  ],
};
const OUVERTURE = 0.16; // rad par mètre : les joueurs des côtés se tournent un peu vers l'extérieur
const NET = { portrait: 2, paysage: 3 }; // joueurs dessinés avec tous les détails, les autres sont plus loin
const LENT_MS = 36; // au-delà, la rangée du fond est retirée ; 33 est normal quand le téléphone économise sa batterie
const LENT_SUITE = 4; // mesures lentes d'affilée avant de réduire : un ralentissement passager ne compte pas
const DEVANT = 2; // joueurs gardés sur un téléphone lent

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
