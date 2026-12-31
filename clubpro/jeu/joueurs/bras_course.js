/* Bras en course : coudes pliés, mains qui vont de la hanche à la poitrine, chaque bras avec la jambe opposée.
   Ils sont calculés d'après les cuisses affichées : les prises d'origine ont trop peu d'images clés pour les bras,
   les mains se croisaient devant le ventre. */
import { CORPS_BRAS_COURSE } from '../reglages/corps.js';
import * as THREE from 'three';
import { clamp, damp, lisse } from './calculs.js';

const { DEBUT_MS, FIN_MS, LENT_MS, VITE_MS, BRAS, COUDE, STYLE, COUDE_DEHORS, MAIN, SOUPLESSE, PIC_MINI, PIC_S } =
  CORPS_BRAS_COURSE;
const RAD = Math.PI / 180;
const cuisse = new THREE.Vector3();
const devant = (os) => cuisse.set(0, -1, 0).applyQuaternion(os.quaternion).z;

/* figure : voir figure.js ; part : 0 pendant un geste. Rend la part des bras prise en charge. */
export function balanceBras(figure, vitesse, part, dt) {
  const { bn, allure } = figure;
  const e = lisse(vitesse, DEBUT_MS, FIN_MS) * part;
  const ecart = devant(bn.RightUpLeg) - devant(bn.LeftUpLeg);
  const etat = (figure.elan = figure.elan || { pic: PIC_MINI, s: 0 });
  /* l'amplitude vient de la vitesse, pas de la prise : la foulée donne seulement le rythme */
  etat.pic = Math.max(PIC_MINI, Math.abs(ecart), etat.pic * Math.exp(-dt / PIC_S));
  etat.s = damp(etat.s, clamp(ecart / etat.pic, -1, 1), SOUPLESSE, dt);
  if (e < 0.01) return 0;
  const k = clamp((vitesse - LENT_MS) / (VITE_MS - LENT_MS), 0, 1);
  const selon = ([lent, vite]) => lent + (vite - lent) * k;
  for (const m of [1, -1]) {
    const s = etat.s * m;
    const ample = (1 + (allure.bras - 1) * STYLE) * (1 + m * allure.asym);
    const bras = (selon(BRAS.moyen) + selon(BRAS.ampleur) * ample * s) * RAD;
    const pli = bras + (selon(COUDE.moyen) + selon(COUDE.ampleur) * s) * RAD + allure.coude * 0.6;
    const dehors = COUDE_DEHORS + allure.ouvert * 0.6;
    const main = MAIN.moyen - MAIN.rentre * s;
    figure.arm1(m, dehors, -Math.cos(bras), Math.sin(bras), main, -Math.cos(pli), Math.sin(pli), e);
  }
  return e;
}
