/* L’équipe et votre joueur sur l’écran d’accueil. */
import { creerEquipe } from '../equipe.js';
import { Figure } from '../players.js';
import { SIM } from '../partie/base.js';
import { C, isGK } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { scene } from './scene.js';
import { GK, KIT, setKits, theme } from '../partie/tenues.js';
import { corps, corpsDe, dispose, figureBot, gabaritBot, gabaritMoi, moi, nombreEquipe } from '../partie/effectif.js';
import { portrait } from './camera.js';

/* Hors match, les corps ne reçoivent pas d'ombre : sur iPhone, elle noircissait les torses et les jambes. */
function sansOmbre(f) {
  for (const m of f.meshes) m.receiveShadow = false;
  return f;
}
export const equipe = creerEquipe(
  scene,
  (rang) => {
    /* même ordre qu'en match : les visages enregistrés vont d'abord aux joueurs de champ */
    const slot = [7, 6, 5, 4, 3, 2, 1, 0].filter((s) => s !== +C.pos)[rang];
    const prof = SIM.BOTMV[slot];
    const p = { team: 0, slot, line: slot ? '' : 'G', num: slot + 1, mv: SIM.MV[prof], prof };
    const ami = etat.visages.bots('eq')[rang];
    return sansOmbre(figureBot(p, ami, gabaritBot(p, ami)));
  },
  dispose,
);
const cleEquipe = () => JSON.stringify([C.club, C.pos, C.num, C.mix, C.char, C.vis, etat.visages.cle('eq')]);
/* pendant le chargement, toute l'équipe d'un coup */
export function montreTout() {
  const vue = portrait() ? 'portrait' : 'paysage';
  const n = nombreEquipe();
  do equipe.montrer(vue, n, cleEquipe(), 1 / 60);
  while (!equipe.complete(vue, n));
}
export function montreEquipe(dt) {
  if (etat.page === 'menu') equipe.montrer(portrait() ? 'portrait' : 'paysage', nombreEquipe(), cleEquipe(), dt);
  else equipe.cacher();
}
export function buildMenuFig() {
  if (etat.menuFig) dispose(etat.menuFig);
  setKits();
  theme();
  etat.menuFig = new Figure({
    gant: isGK(),
    char: corps(),
    visage: moi(),
    kit: { ...(isGK() ? GK : KIT)[0], boots: '#f2b705', number: C.num, name: C.name },
    mv: SIM.MV[C.prof],
    ...corpsDe(C.prof, gabaritMoi()),
  });
  scene.add(sansOmbre(etat.menuFig).root);
}
