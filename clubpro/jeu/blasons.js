/* Blasons des clubs, dessinés par le code. Un seul dessin sert à l'écran (image), au maillot et aux drapeaux (canvas).
   Repère : 100 de large, 120 de haut. Chaque trait du dessin : [couleur, tracé, épaisseur, miroir].
   Épaisseur 0 : forme pleine. Miroir : le tracé est aussi dessiné de l'autre côté de l'axe vertical. */
const LARGEUR = 100;
const HAUTEUR = 120;
export const BLASON_LISTE = 22; // points d'écran, dans un classement ou une liste de matchs

const BLASONS = {
  /* Regalia : l'écu porte une couronne dont la pointe centrale est un joyau */
  calanque: [
    ['#e9c46a', 'M50 116C24 105 10 86 10 58V34H90V58C90 86 76 105 50 116Z', 0],
    ['#3d2070', 'M50 108C28 98 17 81 17 58V41H83V58C83 81 72 98 50 108Z', 0],
    ['#f4f5f7', 'M50 41V108C72 98 83 81 83 58V41Z', 0],
    ['#e9c46a', 'M10 34L5 9L28 22L50 2L72 22L95 9L90 34Z', 0],
    ['#3d2070', 'M50 12L57 21L50 30L43 21Z', 0],
    ['#f4f5f7', 'M50 50L34 70L50 92Z', 0],
    ['#3d2070', 'M50 50L66 70L50 92Z', 0],
  ],
  /* Scorpion : pinces en bas, queue dressée, le dard prêt à frapper */
  garrigue: [
    ['#dcb878', 'M50 12A48 48 0 1 0 50 108A48 48 0 1 0 50 12Z', 0],
    ['#5a162a', 'M50 18A42 42 0 1 0 50 102A42 42 0 1 0 50 18Z', 0],
    ['#dcb878', 'M44 60L31 54L24 58M43 66L28 65L20 71M44 72L32 76L28 84', 3.6, true],
    ['#dcb878', 'M45 77C36 80 34 84 35 88', 5.5, true],
    ['#dcb878', 'M33 84C27 88 27 95 34 99C34 95 35 93 38 92C39 94 40 96 43 98C47 92 43 85 37 83Z', 0, true],
    ['#dcb878', 'M50 52C59 52 61 60 60 67C59 76 56 82 50 82C44 82 41 76 40 67C39 60 41 52 50 52Z', 0],
    ['#dcb878', 'M50 56C50 48 41 46 38 39C34 29 44 22 54 25C62 27 66 33 65 39', 8.5],
    ['#5a162a', 'M44 49L50 44M35 41L42 37M38 28L44 32M52 21L52 29M61 27L57 33', 2.2],
    ['#f4f5f7', 'M59 36C60 32 70 32 71 37C72 44 66 50 56 54C60 48 60 43 59 36Z', 0],
    ['#5a162a', 'M41 60H59M40.5 67H59.5M43 74H57', 2.2],
  ],
  /* Forge Noire : l'enclume, et le feu qui en sort */
  corons: [
    ['#f0641e', 'M50 4L96 30V90L50 116L4 90V30Z', 0],
    ['#17181f', 'M50 12L89 34V86L50 108L11 86V34Z', 0],
    ['#f0641e', 'M50 14C54 26 68 32 66 46C65 53 60 57 50 57C40 57 35 53 34 46C33 39 39 36 40 28C45 31 50 24 50 14Z', 0],
    ['#ffc53d', 'M51 33C53 40 58 43 57 49C56 54 53 57 50 57C46 57 43 54 43 49C43 44 49 41 51 33Z', 0],
    ['#e9edf2', 'M17 62H84C81 71 71 74 61 75V82L70 90V95H32V90L41 82V75C30 74 21 70 17 62Z', 0],
  ],
  /* La Foudre : l'éclair fend l'écu et en sort */
  beffroi: [
    ['#ffd91f', 'M50 114C22 100 8 80 8 50V16H92V50C92 80 78 100 50 114Z', 0],
    ['#2348c8', 'M50 106C28 94 15 76 15 50V23H85V50C85 76 72 94 50 106Z', 0],
    ['#0d1c5c', 'M50 106C72 94 85 76 85 50V23H64L46 58H62Z', 0],
    ['#2348c8', 'M69 5L21 68H45L33 115L82 48H58Z', 7],
    ['#ffd91f', 'M69 5L21 68H45L33 115L82 48H58Z', 0],
  ],
  /* Maelstrom : trois lames d'eau aspirées vers le centre */
  rivage: [
    ['#8fe3d6', 'M50 12A48 48 0 1 0 50 108A48 48 0 1 0 50 12Z', 0],
    ['#0a2f3d', 'M50 18A42 42 0 1 0 50 102A42 42 0 1 0 50 18Z', 0],
    ['#8fe3d6', 'LAMES', 0],
    ['#f4f5f7', 'M50 55A5 5 0 1 0 50 65A5 5 0 1 0 50 55Z', 0],
  ],
  /* Bastion : l'écu est la tour elle-même, créneaux en haut, porte fermée */
  granit: [
    ['#f4f5f7', 'M8 6H28V18H40V6H60V18H72V6H92V66C92 90 76 106 50 116C24 106 8 90 8 66Z', 4],
    ['#17264d', 'M8 6H28V18H40V6H60V18H72V6H92V66C92 90 76 106 50 116C24 106 8 90 8 66Z', 0],
    ['#c9cdd6', 'M15 13H21V25H47V13H53V25H79V13H85V66C85 86 72 99 50 108C28 99 15 86 15 66Z', 0],
    ['#9aa2b2', 'M50 25H79V13H85V66C85 86 72 99 50 108Z', 0],
    ['#17264d', 'M34 94V62C34 40 66 40 66 62V94L50 101Z', 0],
    ['#c9cdd6', 'M42 54V96M50 50V99M58 54V96M34 66H66M34 79H66', 2.6],
    ['#17264d', 'M22 36H31M22 48H27M22 60H27', 3.5, true],
  ],
  /* Grand Cerf : les bois dépassent de l'écu */
  sapins: [
    ['#f1ead8', 'M50 118L12 88V44H88V88Z', 0],
    ['#14532f', 'M50 109L19 84V51H81V84Z', 0],
    ['#0d3a20', 'M50 109L81 84V51H50Z', 0],
    ['#14532f', 'M45 62C34 54 24 44 25 8M27 34C18 32 11 26 9 14M33 48C36 38 38 30 36 18', 13, true],
    ['#f1ead8', 'M45 62C34 54 24 44 25 8M27 34C18 32 11 26 9 14M33 48C36 38 38 30 36 18', 6, true],
    ['#f1ead8', 'M50 56L61 62L74 60L64 71L58 92L50 100L42 92L36 71L26 60L39 62Z', 0],
    ['#14532f', 'M46 92L50 97L54 92L50 89Z', 0],
    ['#14532f', 'M41 73L46 77', 3.5, true],
  ],
};

