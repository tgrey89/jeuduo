# Outils de fabrication de Barre Rentrante

Le jeu n'a pas besoin de ce dossier pour tourner. Il sert à refaire les corps, les têtes, les mouvements et les contrôles.

Attention : sauf ceux marqués « Windows » plus bas, les scripts ont été écrits pour l'espace de travail de Claude (Linux). Les chemins commencent par `/home/claude/...` ou `/tmp/...` : à adapter avant de lancer. Les données sources ne sont pas ici, il faut les télécharger.

Depuis la v41, `sim.js` et `players.js` sont dans `jeu/`, et `players.json`, `anims.json`, `pas.json`, `sons.json` dans `donnees/`.

| Dossier | Rôle | Sources à récupérer |
|---|---|---|
| `corps/` | `bake5.py` (hommes) et `bake_f.py` (femmes) fabriquent `players.json` ; `cloth.py` simule le maillot ; `plis*.py`, `peau31.py` font les textures | MakeHuman (CC0) : maillage, cibles et proxys du paquet Python `anny` et du paquet npm `ara3d-data` |
| `relief/` | Relief de la tenue (`tex/kit_n.jpg`) : `node tests/vue.mjs relief/export.mjs <sortie>` sort le joueur du jeu ; `trame.py`, `tissu.py`, `tissu2.py` simulent maillot et short dans Blender ; `report.py` reporte le résultat dans le dépliage du jeu ; `compose.py` écrit l'image. Relief de la peau (`tex/skin_n.jpg`) : `python muscles.py joueur.json skin_a.jpg sortie.jpg`. Mode d'emploi en tête de chaque script | Blender 4, Python avec numpy et opencv ; aucune donnée tierce |
| `corps/` | `retarget.py`, `foulee.py`, `gestes.py` font `anims.json` ; `mm2.py` faisait `pas.json` jusqu'à la v41 | Captures CMU au format BVH : dépôt GitHub `una-dinosauria/cmu-mocap` |
| `corps/` | `football.py` (Windows) ajoute les gestes à `anims.json` : `python -I football.py <dossier animations> <anims.json d'origine> <sortie>`, avec `players.json` à côté du fichier d'origine | Dépôt GitHub `google-research/football`, dossier `third_party/gfootball_engine/data/media/animations` |
| `corps/` | `courses.py` (Windows) fait `pas.json` : `python -I courses.py <dossier animations> <players.json> <pas.json de la v41> <sortie>` | Même dépôt `google-research/football` ; `pas.json` de la v41 : dans l'historique git |
| `corps/` | `main.py` fait `main.json` : `python -I main.py <dossier MakeHuman> <main.json>` | MakeHuman (CC0) : `base.obj`, `default.mhskel`, `default_weights.mhw` |
| `tete/` | `biais_scan.py` ajoute à `scan/carte2.json` le biais du repère selon l’angle ; `modele.py` puis `simp.mjs` font `scan/tete.json` ; `fond.py` fait `fond.jpg` et `zones.png` ; `corr.py` fait `carte2.json` ; `cuire.py` faisait `visages/` jusqu'en v100 ; depuis, `node tests/vue.mjs tete/cuire.mjs <sortie> tete/bots.json` les fait avec le scan du jeu (images SFHQ servies par le jeu, hors dépôt) | ICT-FaceKit (MIT) ; images générées SFHQ (MIT) |
| `logo/` | `logo.svg` et `icone.svg` : originaux du logo et des trois icônes PNG | Barlow Condensed (OFL) |
| `son/` | `fabriquer.py` (Windows ou Linux) fait `sons.json` : `python -I fabriquer.py <dossier des sources> <sons.json> [--telecharger] [--mp3 <dossier>]` ; ensuite, mettre la taille du fichier dans `POIDS` (`jeu/chargement.js`) et lancer `tests/sons.mjs` | `sources.json` : adresse, auteur, licence et empreinte de chaque enregistrement ; `--telecharger` les récupère |
| `tests/` | `srv.py` sert le jeu en local ; `touch.py` contrôle les commandes ; `matchmm.py` et `pas.py` contrôlent les déplacements ; `profils.py` les visages ; `fin2.js`, `duel2.js`, `dehors.js`... simulent des matchs avec `sim.js` seul | Playwright et Chrome, Node.js |
| `tests/` | Windows, rien à installer : `node vue.mjs <contrôle> <dossier de sortie>` ouvre le jeu dans Chrome ; contrôles `clips.mjs`, `gestes.mjs`, `fluide.mjs`, `reperes.mjs` (mini-carte, point du ballon, Pause et Caméra au deuxième doigt), `jauge.mjs` (jauge de tir et match entier), `appel.js` (sous node : réponse aux appels), `aide.mjs` (conseils du premier match), `envoi.js` (sous node seul : places au coup d'envoi), `ralenti.mjs`, `courses.mjs`, `profils.mjs`, `corps.mjs`, `mains.mjs`, `attentes.mjs`, `coiffures.mjs`, `balance.mjs`, `tetes.mjs`, `scan.mjs` (ajouter `video` pour une tête filmée), `saisie.mjs` (photos, vidéo et caméra simulée), `coequipier.mjs` (ami scanné : taille, poids, match), `fidelite.mjs` (écart en mm avec une tête de forme connue), `ecarte.mjs` (corps entier bras et jambes écartés), `mensurations.mjs` (tours du corps en cm), `touches.mjs` (lignes de touche visibles en vertical), `croise.mjs` (jambes croisées pendant un match), `effort.mjs` (sprint, fatigue, vue du gardien, coup franc), `tir.mjs`, `ordre.mjs`, `fichiers.mjs`, `sons.mjs`, `accueil.mjs`, `toit.mjs`, `public.mjs`, `pilosite.mjs` ; `node bilan.js <sim.js> <graine début> <graine fin>` compte les faits de match ; `empreinte.js` et `empreinte_vue.mjs` prouvent qu'un rangement n'a rien changé | Chrome, Node.js |

Avant chaque livraison : `node outils/tests/verifier.mjs` lance les contrôles qui rendent un verdict et sort en code 1 au moindre raté. `tout` ajoute les longs, `meme` compare les matchs à ceux du dernier commit (rangement de code), `seul=nom,nom` en choisit quelques-uns. Les autres contrôles donnent des images ou des chiffres à juger.

Python : `numpy scipy pillow trimesh embreex playwright`. Node : `meshoptimizer`, `three@0.170`.

`moi.jpg`, cité par quelques scripts, est une photo personnelle : elle n'est pas dans ce dossier et ne doit jamais y être ajoutée.
