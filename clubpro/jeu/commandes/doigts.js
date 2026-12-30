/* Ce que font les doigts en ce moment. Partagé par le joystick, les boutons, la visée et les gestes. */
export const doigts = {
  drag: null, // bouton en cours de déplacement (réglage des boutons)
  spT: false, // SPRINT tenu
  /* directions de l'écran dans le monde, données par la caméra */
  fwd: [0, -1],
  rgt: [1, 0],

  /* tir et passe */
  style: null, // 'fin' : enroulé, 'chip' : piqué, 'ras' : ras de terre
  ras: false, // deuxième appui sur TIR : frappe ras de terre
  eplonge: 0, // force de la frappe plongeante, 0 à 1
  gagne: -1e9, // instant où votre joueur vient de récupérer le ballon
  avaitB: false,
  prevuVu: '', // ordre en attente déjà montré sur le bouton

  /* bouton GESTE */
  skAt: -1, // instant de l'appui, -1 si relâché
  suite: '', // directions glissées, voir COMBO dans gestes.js
  fleches: '', // les mêmes, dessinées à l'écran
  sg: null, // tracé en cours
};

/* Boutons tenus : instant de l'appui, -1 si relâché. */
export const held = { pass: -1, through: -1, cross: -1, shoot: -1 };
/* Sens de l'appui : 'def' on défend, 'dem' on demande au partenaire, 'att' on joue le ballon. */
export const mode0 = {};
/* Visée au doigt : on garde TIR appuyé et on glisse, le viseur suit le pouce dans le but. Sans glisser : visée classique au joystick. */
export const sa = { on: false, u: 0, h: 0.3 };
