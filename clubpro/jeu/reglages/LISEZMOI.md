# Réglages du jeu

Tout ce qui s'ajuste est ici, un fichier par thème. On change une valeur, on recharge la page. Aucun calcul dans ces fichiers.

| Je veux changer… | Fichier | Bloc |
|---|---|---|
| Vitesse sans sprint, pointe, sprint qui dure | `vitesse.js` | `ENDURANCE.TROT`, `ALLURE` |
| Endurance, durée du sprint, fatigue | `vitesse.js` | `ENDURANCE` |
| Allure des bots | `vitesse.js` | `ALLURES_BOTS` |
| Ballon collé au pied, perte du ballon | `ballon.js` | `MAITRISE`, `POSSESSION` |
| Facile, Normal, Difficile | `niveaux.js` | `NIVEAUX` |
| Effet des notes du joueur | `niveaux.js` | `NOTES` |
| Épaule, protection, dribbles, retourné | `duels.js` | `DUELS`, `GESTES`, `ACROBATIES` |
| Jauge de tir, élan | `frappes.js` | `FRAPPES` |
| Intelligence et style des bots | `bots.js` | `EQUIPES.TW`, `EQUIPES.STYLE`, `VARIETE` |
| Appels de balle | `bots.js` | `APPEL` |
| Gardien | `gardien.js` | `GARDIEN` |
| Profils, effets de la taille et du poids | `joueurs.js` | `PROFILS.MV`, `GABARIT` |
| Terrain, coup d'envoi, championnat | `terrain.js` | `BASE`, `ARRETS`, `CHAMPIONNAT` |
| Caméras, secousses, flou | `camera.js` | `VUES`, `EFFORT`, `CADRES_MENU` |
| Lumière de jour, du soir, de nuit | `lumiere.js` | `HEURES` |
| Heure de chaque match | `lumiere.js` | `CALENDRIER` |
| Temps de chaque match, pluie, terrain mouillé | `meteo.js` | `CALENDRIER_METEO`, `SOLS`, `ASPECTS`, `PLUIE`, `GERBES` |
| Qualité d'image | `lumiere.js` | `QUALITES` |
| Tribunes, public, drapeaux, pelouse | `stade.js` | un bloc par sujet |
| Corps, bras, démarches, coiffures | `corps.js` | `CORPS_…` |
| Conseils, repères, zone bleue | `interface.js` | `AIDE`, `REPERES`, `ZONE` |
| Sons ; volume, aigus et écho de chaque choc | `son.js` | `SON`, `SON.CHOCS` |
| Scan du visage | `scan.js` | `SCAN_…` |

Ailleurs, car ce sont des fiches et non des réglages : clubs dans `../clubs.js`, stades dans `../stades.js`, plafonds des notes par profil dans `../career.js`.

Après un changement de règle du match : 100 matchs avant et après avec `outils/tests/bilan.js`.
