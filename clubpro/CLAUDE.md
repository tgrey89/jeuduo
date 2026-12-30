# Barre Rentrante (dossier clubpro) : règles de structure

À lire avec `../CLAUDE.md` (flux de travail) et `MEMOIRE.md` (fonctionnement du jeu).

## Choix techniques

- JavaScript en modules, sans étape de fabrication : GitHub Pages sert les fichiers tels quels. Pas de changement de langage.
- Python et Node ne servent que dans `outils/`. Le jeu n'en dépend jamais.
- Toute nouvelle bibliothèque se discute avant : poids, licence, version fixée.

## Qui fait quoi

| Partie | Peut utiliser | Ne doit jamais utiliser |
|---|---|---|
| Règles du match (`sim.js`, `match/`) | rien d'autre | écran, son, three.js, `Math.random`, stockage |
| Joueurs, stade, effets (`players.js`, `joueurs/`, `stadium.js`...) | three.js, leurs données | règles du match, menus |
| Son (`son.js`) | ses données | règles du match |
| Progression (`career.js`) | rien d'autre | écran, stockage |
| Réglages (`reglages/`) | rien d'autre | calcul, import |
| Visages (`scan/`) | son dossier, ses réglages | envoi d'image vers l'extérieur |
| Partie en cours (`partie/`, `commandes/`, `affichage/`, `menus/`) | tout ce qui précède | calcul d'une règle du match, `game.js` |
| Assemblage (`game.js`) | tout ce qui précède | tout ce qui peut aller dans un des dossiers ci-dessus |

Les dépendances vont dans un seul sens : aucun fichier n'importe `game.js`, et deux fichiers ne s'importent jamais en rond (contrôlé par `structure.mjs` ; `match/` et `joueurs/` restent à démêler).
Une valeur changée par plusieurs fichiers vit dans `partie/etat.js` (`etat.w`, le match en cours) ou `commandes/doigts.js` ; les autres se modifient seulement dans leur fichier.

## Où ranger

| Dossier | Contenu |
|---|---|
| racine | `index.html`, manifeste, icônes, documents ; rien d'autre |
| `jeu/` | tout le code du match ; `match/` pour les règles, `partie/` pour le déroulé, `commandes/` pour les doigts, le clavier et la manette, `affichage/` pour la scène, les caméras et l'écran de match, `menus/` pour les pages, `joueurs/` pour les corps et l'animation, `reglages/` pour toutes les valeurs à ajuster, `tiers/` pour les bibliothèques d'origine, jamais modifiées |
| `donnees/` | corps, mouvements, sons, textures, visages générés |
| `scan/` | scan du visage : son code et ses données, chargés seulement si on s'en sert ou pour les têtes |
| `outils/` | fabrication et contrôles, jamais chargés par le jeu |

## Écrire du code

- Un fichier a un seul sujet. Au-delà de 500 lignes, on se demande s'il faut le couper.
- Code nouveau : une instruction par ligne, 120 caractères au plus, fonctions de 60 lignes au plus.
- Noms en français et entiers (`vitesseBallon`, pas `vb`), sauf `x`, `y`, `z`, `t`, `dt`.
- Rien en dur : un nombre de réglage a un nom, une unité, un commentaire et sa place dans `jeu/reglages/` (jeu et graphismes). Le fichier qui s'en sert le lit en tête : `const { TROT } = ENDURANCE;`.
- Un commentaire dit pourquoi, pas ce que fait la ligne.
- L'ancien code serré se remet en forme quand on y touche, dans un commit à part, sans changer le jeu.

## Fichiers et données

- Une donnée fabriquée (`anims.json`, `players.json`...) ne se retouche pas à la main : on modifie le script de `outils/` et on relance.
- Toute donnée tierce a sa ligne dans `CREDITS.md` dans le même commit.
- Pas de source lourde, de copie de sauvegarde ni de fichier inutilisé : l'historique git suffit.
- Un script d'outil reçoit ses chemins en paramètres, jamais de chemin propre à une machine.
- Sauvegarde du joueur : on ajoute des champs avec une valeur par défaut, on n'en renomme pas.

## Livrer

0. `node outils/tests/verifier.mjs` doit finir par « TOUT EST BON » (`tout` avant une grosse livraison, `meme` après un rangement).
1. Un sujet par version. Déplacer du code et changer le jeu sont deux commits différents.
2. Un déplacement de code doit donner des empreintes identiques avant et après (`outils/tests/empreinte.js`, `empreinte_vue.mjs`).
3. Règle du match modifiée : 100 matchs avant, 100 après (`outils/tests/bilan.js`).
4. Affichage modifié : images regardées, en paysage et en portrait, hommes et femmes.
5. Version augmentée dans `jeu/version.js`, `MEMOIRE.md` complété, commit, accord de Thibaut, puis envoi.