/* Trois lames d'eau en spirale autour du centre (50, 60), pointues aux deux bouts. */
const LAME = { dehors: 38, dedans: 9, tour: 3.7, demi: 6.4, points: 22 };
function lames() {
  const bord = (depart, t, cote) => {
    const angle = depart + t * LAME.tour;
    const rayon = LAME.dehors + (LAME.dedans - LAME.dehors) * t + cote * LAME.demi * Math.sin(Math.PI * t) ** 0.8;
    return `${(50 + Math.cos(angle) * rayon).toFixed(1)} ${(60 + Math.sin(angle) * rayon).toFixed(1)}`;
  };
  const pas = Array.from({ length: LAME.points + 1 }, (_, i) => i / LAME.points);
  return [0, 1, 2]
    .map((k) => {
      const depart = (k * 2 * Math.PI) / 3;
      const aller = pas.map((t) => bord(depart, t, 1));
      const retour = [...pas].reverse().map((t) => bord(depart, t, -1));
      return `M${[...aller, ...retour].join('L')}Z`;
    })
    .join('');
}
for (const trait of BLASONS.rivage) if (trait[1] === 'LAMES') trait[1] = lames();

/* Blason du joueur et des clubs sans dessin : écu à ses couleurs, avec ses trois lettres. */
function ecuSimple({ shirt, mot }) {
  return [
    [mot, 'M50 116C22 104 8 84 8 54V14C30 14 42 11 50 5C58 11 70 14 92 14V54C92 84 78 104 50 116Z', 0],
    [shirt, 'M50 107C28 97 16 79 16 54V22C32 22 43 19 50 14C57 19 68 22 84 22V54C84 79 72 97 50 107Z', 0],
    [mot, 'M16 40H84V54C84 63 82 71 78 78H22C18 71 16 63 16 54Z', 0],
  ];
}

const dessinDe = (club) => BLASONS[club.id] || ecuSimple(club.kit);
const lettres = (club) => (BLASONS[club.id] ? '' : club.ab || '');

/* Sur un canvas : centré en (x, y), hauteur donnée. club : { id, kit, ab } */
export function peindreBlason(g, club, x, y, hauteur) {
  const k = hauteur / HAUTEUR;
  g.save();
  g.translate(x - (LARGEUR / 2) * k, y - hauteur / 2);
  g.scale(k, k);
  g.lineCap = g.lineJoin = 'round';
  for (const [couleur, trace, epaisseur, miroir] of dessinDe(club)) {
    const chemin = new Path2D(trace);
    for (const cote of miroir ? [1, -1] : [1]) {
      g.save();
      if (cote < 0) {
        g.translate(LARGEUR, 0);
        g.scale(-1, 1);
      }
      g.fillStyle = g.strokeStyle = couleur;
      g.lineWidth = epaisseur;
      if (epaisseur) g.stroke(chemin);
      else g.fill(chemin);
      g.restore();
    }
  }
  if (lettres(club)) {
    g.fillStyle = club.kit.shirt;
    g.font = '800 34px "Barlow Condensed","Arial Narrow",Arial,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(lettres(club), 50, 72);
  }
  g.restore();
}

/* Image prête pour une page. Gardée en mémoire : le même blason revient à chaque ligne d'un classement. */
const images = new Map();
export function imageBlason(club, taille = 24) {
  const cle = JSON.stringify([club.id, BLASONS[club.id] ? 0 : [club.kit.shirt, club.kit.mot, club.ab], taille]);
  if (!images.has(cle)) {
    const toile = document.createElement('canvas');
    const points = taille * Math.min(3, Math.ceil(window.devicePixelRatio || 1));
    toile.width = Math.round((points * LARGEUR) / HAUTEUR);
    toile.height = points;
    peindreBlason(toile.getContext('2d'), club, toile.width / 2, points / 2, points);
    images.set(cle, toile.toDataURL());
  }
  const largeur = Math.round((taille * LARGEUR) / HAUTEUR);
  return `<img class="bl" src="${images.get(cle)}" width="${largeur}" height="${taille}" alt="">`;
}
