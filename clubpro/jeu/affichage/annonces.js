/* Titres du match : but, mi-temps, coup franc. */
import { imageBlason } from '../blasons.js';
import { VUE } from '../reglages/camera.js';
import { $ } from '../partie/base.js';

const { BLASON_AVANT_MATCH } = VUE;
/* titre affiché : consigne gardée pour le titre suivant, durées restantes (s) du carton et du titre */
export const titre = { note: '', cardT: 0, bt: 0 };
/* seuls ces titres s'affichent en grand ; les autres arrivent en plein jeu et ne doivent pas le cacher */
const GRANDS = /^(BUT|Mi-temps|Fin|Penalty|Tirs au but)/;
/* club : son blason au-dessus du titre */
export function banner(a, b, t, club) {
  if (titre.note && /Coup franc|Penalty/.test(a)) {
    b = /^À vous/.test(b) ? b : titre.note; // la consigne passe avant le nom du fautif
    t = 2;
  }
  titre.note = '';
  $('ban').children[0].textContent = a;
  if (club) $('ban').children[0].insertAdjacentHTML('afterbegin', imageBlason(club, BLASON_AVANT_MATCH));
  $('ban').classList.toggle('grand', GRANDS.test(a));
  $('ban').children[1].textContent = b || '';
  $('ban').classList.add('on');
  titre.bt = t || 1.4;
}
