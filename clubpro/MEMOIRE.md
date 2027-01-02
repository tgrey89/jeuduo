# Barre Rentrante (dossier `clubpro`) — mémoire du jeu

Nom adopté en v49 ; le dossier, l’adresse et la sauvegarde (`clubpro`) gardent l’ancien nom.

Match de football 3D à 8 contre 8 : on contrôle un seul joueur, les
autres sont des bots. Cible : iPhone, au pouce, en vertical ou en
paysage ; clavier ou manette sur PC.

- **Version** : `Barre Rentrante, version 75`, en haut du chargement et de l’accueil, et en tête des mesures copiées.
  À incrémenter à chaque livraison (`jeu/version.js`).
- **Adresse** : `…/jeuduo/clubpro/`
- **Indépendant** de DUO et de Callaghan : aucun fichier partagé.

## Fichiers

Le code est dans `jeu/`, les données dans `donnees/`, le scan du visage dans `scan/`.
À la racine : la page, ses icônes et les documents seulement.

| Fichier | Rôle |
|---|---|
| `index.html` | écrans, réglages, aide |
| `sim.js` | simulation du match, sans affichage, à 120 pas par seconde (`globalThis.SIM`) ; se teste seule sous node |
| `game.js` | assemblage : branche les menus, charge les données, lance la boucle, `window.__g` pour les contrôles |
| `partie/` | `etat.js` (ce qui est partagé : `etat.w` le match, `etat.phase`...), `deroule.js` (début, pause, fin), `image.js` (`tick`), `evenements.js`, `ralenti.js`, `effectif.js` (figures), `tenues.js`, `lieu_match.js`, `sauvegarde.js` (`C`), `mesures.js` |
| `commandes/` | `joystick.js`, `ordres.js` (PASSE, PROF., CENTRE, TIR, SPRINT), `visee.js`, `gestes.js`, `clavier.js` (et manette), `boutons.js` (places), `doigts.js` (ce qui est tenu) |
| `affichage/` | `scene.js`, `camera.js`, `pose.js`, `tableau.js` (score, repères, jauges), `annonces.js`, `accueil.js`, `qualite.js`, `adaptation.js` (qualité automatique) |
| `menus/` | `menu.js` (pages, réglages, « Mon joueur »), `club.js`, `tactique.js`, `competitions.js` |
| `equipe.js` | équipe autour du joueur sur l'accueil |
| `zone.js` | zone conseillée au sol ; la place est calculée par `match/zone.js` |
| `effort.js` | balancement de caméra, flou de sprint et de fatigue |
| `match/` | le détail de la simulation : ballon, passes, tirs, duels, bots, gardien, arrêts de jeu... |
| `players.js`, `joueurs/` | joueurs 3D : entrée, puis corps, mains (`doigts.js`), visage, tenue, animation (`figure.js`) |
| `players.json`, `anims.json`, `pas.json` | données des corps et des mouvements |
| `stadium.js`, `decor.js` | terrain, buts, panneaux, changement de stade (`recevoir`) ; mâts |
| `stades.js`, `lieu.js` | un plan par club, données seules ; où se joue le match |
| `tribunes.js`, `virages.js`, `toits.js` | tribunes droites ; stades en anneau ; toits et murs du fond |
| `public.js`, `ferveur.js`, `horizon.js` | spectateurs ; bâches, drapeaux et grand voile ; ciel et silhouettes |
| `post.js` | effets d'image |
| `pelouse.js`, `pelouse_carte.js`, `atelier.js` | pelouse, lignes et brins ; carte unique du terrain (clarté, fatigue, terre) ; toile et hasard communs aux décors |
| `career.js` | progression du joueur, coupe (enregistré sur l'appareil) |
| `clubs.js`, `blasons.js` | les sept clubs adverses (nom, devise, tenues, joueurs, vedette, style) ; dessin des blasons |
| `match/gabarit.js`, `ecran_gabarit.js`, `partie/tailles.js` | taille et poids : effets sur les qualités, tirage des autres joueurs ; réglage dans « Mon joueur » ; réglage des amis scannés |
| `fiche.js` | fiche du joueur : qualités, physique, exploits |
| `joueurs/memoire_tetes.js` | jette les têtes que plus personne ne porte |
| `championnat.js`, `ecran_championnat.js` | championnat : règles et classement ; écran |
| `son.js`, `sons.json` | sons |
| `scan/` | visage du joueur à partir d'une vidéo ou d'une photo ; tout se calcule sur l'appareil, aucune image n'est envoyée |
| `CREDITS.md` | origine et licences des modèles, mouvements et sons |

## À savoir

- three.js r170 est chargé depuis jsdelivr et les polices depuis Google
  Fonts : il faut du réseau. MediaPipe est dans `scan/`.
- Trois niveaux de rendu dans Réglages : Réaliste, Standard, Léger. Sur
  téléphone, le jeu repasse seul en Standard s'il rame.
- Les données `.json` sont produites hors dépôt (scripts de fabrication
  et sources lourdes non versionnés ici, GitHub Pages sert tout le dépôt).
- Pas encore de mode en ligne : prévu plus tard.
- Jamais essayé sur un vrai iPhone par l'outil qui l'a écrit : les
  retours de Thibaut (captures, mesures) font foi.
- Réglages des bots : table `TW` de `sim.js`, déclinée par équipe (`w.tw`)
  selon le style du club (`STYLE`) ; niveau du club dans `career.js` (`r`).
- Têtes, chute, relevé et joie viennent de captures CMU, déclenchés par
  l'état du joueur dans `pose()` (`game.js`), donc valables au ralenti.
  Tacle, gardien, volée, retourné : voir v40.
- Tir dosé à la durée d'appui ; au-delà de 74 % de la jauge, risque de
  dévisser (`dev` dans `shotPlan`). Double appui : TIR ras de terre,
  PASSE levée, PROF. lobée ; le second appui dose.
- Systèmes de jeu dans `SYS` (`sim.js`), consignes dans `STYLE`, le tout
  changé en match par `SIM.tactique`.
- Annonceurs des panneaux : noms inventés, liste dans `game.js`.
- Corps refabriqués (athlètes) ; `tex/kit_n.jpg` : rouge et vert = pente
  des plis, bleu = creux. Le bleu n'est PAS la composante z.
- Élan (`elan`, `stepElan` dans `sim.js`) : visible et identique pour les
  deux équipes, jamais d'aide cachée. Défis et championnat : `career.js`.
- Entente : `C.ent`, par poste de coéquipier, enregistrée sur l'appareil.
- Contacts : `corpsBallon`, `devie`, `montants` (`sim.js`). Le ballon ne
  change de direction qu'au point touché (au plus près du pied ou du
  corps), jamais à distance. Joueurs : `contact` amortit sur plusieurs
  images, `epais` donne l'épaisseur du corps selon l'angle.
- `hold` et `h2` (réglages `TW`) : temps de contrôle des bots. Trop bas,
  ils relâchent le ballon avant qu'on puisse venir au duel.
- Carrure, manches et bras : `carrure` et `modeler` dans `players.js`,
  appliqués au chargement ; `players.bin` n'a pas changé.
- Bas du corps : `jambes` (short, cuisses, mollets) et `chausser`
  (chaussettes et crampons construits par sections) dans `players.js`.
  `miroir` : la main gauche est la copie de la droite.
- Avant de livrer un changement de joueur, le regarder EN ENTIER, de face,
  de profil et de dos, à l'arrêt et en course, pieds et mains compris.
- Muscles des jambes : tables `TOUR` (rayons) et `MUSC` (reliefs : angle,
  hauteur, largeurs, épaisseur en mètres) dans `players.js`. Cuisse,
  genou, chaussette et short se calent tous sur `forme`.
- Passe en retrait : `w.retro` et `retrait` dans `sim.js` ; le gardien la joue au pied.
- `paume` (`players.js`) oriente les mains ; à rappeler après un `arms` tenu longtemps.
- Garde du gardien : bloc `G` de `Figure.update` ; gants : option `gant`.
- `checkBall` : un ballon déjà derrière la ligne (arrière du poteau) doit être compté, sinon le match ne finit jamais.
- IA (`sim.js`, « Lecture du jeu ») : `suite` (coup d'après), `marquage` (menaces classées, un défenseur par menace), `tiersHomme`, prise à deux et pressing qui cache la passe dans `defend`, `lecture`/`biais`/`part` (adaptation au côté préféré et au style du joueur humain).
- Réglages `TW` appris par des matchs contre l'ancienne IA. Toute retouche se compare sur 100 matchs au moins, en regardant les occasions (xG), pas seulement les buts.
- Les bots conduisent le ballon avec `closeControl`, comme l'humain ; l'ancien `dribble` les faisait sortir du terrain.
- Caméras (`camera` dans `game.js`) : le joueur doit rester cadré aux quatre coins, en vertical et en horizontal ; vérifier la position des pieds à l'écran près de chaque ligne.
## v37 : visages réalistes
- scan/tete.js : tête ICT-FaceKit (MIT) ajustée aux points de la photo (perspective, 40 variations d'identité, expressions), peau dépliée, barbe, yeux, cils. Tout est calculé sur l'appareil. Fiches `m:2` dans clubpro-visages ; les anciennes restent lisibles.
- cheveux.js : mèches (lames portant des brins) pour toutes les coupes sauf afro et rasé.
- visages/ : huit visages générés (SFHQ, MIT) pour les autres joueurs, sans vraie personne. Ne jamais ajouter la photo d'un joueur au dépôt.
## v38 : déplacements capturés et profils
- mm.js + pas.json : motion matching sur 300 s de captures CMU (départs, freinages, virages, arrière, pas chassés) et les foulées construites ; branché dans Figure.update (poids `wm`). Base remplacée en v42.
- scan/stock.js : visages gardés dans IndexedDB (12 au plus), chacun avec nom, numéro et rôle (moi, avec moi, contre moi, au repos) ; ils remplacent les bots au match suivant.
## v39 : femmes et coiffures
- players.json : gabarit `f` (MakeHuman, CC0) en trois tailles ; `taille()` affine la silhouette. Fiches : `sexe` m ou f.
- cheveux.js : `STYLES` (courts), `LONGS` (longs, queue, chignon, natte, dreads...), noms dans `COUPES_NOMS`. Les longs suivent le crâne et le dos, et se balancent (`ba`).
- visages/ : 16 visages générés, 8 hommes puis 8 femmes ; réglage « Autres joueurs » (C.mix).
## v40 : gardien et gestes
- anims.json : 19 clips de Gameplay Football (domaine public) ajoutés aux 21 anciens, inchangés. Fabriqués par `outils/corps/football.py`.
- Gardien : `gclip` (game.js) choisit le clip, `plongeon` (players.js) le joue et amène les gants où le calcul du match les place. La difficulté ne dépend donc pas du clip.
- Retourné et tête plongeante : table `ACRO` et `acrobatie` (sim.js), déclenchés seuls avec TIR ou par les bots. `p.acro` bloque les autres actions jusqu'au relevé.
- Tacle suivi du relevé, chute vers l'avant en course (`chute2`), contrôle de la poitrine, volée.
- Ralenti : 42 valeurs par joueur et par image ; toute pose nouvelle doit y être enregistrée.
- Avant-bras gauche troué bras levé : `geoTete` prenait une partie du bras pour la tête, car leurs zones de texture se touchent. Le tri tient compte de la place du sommet.
- 104 matchs avant et après : buts 0,94 puis 1,07 ; tirs 6,37 puis 6,34 ; arrêts 2,07 puis 2,10 ; retournés 0,19 et têtes plongeantes 0,09 par match.
## v41 : rangement
- Racine vidée : code dans `jeu/`, données dans `donnees/`. Les icônes et le manifeste restent à la racine : l'écran d'accueil du téléphone et la page de choix du dépôt les y cherchent.
- Le jeu n'a pas changé. `sim.js` et `players.js` ne sont plus que des entrées ; leur contenu est dans `match/` et `joueurs/`. Ci-dessus, « dans `sim.js` » ou « dans `players.js` » se lit : dans ces dossiers.
- Mise en forme : Prettier 3 avec `.prettierrc.json`. Règles d'écriture : `CLAUDE.md`.
- Preuve : `outils/tests/empreinte.js` (40 matchs) et `empreinte_vue.mjs` (os, corps, caméra, textes) donnent les mêmes valeurs qu'en v40. À relancer à chaque rangement.
- `import` : une variable partagée se modifie seulement dans son fichier (exemple : `suisBallon` dans `match/deplacement.js`).
- Reste à ranger : la fonction `update` de `joueurs/figure.js`, `index.html`.

## v42 : courses, tir et ordres
- `pas.json` refait par `outils/corps/courses.py` : pas de Gameplay Football (domaine public) pour courir, freiner, tourner ; captures CMU gardées seulement à petite vitesse. Course arrière = trot joué à l'envers.
- `joueurs/allures.js` : une façon de courir par profil (`PROFILS`), puis un écart propre à chaque joueur (`ECART`). Purement visuel : la vitesse réelle ne change pas.
- `plant` (`figure.js`) : un pied ne se fixe au sol que s'il a ralenti ; avant, il s'accrochait en plein élan.
- TIR : `ballonPour` (`match/possession.js`) dit si le ballon est à nous, même libre. Sinon le bouton passe en défense et aucune frappe ne part.
- Ordre donné avant de recevoir : `enAttente` et `AVANCE` (`match/frappes.js`). Gardé 6 s au plus ; un autre bouton le remplace, GESTE ou ÉPAULE l'annule, un adversaire qui touche le ballon aussi.
- Contrôles : `tir.mjs`, `ordre.mjs`, `courses.mjs`, `profils.mjs`, `fichiers.mjs`. 104 matchs de bots : mêmes résultats qu'en v40.
- Limite : les pieds glissent encore un peu, surtout en pas chassés.

## v43 : corps et maillots
- Recherche de corps de footballeurs libres (décembre 2026) : rien de mieux trouvé. Les modèles habillés sont payants ou sans licence claire. On garde MakeHuman (CC0).
- `joueurs/maillot.js` : bas du maillot refait au chargement. `trame` lit la place de chaque sommet sur le gabarit `a_s`, dont le tissu est sain ; `ourler` l'applique aux autres. Corrige la fente sur les côtés et le pli derrière chez les femmes.
- Tissu : ombres des plis réduites de moitié (`matieres.js`, `normalScale` dans `figure.js`), l'ancien rendu faisait mouillé.
- Tailles : 0,97 à 1,03 selon le joueur (avant : 0,985 à 1,02). Le joueur contrôlé reste à 1.
- Contrôle : `corps.mjs`, un joueur par ligne sous cinq angles.

## v44 : mains et poses à l'arrêt
- `mains.js` : les doigts étaient pliés deux fois (modèle, puis chargement) ; repliage réduit.
- `joueurs/attentes.js` : six façons de se tenir debout, tirées au hasard et changées toutes les 3,5 à 9 s. Seulement visuel.
- `figure.js` : `FLECHI` (joueurs de champ moins accroupis que le gardien près du ballon), `semelle` (la semelle la plus basse touche l'herbe), `REPLACE` (petit pas quand un pied est loin de sa place).
- `maillot.js`, `RENTRE` : le haut du short, caché par le maillot, est rentré ; il ressortait en noir quand une joueuse se penchait.
- Contrôles : `mains.mjs`, `attentes.mjs`.

## v45 : cheveux
- `cheveux.js`, `longues` : racines réparties le long de la raie ; au sommet, les mèches partent sur le côté ; segments courts près de la racine, qui épousent le crâne (avant, ils passaient dessous et le crâne se voyait).
- Racines prises n'importe où dans un triangle, plus seulement au centre : le bord du front ne fait plus de dents. Petits cheveux du bord aussi pour les autres joueurs vus de près, couchés dans le sens du coiffage.
- `matieres.js` : la peau à l'ombre (crâne sous les cheveux) ne brille plus.
- Les cheveux bougent avec le joueur : ressort `this.ba` (`figure.js`), poussé par la vitesse, les virages et la foulée (gauche-droite). Part de chaque mèche : `bal` (`cheveux.js`), `souple` pour les coupes courtes ; dégradé, brosse, afro et rasé restent fixes.
- Contrôles : `coiffures.mjs` (codes de coupe, visage), `balance.mjs` (cheveux en course).

## v46 : appuis et profils de course
- `figure.js`, `DEVIE` : le bassin tourne vers la direction réelle quand la capture va ailleurs ; le buste compense.
- `mm.js` : un extrait ne revient plus en arrière sur lui-même (le joueur se figeait accroupi et glissait en pas chassés) ; à allure régulière, `STABLE` et `STABLE_COTE` font préférer les foulées répétables.
- Pas chassés à 2,8 m/s : écart entre pied posé et capture (9e décile) de 36 à 7 cm ; à 1,6 m/s, de 28-38 à 13-25 cm.
- `allures.js`, `RELIEF` : différences entre profils multipliées par 1,6, pour se voir à la caméra du match.
- Limite : de côté à plus de 3,4 m/s sans tourner, encore 27 à 32 cm (rare : le joueur se tourne en général).

## v47 : visages et cheveux sans trous
- Cause des trous : l'implantation était lue sur l'image dépliée du crâne, qui a des coutures (derrière l'oreille, sur le côté), et suivait trop la photo (encoches de l'afro, cheveux sur la joue).
- `scan/implantation.js` : contour tracé sur la tête en 3D (`CONTOUR`, homme et femme), symétrique ; la photo ne règle que la hauteur du front et des golfes, dans des limites. `conflits` repeint les cases du crâne qui montraient l'intérieur de la bouche.
- `scan/teint.js` : retire les taches de lumière de la photo, raccorde visage et crâne, refait l'ombre de barbe des hommes, éclaircit les cernes. Appliqué au chargement : les visages déjà scannés en profitent.
- `scan/exposition.js` : le blanc des yeux sert de repère de lumière ; une photo sombre ou jaune ne fonce plus la peau. Appliqué au scan : un ancien visage doit être rescanné.
- `cheveux.js` : afro en touffes frisées (`frise`), tresses jusqu'à la nuque, mèches du bord en pointe ; couleurs moins vives (`POIL`, `joueurs/tete.js`).
- Contrôles : `tetes.mjs` (les 16 têtes tout autour), `scan.mjs` (scan complet de visages générés, deux mauvaises lumières).
- Préparation des 16 têtes au démarrage : 0,55 s puis 1,1 s sur PC ; fluidité inchangée.

## v48 : dégradés et coupes de footballeurs

- `jeu/coupes.js` : `FONDUS` (hauteurs du fondu de chaque coupe, `raie` pour la raie rasée), `MODERNES` (Dégradé, Crop, Volume, Raie rasée, Bouclé, Vanilles, Crête douce), `COUPE_JOUEUR` (coupe portée par chaque visage du jeu).
- Dégradé : `fondre` (`scan/implantation.js`) peint le passage de la peau aux cheveux sur le crâne ; dans cette zone, les mèches de `cheveux.js` sont plus fines, plus courtes et plus claires. Des mèches normales y faisaient des points noirs.
- Nouvelles coupes longues : Queue haute et Bouclés, dans `LONGS`.
- Contrôles : `tetes.mjs` (tour complet, de près et de loin), 34 boutons de coiffure sans débordement, fluidité sur PC égale à la v47 (16,1 à 16,2 ms), préparation des visages 1141 ms contre 1094 en v47. Règles du match non touchées, bilan non relancé.

## v49 : nom, logo et écran de chargement

- Nom « Barre Rentrante », choisi sans chiffre car le jeu passera en 11 contre 11. Aucune application de ce nom trouvée sur l'App Store et Google Play le 29/12/2026 ; marques déposées (INPI) non vérifiées.
- Logo : le nom dans le but, la barre plie sous le ballon. Sources dans `outils/logo/`, tracés repris dans `index.html` (`lgCadre`, `lgNom`, `lgBal`).
- `jeu/chargement.js` : la barre du but se remplit selon les octets lus (`POIDS`, taille de chaque gros fichier). Si une donnée change de taille, corriger `POIDS` : `accueil.mjs` signale un écart de plus de 5 %.
- Les sons se chargent en même temps que le reste ; le jeu s'ouvre au plus 15 s après s'ils traînent. Panne : message et bouton « Recharger ».
- Contrôle : `accueil.mjs` (chargement lent, ballon, accueil, panne, portrait et paysage).

## v50 : sons libres

- 58 sons tirés de 34 enregistrements CC0 et CC BY (Freesound par FSD50K, Wikimedia Commons) ; plus aucun son GPL. Liste dans `CREDITS.md` et `outils/son/sources.json`, fabrication par `outils/son/fabriquer.py`.
- `son.js` : on demande une famille (`tir`, `passe`, `pas`, `ooh`, `but`...), la variante est tirée au sort, jamais deux fois de suite la même. `manque(ecart)` : le public réagit selon la distance du tir au but ; `corner()` : claquements sur nos corners. Plafond de sortie contre la saturation.
- Points faibles probables : `chant6` (notes inventées), `filet` (herbes froissées, aucun filet libre trouvé), `chant3` et `chant5` (montés), `poteau`. Écoute humaine à faire, sur iPhone aussi.
- Contrôle : `sons.mjs` (décodage, noms demandés, niveaux, raccords).

## v51 : passes moins claquées

- Les passes de la v50 avaient environ 40 % de leur énergie au-dessus de 1000 Hz (4 % en v48) et une attaque deux fois plus sèche. `choc` (`outils/son/fabriquer.py`) reçoit `montee` et `bas` ; passes, tirs, rebonds et gants adoucis. Passes : centre vers 250 Hz, contre 500 à 900 en v50.
- Repère : au-delà de 10 % d'énergie au-dessus de 1000 Hz, un coup de ballon claque comme une gifle.

## v52 : toit et caméra tactique

- `stadium.degager(camera)` : quand la caméra passe au-dessus d'un toit, ce toit, son mur et ses poteaux s'effacent (`stadium.toits`). Avant, le toit cachait le joueur près de son but.
- Contrôle : `toit.mjs` (rayon de la caméra au joueur, deux sens de jeu, portrait et paysage).
- Fluidité à remesurer, machine occupée ce jour-là.

## v53 : visages du public

- `crowdAtlas` (`joueurs/gradins.js`) rend deux planches : l'image et le masque du tissu. Le shader du public (`stadium.js`) ne recolore que le tissu ; avant, tout ce qui était sous une hauteur donnée prenait la couleur du manteau, visage compris.
- Contrôle : `public.mjs` (de près, de côté, de loin). Fluidité en portrait : 17,4 ms contre 17,0 en v52, machine partagée.

## v54 : corpulence, barbes, couleur des cheveux scannés

- Fiche d'un visage : nouveaux champs `poids`, `rondeur` (-1 à 1), `barbe` (clé de `BARBES`), `btk` et `barbeTeinte` (couleur). Absents d'un ancien visage : 0, 0, « auto ».
- `joueurs/corpulence.js` : `gabarit` crée un corps « a_s@3 » à partir du corps de base, `epaissir` déplace les sommets et recalcule les normales, `arrondir` gonfle joues, mâchoire, menton et cou. Seul l'affichage change : les duels ne tiennent pas compte du poids.
- `scan/barbe.js` : zones (moustache, menton, joues) sur la tête de référence, lecture de la barbe de la photo, rasage de l'image, ombre peinte. `joueurs/pilosite.js` : poils en relief, avec les mèches des cheveux ; ils suivent le sourire.
- Les bots gardent leur barbe d'image (`barbe: 'photo'`).
- `racinesLues` (`scan/visage.js`) : remonte le front jusqu'aux cheveux ; avant, un front haut donnait une couleur entre peau et cheveux, donc des cheveux roux. Lu au scan : un ancien visage doit être rescanné, ou sa couleur choisie à la main.
- Piège : `sBar` était déjà le nom de la barre de progression du scan ; vérifier les noms en double dans `index.html`.
- Contrôle : `pilosite.mjs` ; essai fait aussi sur deux vraies photos, hors du dépôt.
- Mémoire (tas JavaScript, portrait) : 191 Mo en match contre 186 en v53, stable sur trois matchs et en changeant barbe et poids en boucle. Fluidité à remesurer, machine saturée ce jour-là.

## v55 : repères à l'écran et bugs du joueur testeur

- `jeu/reperes.js` : mini-carte et point du ballon. Mini-carte sous le score, réglage `mini` (`d` discrète, `n` grande, `0` masquée), couleurs des maillots portés (`couleurCarte`), presque effacée quand votre joueur ou le ballon passe dessous.
- Point du ballon, réglage `repere` : rond vert si `SIM.ballonPour(w, 0)`, losange rouge sinon (forme différente pour les daltoniens). En caméra joueur il flotte sur le ballon ; dans toutes les caméras il se colle au bord, avec une pointe, quand le ballon sort de l'image. Caché quand vous avez le ballon.
- Piège : le navigateur n'envoie pas de `click` pour un deuxième doigt pendant que le premier tient le joystick. Pause et Caméra passent par `auDoigt` (`pointerdown`).
- Piège : refaire des boutons dans un `onchange` de champ fait perdre l'appui qui a quitté le champ (Mon club).
- Caméra tactique : `recul` garde le joueur au-dessus des boutons, gardien compris. Caméra joueur : `dos` recule et monte quand le ballon est derrière.
- Titres : seuls ceux de `GRANDS` s'affichent en grand. Boutons plus transparents pour un penalty ou un coup franc avec mur, en paysage. But sans tireur connu : dernier joueur à l'avoir touché, ou « Contre son camp ».
- Contrôle : `reperes.mjs`.

## v56 : aide au premier match

- `jeu/aide.js` : `CONSEILS`, un par commande, affiché quand la situation s'y prête (`quand`), sans arrêter le jeu. Le bouton concerné s'allume ; l'appui dans la bonne situation valide le conseil (`COMPRIS`), sinon il revient une fois (`RAPPELS`).
- Sauvegarde : `aide` (oui par défaut) et `vus` (conseils déjà donnés). Réglages, « Conseils pendant le match » : Oui remet `vus` à zéro.
- La liste des commandes s'ouvre aussi depuis la pause (copie de `#cmd`).
- Contrôle : `aide.mjs`.

## v57 : coup d'envoi

- Avant, les deux attaquants étaient à 0,83 m l'un de l'autre à 3 coups d'envoi sur 4 : le partenaire du tireur était placé du côté de l'autre attaquant, puis chassé du rond central.
- Il se place maintenant de son côté et reste dans le rond (`restart.partenaire`) ; les autres s'écartent d'au moins 5 m (`ecarteEnvoi`, `match/arrets.js`).
- Contrôle : `envoi.js`, 175 positions (tous les systèmes, tous les postes). 100 matchs : 109 buts et 658 tirs, contre 108 et 631 en v56.

## v58 : bots, appels, jauge

- `match/variete.js` : tempérament par profil, humeur de l'équipe (change toutes les 15 à 30 s), ballons levés, gestes, erreurs humaines (contrôle, passe, regard, marquage). Réglages dans `TW` et `STYLE` (`equipes.js`). Tout le hasard vient de `w.rnd`.
- `match/appel.js` : réponse à APPEL et APPEL PROF. Le porteur se décale, attend que le couloir s'ouvre, vise la course demandée au joystick ; une passe en arrière lui coûte. `w.appel.sourd` : il n'a pas entendu, le jeu affiche « PAS ENTENDU ».
- Ballon tenu : au contact, l'adversaire doit rester à portée 0,40 / 0,28 / 0,16 s selon le niveau (`SURSIS`, `possession.js`), plus 0,4 s pendant la jauge (`inp.appui`, une seconde au plus). Perte pendant l'appui : « BALLON PRIS ».
- Mesures, 100 matchs de bots en Normal : 247 buts contre 109, 933 tirs contre 658. Appels servis : 51 % contre 21 %, vers l'arrière 19 % contre 42 %. Tirs armés qui partent en Normal : 78 % contre 69 %.
- Piège : `game.js` range aussi des valeurs dans `w` (`serie`, `feux`, `retroDit`) ; vérifier avant de créer un champ du même nom.
- Contrôles : `appel.js` (node), `jauge.mjs` (jauge et match entier).
- Reste faible (en v58) : appel en courant vers l'avant (servi 37 %) ; le tacle debout réussit trop (87 %) et le glissé trop peu ; l'anneau de cible ignore la jauge ; la tête ignore le joystick.

## v59 : boutons resserrés

- `BD` (`game.js`) : 5 à 8 px entre deux boutons voisins au lieu de 24, fond et bords plus transparents, ombre sous le texte pour rester lisible sur la pelouse. Une place réglée à la main par le joueur (`C.btn`) n'est pas touchée.

## v60 : visage scanné plus fidèle, cou

- Tri (`scan/tri.js`) : une image nette par angle, 7 angles au plus (face, 15, 29 et 45° de chaque côté), recadrée autour de la tête dans l'image d'origine (`plein`, `saisie.js`).
- Forme (`reconstruire`, `scan/tete.js` ; `scan/multivues.js`) : 5 vues à moins de 36°. Le repère du visage se trompe selon l'angle (0,5 mm de face, 6 mm à 45°) : ce biais, mesuré sur des têtes de forme connue, est dans `carte2.json` (`angles`, `biaisA`, `confA`), fabriqué par `outils/tete/biais_scan.py` à partir de `fidelite.mjs biais`. Têtes impaires pour mesurer le biais, paires pour juger.
- Mesuré sur 8 têtes générées (`fidelite.mjs`) : écart moyen 2,1 à 2,3 mm avant, 1,2 à 1,4 mm après. Sur une seule photo : un peu mieux, 1,6 vers 1,4 mm. Pas mesurable sur un vrai visage.
- Essayé et abandonné : suivre le grain de la peau d'une image à l'autre pour en tirer le relief. Même en partant de la bonne forme, il la déplaçait de 2 mm, en 10 s de calcul.
- Peau (`scan/peau_vues.js`) : lumière égalisée entre les vues, détail pris dans la meilleure image, teintes larges mélangées. `teint.js` ne fait plus de halo clair au bord de la barbe. Un nouveau scan part d'une peau un peu plus claire (`CLAIR_SCAN`).
- Fiche : `forme.l` (écarts des 468 points) remplace `forme.k` et `forme.p`, toujours lus. Un ancien visage doit être rescanné pour en profiter.
- Cou : `scan/couture.js` efface le trait entre visage et crâne sous l'oreille ; `joueurs/cou.js` creuse la nuque et dessine le muscle du cou ; le passage au col est plus long (`NUQUE`, `joueurs/tete.js`). Vaut pour tous les joueurs.
- Limites : léger trait sur un crâne rasé, point clair sous le nez de certains visages (déjà là en v59).

## v61 : silhouettes de sportifs

- `joueurs/athlete.js` (`MUSCLES`, homme et femme) : tours de bras, d'avant-bras, de cuisse et de mollet réglés sur ceux de vrais footballeurs, buste et épaules légèrement dessinés. Un champ de déplacement passe sur la peau et la tenue, donc rien ne perce ; appliqué dans `geo` (`corps.js`) avant la corpulence.
- `joueurs/deformation.js` : calcul commun avec `corpulence.js` (places et normales).
- Joueuses : épaules élargies (`carrure`, `silhouette.js`), elles n'avaient que 27 cm entre les articulations pour 1,71 m ; taille moins pincée.
- Mesuré avec `mensurations.mjs`, homme moyen : biceps 24 vers 31 cm, cuisse au-dessus du genou 58 vers 50, mollet avec chaussette 52 vers 41. Régler sur ces tours, pas à l'œil : un premier essai trop musclé a été refusé par Thibaut.
- Contrôle : `ecarte.mjs` (bras et jambes écartés), `corps.mjs`.

## v62 : corrections du testeur, jambes croisées, sprint et fatigue

- Jambes (`joueurs/ecartement.js`) : les captures croisent les pieds en pivot et à petite vitesse. Chaque pied reste de son côté (16 cm entre les chevilles jusqu'à 3,2 m/s, presque rien en course) ; un appui croisé refait un petit pas. Pieds croisés entre 0,4 et 1,5 m/s : 14 % des images avant, moins de 1 % après (`croise.mjs`).
- Souffle (remplacé en v77 par deux jauges, `match/endurance.js`) : vide, le joueur est « à bout » (`aBout`) jusqu'à 14 % de souffle : plus de sprint, et la course normale perd jusqu'à 24 %. Barre rouge. Joueur humain seulement ; les bots ralentissaient déjà.
- Image (`jeu/effort.js`) : en sprint, caméra rapprochée, léger balancement au rythme des pas, flou des bords plus fort ; à bout de souffle, image brouillée et bords sombres qui respirent. Dans les trois vues. Rien si les effets sont coupés ; pas de balancement si le téléphone demande moins d'animations.
- Coup franc, corner, touche pour le joueur : la consigne « À vous » reste affichée, ÉPAULE disparaît, le chronomètre attend.
- Gardien : barre et filets cachés dans sa vue (`stadium.ouvrirCage`), il reste cadré en vertical. Défis ramenés à 2 arrêts ou un ballon capté.
- Vue tactique en vertical : le joueur reste dans l'image au coup d'envoi.
- Appels : servis 60 % contre 51 et 56 %, ballon perdu 24 à 26 % contre 21 à 22 %. Sans réponse, le jeu dit pourquoi (`w.appel.echec`).
- Textes : conseils adaptés au gardien et à la séance de tirs, SORTIE devient GARDIEN, commandes en rubriques, confirmation avant de quitter, passage en rendu standard annoncé à la pause.
- 100 matchs de bots : 246 buts avant, 246 après ; 932 tirs contre 932.
- Contrôles : `croise.mjs`, `effort.mjs` (`m` ou `g`). `aide.mjs` joue un vrai match : un coup de sifflet au mauvais moment peut le faire rater, le relancer.

## v63 : lignes de touche en vertical

- `jeu/cadrage.js` : en écran vertical, quand le ballon part sur un côté, la caméra se décale et recule (3 m au plus en vue joueur, 5 m ailleurs) pour montrer le ballon et la ligne ; le joueur reste à 52 % du bord en vue joueur (`CADRE`).
- Mesuré, ballon au pied à 3 m de la ligne, vue joueur : ligne à 1,67 fois la demi-largeur avant (hors écran), 0,70 après. Un partenaire à 9 m juste à côté reste hors de l'image : trop large pour un écran vertical.
- Gardien, coups de pied arrêtés du joueur et paysage : inchangés.
- Contrôle : `touches.mjs`.

## v64 : appels variés et feinte de frappe

- Double appui sur APPEL : ballon levé vers le joueur ; sur APPEL PROF. : ballon lobé dans sa course (`w.callHaut`). Pas d'attente au premier appui : si la passe est déjà armée, elle change en route (`detourneAppel`, `match/appel.js`).
- Un porteur qui armait une passe pour un autre peut changer d'avis pour servir celui qui appelle.
- Seul et couloir dégagé (`estLibre`) : la passe part tout de suite. C'est ce qui a compté ; baisser les seuils ne changeait rien. Sur environ 330 appels par bouton, passe vers lui dans les 3,2 s : APPEL 64 vers 73 %, APPEL PROF. 65 vers 66 % ; libre et démarqué, 80 vers 93 % et 78 vers 81 %.
- Ballon arrivant devant lui : environ deux fois sur trois, inchangé malgré `COURSE` et `AVANTAGE_COURSE`. Reste à améliorer. Double PROF. : servi 58 %, reçu 27 %, c'est le plus risqué.
- Feinte de frappe (TIR puis PASSE) : elle ne marchait plus une fois la frappe armée ; corrigé, essayé jusqu'à 0,3 s après un appui bref.
- 100 matchs de bots : mêmes chiffres qu'en v63 (246 buts), seuls les appels du joueur changent.
- Contrôle : `appel.js` (4e argument : boutons). Écart dû au hasard : 3 à 4 points sur 300 appels, ne pas conclure sur moins.

## v65 : corrections du testeur, gardien mieux cadré

- Écran noir d'une image quand la définition change toute seule : `quality` passe avant le dessin (`loop`), sinon la toile est vidée après. Avec un ralentissement forcé : 1 image noire en v64, 0 en v65, deux essais chacun.
- Gardien, vue joueur : caméra plus loin et plus haute en vertical, elle suit le corps pendant le plongeon (`h.dv.gx`) ; la cage reste masquée jusqu'à la fin du match ; un joueur entre la caméra et le gardien n'est pas dessiné (`DEVANT_CAMERA_M`).
- Vertical, course vers la caméra : plus de rapprochement au sprint (`zoom`), et la vue plonge juste assez pour garder pieds et ballon au-dessus des boutons (`degageBas`, `jeu/cadrage.js`). Ballon au pied : de -0,81 à -0,58 au sprint (bas de l'écran : -1) ; il touche encore le bord du bouton GESTE.
- Coup franc, touche, corner à tirer : un ordre donné pendant qu'on marche vers le ballon est gardé (`ATTENTE_REMISE`) et affiché.
- Touche : deux boutons seulement, REMISE et LOIN. Entraînement : « SÉANCE » au lieu du score, départ en vue joueur.
- Flou de fatigue réduit de 28 % en vue joueur.
- 100 matchs de bots : 246 buts, comme en v64. Fluidité sur PC inchangée ; toujours pas mesurée sur iPhone.
- Reste : au corner, un coéquipier peut encore cacher une partie du gardien ; en paysage, le poteau passe derrière les boutons.

## v66 : équipe à l'accueil, secousse selon la caméra

- Accueil : l'équipe entoure le joueur (`jeu/equipe.js`), 6 coéquipiers en vertical, 7 en paysage. Les visages « Avec moi » prennent les places de devant, puis viennent les coéquipiers habituels, avec le même poste qu'en match (`figureBot`, commun à l'accueil et au match). Refaite seulement si le club, le poste ou les visages changent (`cleEquipe`), un joueur par image ; masquée sur les autres pages, supprimée au coup d'envoi. Mémoire stable après trois matchs.
- Le coéquipier qui avait la même tête que le joueur en change (`visageBot`), à l'accueil et en match.
- Téléphone lent (plus de 30 ms par image pendant 4 mesures) : deux coéquipiers seulement. Sur PC, accueil à 24 ms par image au lieu de 19 ; match inchangé. La mesure de l'écran (`capMs`) ne se laisse plus tromper par un accueil ralenti.
- Secousse de la caméra (`SECOUSSE`) : tactique 0, télé inchangée, joueur 1,8 fois plus. Mesuré en sprint, axe de visée en millièmes de radian : tactique 9,9 vers 0, joueur 13,6 vers 24. Le flou de sprint et de fatigue reste sur les trois.
- Mains sur les hanches ou les cuisses à l'arrêt : la pose était effacée par l'attitude d'attente, elle se voit de nouveau, aussi en match.
- Règles du match non touchées (`sim.js` expose seulement `BOTMV`) : 20 matchs identiques à la v65.

## v67 : plus de ballons, gardien qui sert

- Coup d'envoi : le joueur pouvait entrer dans le camp adverse avant l'engagement, et la première passe partait vers lui au milieu des défenseurs. Il reste maintenant dans son camp (`CAMP_M`, `remises.js`). Joueur simulé, 120 matchs de 90 s : passes vers l'attaquant qui arrivent, 34 vers 63 % ; ballons touchés, 2,8 vers 4,2 par match sans appel, 3,9 vers 5,2 avec appels.
- Essayé puis retiré, sans effet mesurable : partenaires qui cherchent davantage le joueur démarqué, passes plus soignées vers lui, course d'aide plus rapide. Avec appels, il touche déjà environ 43 % des ballons de l'équipe : la limite est la durée du match. Durée par défaut portée à 2 × 2 min (réglages déjà enregistrés inchangés).
- Gardien en match : environ 0,9 tir cadré pour 90 s ; pousser les adversaires à tirer plus ne change presque rien. Défi « Faire 2 arrêts » ramené à un arrêt pour les matchs de 2 × 45 s.
- Plongeon du joueur : détente 5,2 vers 6,4 m/s, et parti trop tôt du bon côté, il attend le ballon jusqu'à 0,7 s (0,3 avant). Vaut aussi en match et sur penalty.
- Séance du gardien : tirs d'abord lents et de loin (vol d'environ 1 s), plus durs à chaque arrêt, plus doux à chaque but (`niveauSeance`). Réaction de 0,4 s : 15 vers 62 % des tirs cadrés arrêtés. Compteur « arrêts / tirs cadrés » ; pause après un but de 2,2 s au lieu de 5,2 à l'entraînement.
- 100 matchs de bots : 246 buts, inchangé. Contrôles nouveaux : `ballons.js` (ballons du joueur, tirs subis) et `seance.js` (arrêts selon le temps de réaction).

## v68 : zone conseillée

- Cercle bleu au sol là où le joueur devrait aller, et pointe bleue autour de lui pour le trouver ; cercle bleu sur la mini-carte. Réglage « Zone conseillée » (`C.zone`, oui par défaut).
- `match/zone.js` part du poste (`home`, donc du système et de la consigne de l'équipe). Notre ballon : place voisine où il peut recevoir, loin des partenaires, jamais hors jeu. Ballon adverse : côté but de l'adversaire le plus proche du poste. Lecture seule : le match n'en dépend pas (100 matchs de bots : 246 buts, inchangé).
- Pas de zone pour le gardien, à l'entraînement, ballon au pied ou en route vers lui, ni quand c'est à lui de presser (environ 43 % du temps).
- Joueur simulé, 100 matchs de 90 s : en suivant la zone, il touche au moins autant de ballons (attaquant 5,3 vers 5,7, milieu 5,9 et 5,9) ; elle change de place environ 0,7 fois par seconde, suivi adouci à l'écran.
- Conseil du premier match « Zone bleue ». Contrôle nouveau : `zone.mjs`.

## v69 : accueil et mains (retours de Thibaut)

- Accueil : dès qu'un visage « Avec moi » est enregistré, seuls ces visages entourent le joueur ; sans aucun, les coéquipiers habituels.
- Jambes qui « dansaient » : l'équipe utilisait l'attente du match, qui change de pied. Elle prend la pose fixe du joueur, une fois sur deux en miroir. Déplacement des pieds en 19 s : 20 à 40 cm avant, 0 maintenant.
- Torses et jambes noircis sur iPhone : jamais reproduit sur PC, même avec les mêmes joueurs à 30 images par seconde. Ombre faussée probable. Hors match, les corps ne reçoivent plus d'ombre (`sansOmbre`), la lumière vient plus de face et la zone d'ombre est serrée sur l'équipe (`OMBRES`). À confirmer sur l'iPhone.
- Rayures diagonales du maillot : motif peint, trop marqué ; presque effacé (`tenue.js`).
- Téléphone en économie de batterie (30 images par seconde) : l'équipe n'est plus réduite (`LENT_MS`).
- Mains : `joueurs/doigts.js` reconnaît les cinq doigts sur le maillage et les repose le long d'une ligne douce ; avant, pouce écarté et doigts en griffe. Vaut partout, match compris. Mains sur les hanches retirées de l'accueil : elles entraient dans le maillot.
- Conseil « Zone bleue » : montré une seule fois (`info` dans `aide.js`), il ne retarde plus celui du tacle.

## v70 : protéger le ballon

- Retour de Thibaut : en protégeant, il se faisait presque toujours faucher avec faute. Cause : le joueur tourne exprès le dos, donc un tacle lancé comptait comme « par derrière » (faute 80 %, toujours avec chute).
- Maintenant, un tacle sur un joueur qui protège est le plus souvent un choc sans faute (`heurte`, `duels.js`) : il tient, ou le ballon sort sur le côté. La protection s'use après 1,5 s (`TIENT_S`, `USURE`). Une charge légère dans le dos reste une faute, mais sans chute (`leger`, `foul`).
- 400 duels de 6 s, protection lancée à l'arrivée du bot, niveau normal : faute 8 vers 3 %, ballon perdu sans faute 7 vers 17 %, gardé 86 vers 80 %. Difficile : perdu 7 vers 23 %, faute 13 vers 9 %. Contrôle nouveau : `protege.js`.
- Vaut aussi pour les bots qui protègent. 100 matchs de bots : 246 vers 248 buts, fautes 180 vers 173.

## v71 : pelouse sans répétition

- Retour de Thibaut : « on dirait du copier-coller tout du long ». Cause : quatre motifs répétés tous les 1,6 à 21 m, visibles surtout en caméra tactique.
- `pelouse_carte.js` calcule au chargement une seule image pour tout le terrain (1024 × 1472, environ 5,6 cm par point) : rien ne s'y répète. Elle est recalculée si le téléphone vide la mémoire graphique (essayé en forçant la perte).
- Netteté : le détail grossit avec la taille au sol d'un point d'écran (`herbe`, `POINT_M`, `NIVEAUX`) : brins de près, touffes de loin, jamais de brouillard vert. Chaque détail vient de morceaux du motif pris au hasard (`brins`).
- Couleur et grain réglés sur six photos de vrais matchs (comparaison seulement, rien n'en vient dans le jeu). Photos : rouge 109 à 128, vert 135 à 166, grain fin 3 à 11 %. Avant réglage : vert 98 à 133. Après : rouge 90 à 117, vert 131 à 158, grain 4 à 8 %.
- Bandes de tonte de 5 m (`BANDE_M`) ; usure au rond central, devant les buts et aux points de penalty.
- Coût du dessin sur PC, 844 × 390, qualité haute, deux passages alternés : 17,7 à 20,8 ms en v70, 17,3 à 18,5 ms en v71. Jamais mesuré sur iPhone.

## v72 : zone conseillée plus discrète

- Retour de Thibaut : plus de pointillé. Le disque n'a plus de bord, il est plus petit (`RAYON_M`), plus transparent (`FORCE`), et la pointe aussi.
- `zone.mjs` ratait au hasard : sur une faute, ou quand le ballon est pour lui, la zone se cache exprès. Il refait maintenant la prise dans un autre match, cinq essais au plus.

## v73 : vrai championnat

- `championnat.js` (règles, sans écran) : 8 clubs, 7 journées, chacun rencontre les autres une fois. Les résultats des autres clubs sont tirés selon leur niveau (2,56 buts par match simulé). Classement : points, différence, buts marqués.
- Deux premiers : montée (Division 1 : titre au premier seulement). Deux derniers : descente, sauf en Division 5. Sur 3000 saisons simulées : 15,8 points en moyenne pour le 1er, 13,3 pour le 2e, 5,9 pour le 7e.
- `ecran_championnat.js` : classement, résultats de la dernière journée, nos sept matchs.
- Match de championnat quitté depuis la pause : défaite 0-3 (ou pire si le score l'était déjà), annoncée au premier appui. Fermer la page en plein match ne compte toujours pas : un plantage serait puni aussi.
- Sauvegarde : champ ajouté `lig.saison`. Une saison commencée avant la v73 se termine avec ses anciennes règles (`LIGUE.play`), puis la nouvelle formule prend la suite.
- Contrôles nouveaux : `championnat.js` (node) et `championnat.mjs` (écran).

## v74 : vraies mains, corps et bras

- Retours de Thibaut : « les mains c'est non », « cinq doigts », « ce genre de corps, pas possible », « les bras bizarres ».
- Mains : celles du corps de base de MakeHuman (CC0), cinq doigts complets, posées avec leurs os. `outils/corps/main.py` fait `donnees/main.json` ; `greffe.js` les pose au poignet des joueurs vus de près. De loin, les anciennes mains légères restent.
- Paumes : la main tournait trop vers l'arrière en marchant et cachait le pouce. Elle regarde maintenant la cuisse (`PAUME_AVANT`, `PAUME_PART` dans `figure.js`).
- Bras : `tenue_bras.js` ramène coudes et avant-bras près du corps en déplacement, et empêche la main d'entrer dans le maillot quand elle passe au flanc. Rien pendant un geste.
- Corps (`athlete.js`) : la manche et le short ont leur propre table (`manche`, `short`), ils ne gonflent plus avec le muscle. Épaules et short moins larges, taille marquée, coude plus fin, bourrelet aux hanches des joueuses retiré.
- Jambes : les photos de peau y étaient 7 à 40 % plus foncées qu'aux bras ; gain mesuré par texture (`JAMBES` dans `matieres.js`).
- Piège : une image fixe ne montre pas un à-coup. Les bras se contrôlent aussi en mouvement, en comparant l'angle d'une image à la suivante sur 24 000 poses.
- Coût sur PC, 844 × 390, trois passages alternés : 15,3 à 19,7 ms par image en v73, 15,5 à 15,9 ms en v74.

## v75 : identité des clubs

- Demande de Thibaut : noms plus percutants, vrai blason et vraie façon de jouer par club. Regalia (possession), Scorpion (contre), Forge Noire (pressing), La Foudre (jeu direct), Maelstrom (ailes), Bastion (bloc bas), Grand Cerf (duels). Noms, joueurs et blasons inventés ; recherche faite, non exhaustive, d'un club réel du même nom (« Trident FC » écarté pour cela).
- Les clés (`rivage`, `corons`...) sont dans les sauvegardes : on change les noms, jamais les clés.
- `blasons.js` dessine tout en tracés, sans image : listes, score, annonce d'avant-match, maillot. Le club du joueur a un écu avec ses trois lettres.
- Chaque club a un joueur vedette (chaussures dorées, « À surveiller » avant le match), un peu meilleur (`VEDETTE` dans `match/equipes.js`).
- Styles : le réglage `prog` n'était jamais lu, donc les clubs jouaient presque pareil. Réglages nouveaux, neutres par défaut : `vert`, `jaillit`, `serre`, `force`. À niveau égal sur 24 matchs : Regalia 58 % de ballon ; Forge Noire défend à 28,4 m et fait 2,6 fautes ; Bastion à 18,8 m.
- Équilibre : 100 matchs entre équipes neutres, résultats identiques à la v73. À leur vrai niveau, 20 matchs par club : 1,00 à 1,55 point par match, sauf Bastion 0,25 (peut-être trop faible, à revoir avec plus de matchs).
- Contrôle nouveau : `identites.js` (node).

## v76 : un stade et des supporters par club

- Demande de Thibaut : supporters et stade propres à chaque club, et un stade « en mode vélodrome avec virages » pour les grosses équipes.
- `stades.js` décrit tout (rangs, toit, sièges, horizon, ciel, ferveur, chants) : pour changer un stade, on ne touche que ce fichier. Noms inventés ; recherche rapide, non exhaustive, d'un stade réel du même nom.
- En anneau (`anneau: true`, `virages.js`) : Regalia, toit blanc ondulé d'un seul tenant ; Scorpion, arène d'arcades sans toit ; finale. Mêmes rangs aux bouts et aux côtés, sinon les virages ne se raccordent pas.
- Lieu (`lieu.js`) : le club cité en premier reçoit, en championnat et en coupe ; finale sur terrain neutre, public partagé ; match libre, une fois sur deux à l'extérieur. En championnat, le club fixe du calendrier reçoit une journée sur deux.
- Public : couleurs du club qui reçoit, coin des visiteurs, grand voile au coup d'envoi (9 s). Il réagit pour son équipe : `chez(equipe)` dans `game.js`, jamais `team === 0`. Chants, rythme et silences différents par club.
- Toits : effacés dès que la caméra est dans une tribune à plus de 6 m (`CAMERA_HAUTE`). L'ancienne limite, au-dessus du toit, laissait le toit bas de Forge Noire devant la caméra télé.
- Mémoire : l'ancien stade est libéré 3 images après l'arrivée du nouveau. Les écharpes de `crowdAtlas` ne l'étaient jamais, sans effet tant que le public n'était fabriqué qu'une fois.
- Mesures sur PC, 844 × 390 : 381 000 triangles et 16,5 à 20,2 ms par image en v75 ; 386 000 à 408 000 triangles et 17,3 à 22,5 ms en v76 (trois passages). Changer de stade : 0,3 à 0,6 s au début du match. Jamais mesuré sur iPhone.
- Contrôles : `stades.mjs` (vues), `stades_cout.mjs` (coût), `toit.mjs` (tous les stades, caméras tactique et télé). `__g.visite('corons')` ouvre un stade.

## v77 : deux jauges d'endurance

- Demande de Thibaut. Tout est dans `match/endurance.js`, pour le joueur humain seulement ; les bots gardent `stamina` seule.
- `jus`, énergie du moment (barre verte) : environ 7,5 s de sprint, presque pleine après 7 s au calme, deux fois plus lente en trottinant. Vide : barre rouge, plus de sprint, course à moins de 5 m/s, vue trouble, bords assombris, tir moins précis (« À bout de souffle » dans la vignette de visée) et moins fort.
- `stamina`, endurance du match (barre bleue) : ne remonte jamais. Plus elle baisse, moins `jus` se remplit et plus lentement. En fin de match simulé : 0,61 en économisant, 0,56 en jouant normalement, 0,49 en sprintant sans arrêt.
- Départ de sprint après 0,8 s de calme : accélération plus forte pendant 1,1 s (6,5 m/s en 0,85 s au lieu de 1,01 s).
- Caméra : flou et balancement commencent à un peu plus de la moitié et montent quand le sprint dure (`effortLong`, de 1,6 à 4,2 s). Aucun effet de sprint si le joueur ne sprinte pas vraiment. Vue tactique toujours stable.
- Contrôles : `endurance.js` (node), `effort.mjs` avec sprint court et long. 100 matchs entre bots : identiques à la v76.
- Piège : regrouper deux soustractions en une change l'arrondi et donc la suite d'un match. Les 100 matchs identiques l'ont montré.

## v78 : taille et poids

- Demande de Thibaut. « Mon joueur » : deux curseurs, corps visible en entier et huit qualités qui bougent en direct (vert ou rouge : écart avec le gabarit habituel du poste).
- `match/gabarit.js`, table `EFFETS`, par tranche de 10 cm ou de 10 kg. Lourd : force au contact, puissance ; perd vitesse, démarrage, agilité, acrobaties, endurance. Grand : jeu de tête, acrobaties, allonge du gardien, pointe ; perd démarrage, agilité, endurance. Au gabarit habituel (`HABITUEL`), rien ne change.
- Les autres joueurs ont un gabarit tiré d'après leur club et leur place : le même à chaque match. Sauvegarde : champ `gab` {cm, kg, f}, absent = habituel.
- Sans gabarit, 12 matchs entre bots identiques à la v77. 100 matchs habituels / 100 au hasard : 1,29 et 1,24 point par match, 2,48 et 2,75 buts. 60 matchs, équipe entière de +10 cm : 1,57 point ; de +55 % de la marge de poids : 1,02. La marge d'erreur est d'environ 0,16.
- Piège mémoire : une tête est refabriquée pour chaque corps qui la porte et n'était jamais jetée. `Figure.rendre()` et `trierLesTetes()` les comptent et jettent à chaque match. Les bots n'ont que trois corpulences (`CRANS_BOT`), mais toutes les tailles, qui ne coûtent rien. Formes en mémoire : 266 en v77, 284 à 298 en v78, sans hausse au fil des matchs ; environ 50 Mo de plus.
- Contrôles : `gabarits.js` (node), `gabarits.mjs` (écran, cinq gabarits).

## v79 : tirs au but lisibles

- Signalé par Thibaut. Les bots tiraient penaltys et coups francs proches depuis le mauvais côté du ballon, dos au but : leur place était calculée par rapport au milieu du terrain. Elle l'est maintenant par rapport au but visé.
- `elanPenalty` (`match/remises.js`) : le bot attend 2,80 m derrière le ballon, puis court et frappe.
- Caméra des tirs au but : fixe, derrière le tireur, quel que soit le réglage ; sauf pour le gardien humain face au tir, qui garde la sienne. Boutons, nom du joueur et mini-carte cachés quand on regarde. Nom du tireur annoncé.
- Contrôle : `tirs_au_but.js`. 60 séances : 631 tirs mal orientés sur 631 avant, 0 après ; 75 % marqués dans les deux cas. 100 matchs : 248 buts avant, 252 après.

## v80 : trot sans sprint, accélération au sprint

- Demande de Thibaut. Joueur humain de champ : sans sprint 4,3 m/s (5,6 avant) et prise de vitesse réduite à 65 % ; au sprint 7,7 m/s, atteints en une seconde environ, départ plus vif (`DEPART` 0,4). Les aides (contenir, recevoir, rattraper son ballon) ne donnent plus la vitesse du sprint sans le bouton.
- Flou de vitesse dès le départ du sprint (`pointe` dans `game.js`), puis de nouveau quand il dure. Le tremblement de caméra reste réservé au sprint qui dure. Image nette au trot.
- Contrôles : `endurance.js`, `effort.mjs`. 10 matchs entre bots identiques à la v79.

## v81 : allures réalistes et contrôle de balle

- Demande de Thibaut : trot à 12 km/h ; 28 km/h pour les plus rapides en accélération, environ 20 quand le sprint dure ; ballon plus ou moins collé au pied selon le contrôle.
- `match/allure.js`, tous les joueurs de champ, bots compris : `vmax` est une pointe (`POINTE_MAX` 7,78 m/s), `p.vif` les secondes de pointe restantes (2,6). Ensuite le sprint tient à 5,6 m/s environ. La pointe revient sous 4,4 m/s. Trot humain : `TROT` 3,35.
- `match/maitrise.js` : distance du ballon, virage, vitesse ballon au pied et facilité à se le faire prendre, selon la note « Contrôle » (champ `drib`, affiché « Dribble » avant) et le sprint. Pour les bots, selon le profil, la difficulté et le club.
- Le ballon part vite puis ralentit entre deux touches (parabole), une touche par foulée. Écart au plus en sprint : 1,39 m avec une note faible, 0,86 m avec une excellente ; au trot 0,80 et 0,56 m.
- 200 traversées de 6 s au milieu des adversaires, ballon pris, trot / sprint. Avant : 39 / 47 %, presque sans effet de la note. Après : note faible 51 / 74, moyenne 41 / 67, excellente 14 / 39.
- 100 matchs entre bots : 254 buts avant, 251 après. Délai de passe en plein sprint : 0,09 s avant, 0,12 s au plus en moyenne.
- Contrôle : `maitrise.js`. `endurance.js` compare des façons de jouer : lui donner au moins 4 matchs, avec 2 le hasard peut le faire échouer.


## v82 : scan du visage plus léger

- Signalé par Thibaut : l'application redémarrait sur iPhone en chargeant quelques photos. Cause probable, jamais reproduite sur PC : trop de mémoire, Safari relance alors la page.
- Chaque photo est réduite à 2400 pixels puis relâchée aussitôt (`reduire`, `scan/saisie.js`), 20 au plus ; une photo illisible est ignorée au lieu d'arrêter le scan.
- Le moteur de repérage est fermé avant la fabrication du visage et après chaque scan (`fermer`, `scan/repere.js`), avec son contexte graphique. Il se rouvre au scan suivant.
- Seul le visage « moi » garde sa version fine en mémoire (`allege`, `scan/ecran.js`) ; les autres n'ont que la version légère du match.
- Mesuré sur PC, 7 photos de 12 millions de points, mémoire de la page après nettoyage : 525 Mo avant, 418 après un scan ; 558 et 452 après trois. Pendant la fabrication, le pic reste élevé (760 à 910 Mo) : si l'iPhone redémarre encore, réduire là, dans `peindre` et `finir` (`scan/tete.js`).


## v83 : tous les réglages dans `jeu/reglages/`

- Demande de Thibaut : ajuster le jeu, graphismes compris, au même endroit et sans chiffre en dur.
- Environ 450 réglages nommés déplacés, un fichier par thème, un bloc par fichier utilisateur (`const { TROT } = ENDURANCE;`). Table « je veux changer… » dans `jeu/reglages/LISEZMOI.md`.
- Sortis du code en plus : `NIVEAUX` (toutes les valeurs Facile, Normal, Difficile), `NOTES` (effet d'un point de note), `ALLURES_BOTS`, `VUES` et `CADRES_MENU` (caméras), `LUMIERE`, `QUALITES`.
- Le jeu n'a pas changé : 40 matchs, affichage hommes paysage et femmes portrait, cadrages des menus, identiques au chiffre près.
- Reste en dur : des coefficients de calcul dans l'ancien code, surtout `bots.js`, `gardien.js`, `lecture.js`, `frappes.js`, `possession.js` et `game.js`. À sortir quand on touche à la partie concernée.


## v84 : trois allures, rotation de l'écran, bouton SPRINT déplacé
- Allures (`match/endurance.js`, `reglages/vitesse.js`) : joystick poussé un peu, trot 12 km/h ; à fond (`inp.course`), mi-sprint 17 km/h, l'énergie remonte encore un peu ; bouton SPRINT (`inp.sprint`), vraie pointe. Le joystick seul ne sprinte plus. À bout de souffle, seul le trot reste.
- Énergie du sprint : 0,13 → 0,16 par seconde (6,1 s d'une traite), usure du match 0,6 → 0,7.
- Ballon en mi-sprint : `MAITRISE.MI_SPRINT`, 35 % du chemin entre trot et sprint. Mesuré, contrôle moyen : 0,77 / 0,96 / 1,31 m au plus loin.
- Rotation : un doigt posé pendant la rotation n'était jamais relâché ; le joystick restait mort et SPRINT enfoncé. `jeu/rotation.js` remesure l'écran quatre fois et relâche tout ; plus aucun doigt sur l'écran, ou jeu masqué : tout est relâché aussi.
- Gaucher : les places par défaut passent à gauche dans les deux sens de l'écran (avant, seulement dans celui où l'on avait appuyé sur « Autre côté »).
- SPRINT en haut à droite des boutons par défaut (`BOUTONS_PLACE`). Des boutons déplacés à la main gardent leur place.
- Écran de chargement : conseil « Tournez le téléphone », en portrait, aux quatre premiers lancements (clé `clubpro-tourne`).
- Contrôles : `outils/tests/rotation.mjs` (droitier, gaucher), `outils/tests/allures.js`. 100 matchs de bots : 251 buts, comme avant. La rotation est reproduite par émulation sur PC, pas sur un iPhone.

## v85 : une panne se voit et s'explique
- `jeu/garde.js`, script classique chargé en premier : fichier absent, code invalide ou vieux fichier mêlé aux nouveaux, le chargement affiche un message et « Recharger ». Ce bouton relit tous les fichiers sur le réseau, sans le cache. Rien ne bouge depuis 25 s : le bouton est proposé, le chargement continue.
- En match, trois images ratées de suite arrêtent la boucle et ouvrent un panneau : détail à copier, retour à l'accueil. Une seule image ratée est ignorée. Même panneau si la carte graphique ne revient pas en 5 s.
- Page relancée par le téléphone faute de mémoire : aucune erreur n'existe. Les étapes du scan sont donc notées (`GARDE.etape`, clé `clubpro-etape`) et affichées au lancement suivant.
- three.js est dans le dépôt (`jeu/tiers/`), fichier identique à celui de npm. Seules les polices viennent encore d'Internet, sans bloquer l'affichage.
- Contrôles : `outils/tests/verifier.mjs` lance tout et échoue vraiment (vérifié en cassant le jeu exprès : hors-jeu, gabarits, vedette, styles, allures, code invalide, fichier absent). `pannes.mjs` provoque les pannes.


## v86 : scan du visage, caméra en direct allégée
- Signalé par Thibaut : le scan relance encore l'application, cette fois avec la caméra en direct. Toujours pas reproduit sur PC.
- Direct (`scan/saisie.js`) : un canvas à qui l'on redonne sa taille refait sa mémoire, même taille identique ; c'était le cas de quatre canvas à chaque image. Ils ne changent plus que si la taille change. La netteté se lit sur le visage seul, pas sur l'image entière. 14 recherches par seconde au plus. Un canvas fixe par angle gardé, pixels lus une fois à la fin.
- Pendant tout le scan (`repos`, `jeu/game.js`, `REPOS_SCAN`) : équipe d'accueil retirée, image et ombres en petite définition, plus rien n'est redessiné ; tout revient à la fin.
- Fabrication (`scan/tete.js`) : deux grandes tables supprimées, vues de côté et canvas rendus aussitôt. Visage identique au pixel près (1536, homme et femme).
- Mesuré sur PC, scan en direct simulé. Mémoire de la page pendant la capture : pic 818 → 675 à 688 Mo ; carte graphique à la fin de la capture : 1 699 → 1 480 Mo (Chrome compte large : l'inventaire des textures et tampons de l'accueil donne environ 500 Mo). Pendant la fabrication, aucun gain net mesuré : pic de la page 806 Mo avant, environ 890 après, avec un ramassage de mémoire que l'on ne maîtrise pas.
- Si l'iPhone relance encore, le panneau de la v85 dit à quelle étape. Pistes : fabriquer le visage dans un « worker » que l'on ferme ensuite, ou patron de 1280 au lieu de 1536 ; rendre les cibles lissées de `crowdAtlas` après usage (environ 40 Mo).


## v87 : `game.js` coupé en 30 fichiers
- 3 960 lignes → environ 290 ; le reste dans `partie/`, `commandes/`, `affichage/` et `menus/`. Le jeu n'a pas changé. Dans les notes plus anciennes, « `game.js` » se lit : dans ces dossiers.
- `w`, `state`, `figs`, `foe`, `snap`... sont devenus `etat.w`, `etat.phase`, `etat.figs`... : un `import` se lit partout mais ne se modifie que dans son fichier.
- L'ordre des fichiers suit l'ordre des dépendances ; ce qui appelait « vers le haut » (écran du scan, `repos`) est branché dans `game.js`.
- Découpage fait par un outil qui suit chaque variable (acorn, eslint-scope), pas à la main. Preuve : `empreinte_vue.mjs` identique en paysage (hommes) et en portrait (femmes) : os, corps, caméra, textes, 1 508 images de ralenti. Commandes, menus et pannes : `verifier.mjs tout`, plus `tir`, `ordre` et `ralenti`.
- `saisie.mjs` échouait une fois sur deux environ, en v86 aussi : la tête filmée regardait au hasard. La caméra se place maintenant en face d'elle avant de filmer.


## v88 : fiche unique du joueur, taille et poids des amis, exploits
- `jeu/fiche.js` : une seule liste à la place des deux (effets du gabarit en blanc, qualités en jaune). Or : la note ; vert ou rouge : ce que la taille et le poids ajoutent ou retirent ; trait blanc : plafond ; trait fin dessous : chemin vers le prochain point. Même fiche en fin de match, avec les points gagnés. Réglages : `FICHE` (`reglages/joueurs.js`).
- Exploits (`EXPLOITS`, `career.js`) : doublé, coup du chapeau, deux passes décisives, etc. Ils donnent de l'expérience en plus dans une qualité, au-delà du plafond par match, et se comptent dans `ex` (progression du profil). Les plafonds et les règles du match ne changent pas.
- Amis scannés : `cm` et `kg` dans la fiche du visage, réglés à l'écran « Visage » et repris en match (`gabaritBot`). `poids` (-1 à 1) reste, calculé à partir d'eux : il modèle le corps et le visage. Une fiche plus ancienne garde une taille au hasard jusqu'à ce qu'on l'ouvre et l'enregistre.
- `partie/tailles.js` fait le lien entre le scan et les règles : `scan/` ne connaît pas le match. Un ami est réglé par rapport à un joueur moyen (`PROFIL_AMI`), car sa place change selon la vôtre.
- Contrôle : `coequipier.mjs` (photo, réglage, carte, relecture, match).


## v89 : forme du visage scanné

- Cause trouvée : `ajuster` (`scan/tete.js`) partait d'une tête tournée du mauvais côté (signe du lacet) et n'atteignait jamais le bon angle ; pour 43° réels il en trouvait 15 à 28. L'étalonnage (`biais_scan.py`) avait le même défaut et le cachait par des corrections allant jusqu'à 5 cm. La vraie caméra vient maintenant de la place exacte des points à l'écran (`exact`, `fidelite.mjs biais`).
- Le repère place toujours un nez moyen. Ses façons habituelles de se tromper d'une personne à l'autre (8 par angle, `modes` de `carte2.json`, têtes impaires, 302 vues) sont cherchées en même temps que la forme (`facons`, `scan/multivues.js`) et retirées aussi quand la peau est peinte (`pointVrai`).
- `scan/oreilles.js` : bord des oreilles cherché dans les images ; écartement, hauteur, largeur, place, profondeur. Cachées par les cheveux : oreille du modèle. Rangé dans `forme.o`.
- `joueurs/traits.js` : curseurs nez, pommettes, oreilles sur l'écran du visage (`nez`, `pommettes`, `oreilles` dans la fiche, 0 par défaut). Ils agissent aussi sur les anciens scans.
- Mesuré, 8 têtes paires, deux séries de prises de vue (la seconde n'a pas servi à régler la forme, mais les réglages des oreilles ont été choisis sur les deux) : écart moyen 1,52 et 1,35 mm avant, 1,38 et 1,18 après ; nez 1,93 et 1,78, puis 1,86 et 1,54 ; joues 1,64 et 1,43, puis 1,46 et 1,24 ; menton inchangé ou un peu moins bon (2,01 et 1,87, puis 2,09 et 1,93). Oreilles 5,96 et 5,31 sans lecture, 5,10 et 4,66 avec. Une seule photo : pas de gain moyen net. Rien n'est mesurable sur un vrai visage.
- Essayé et abandonné : lire le profil du nez et de la joue sur les bords de l'image. Bords bien trouvés, mais aucun gain une fois le repère corrigé : 4° d'erreur sur l'angle déplacent le nez de 3,5 mm.
- Direct : tête à plus de 18° de la position droite, le guide dit de lever ou baisser le menton.
- Contrôles : `traits.mjs` (curseurs à fond), `saisie.mjs` (tête baissée au départ).
- Un visage déjà enregistré doit être rescanné pour profiter de la nouvelle forme.
- Écran « Visage » : la caméra monte ou descend avec la taille choisie (`VISAGE_CM`, 175 cm, dans `jeu/reglages/camera.js`). Avant, en portrait, la tête d'un ami de 1,96 m était coupée. Regardé à 1,96 m et 1,65 m, dans les deux sens.

## v90 : heure du match

- Réglage « Heure des matchs » : Variée (par défaut), Jour, Soir, Nuit (`heure` dans la sauvegarde). Variée : coupe et championnat ont une heure fixe par tour ou journée, match libre au sort, entraînement de jour, accueil de nuit (`jeu/heure.js`, `CALENDRIER`).
- Une fiche par heure dans `HEURES` (`jeu/reglages/lumiere.js`) : lumière, ciel, nuages, brume, public, mâts, herbe. `affichage/eclairage.js` la pose ; `planSelonHeure` (`stades.js`) adapte ciel et horizon de chaque stade. La nuit garde les valeurs de la v89 : images comparées sur 3 stades, écart moyen 0,001 sur 255, plus petit qu'entre deux lancements de la v89.
- `ombre_tribune.js` : ombre du stade sur la pelouse, les joueurs et le ballon, calculée dans leurs matières d'après la hauteur des tribunes et le soleil. Pas dans la carte des ombres : elle ne couvre que 24 m autour du ballon. Le public, les buts et les panneaux ne la reçoivent pas.
- `reflets.js` : reflets de jour et du soir. Libérer l'image complète, pas seulement sa texture, sinon la mémoire monte à chaque changement.
- Contrôles : `heure.js` (choix), `heures.mjs` (images, réglage, mémoire), `stades.mjs` accepte une heure.
- Fluidité, PC seulement, scène figée en triple définition : 16,1 ms par image en v89, 16,3 à 17,2 en v90, soit 2 à 6 % de plus, la nuit comprise. À surveiller sur iPhone.


## v91 : la course

- Vu sur une vidéo iPhone de Thibaut : mains croisées devant le ventre, pieds sur une seule ligne, buste cassé, petits pas trop rapides, nom trop haut.
- Cadence d'origine mesurée (finisseur) : 229 pas/min à 3,35 m/s, 285 à 4,2, 254 à 7,5. Maintenant 177, 168 et 254. Un vrai coureur est vers 165 au trot, 180 à mi-course, 250 au sprint.
- `CORPS_ALLURES.CHOIX` : on quitte la capture de trot dès 3,6 m/s ; accélérée jusqu'à 4,7, elle moulinait. `LONGUEURS` allonge la foulée selon la capture jouée, pas selon la vitesse. Prix : le pied posé est retenu jusqu'à 22 cm au trot (8 avant) ; il ne glisse pas, la jambe absorbe l'écart.
- `joueurs/bras_course.js` : les bras sont calculés d'après les cuisses affichées, la capture a trop peu d'images clés. Réglages : `CORPS_BRAS_COURSE`.
- Buste redressé (`REDRESSE`), torsion des épaules réduite de moitié (`TORSION`), pieds écartés en course (`ECART_VITE`).
- Doigts plus repliés (`CORPS_DOIGTS.DOIGTS`). Paume des peaux foncées : elle était presque blanche (`CORPS_VISAGE.PAUME`).
- Nom du joueur : hauteur selon sa taille (`VUE.NOM_M`).
- `outils/tests/foulee.mjs` : planche d'images et mesures jugées (mains, pieds, buste, coudes, cadence), dans `verifier.mjs`. La v89 y échoue aux quatre vitesses. Piège : `char: 'f'` est un homme ; les femmes vont de `i` à `p`.
- Aucune règle du match changée.

## v92 : les coéquipiers servent le joueur

- Retour de joueurs testeurs : trop peu de ballons, pas assez de passes des coéquipiers.
- Mesuré en v91 : libre et couloir ouvert, le joueur n'était servi que dans 15 à 25 % des passes s'il n'appuyait pas sur APPEL (89 à 94 % avec). Cause : sans appel, le porteur ne visait que les pieds et jugeait presque toujours la passe interceptée ; avec appel, il décale son ballon de 2 m.
- `match/service.js` : `sertLibre` donne au joueur libre la même passe soignée, sans appel ; plus il attend (`w.attente`), plus le porteur ose et se décale pour ouvrir le couloir. Réglages : `SERVICE` (`reglages/bots.js`).
- 48 matchs neufs par cas, niveau Normal, avant puis après. Joueur qui découvre et n'appelle jamais : 1,44 puis 2,21 ballons par minute, servi 25 puis 88 % quand il est libre, longues attentes de 80-89 puis 43-60 s. Attaquant bien placé sans appel : 1,40 puis 1,76. Avec appels : inchangé (2,82 et 2,76).
- Prix : le joueur simulé qui découvre rend mal le ballon, son équipe subit 6,4 puis 8,2 tirs par match.
- Essayé, sans effet pour l'attaquant : augmenter seulement la préférence dans `choosePass`.
- Matchs entre bots : 100 identiques à la v91. Contrôle : `ballons.js`, cas 4, avec verdict, dans `verifier.mjs tout`.

## v93 : pluie et terrain mouillé

- Réglage « Météo » : Variée, Sec, Mouillé (l'averse est passée), Pluie. Variée : temps fixe en coupe et en championnat, comme l'heure ; tiré au sort en match libre (sec 60 %, mouillé 15 %, pluie 25 %) ; toujours sec à l'entraînement. Tout est dans `reglages/meteo.js`.
- Règles (`match/sol.js`, fiches `SOLS`) : le ballon roule plus loin (à 11 m/s : 22, 26 puis 28 m), file au rebond, rebondit moins haut ; on freine et on tourne moins bien (arrêt depuis 7 m/s : 2,7, 3,0 puis 3,2 m) ; le gardien repousse des frappes qu'il bloquait. Les bots en tiennent compte (`ROULEMENT_PREVU`).
- 100 matchs entre bots par temps, sec, mouillé, pluie : 253, 257, 247 buts ; 957, 965, 952 tirs ; passes réussies 77, 77, 76 % ; frappes bloquées par le gardien 83, 55, 34. Au sec, matchs identiques à la v92.
- Image : `pelouse.js` (`EAU_GLSL`) fonce l'herbe, renvoie le ciel et étire les quatre mâts vers la caméra ; `affichage/pluie.js` (gouttes et éclats, tout sur la carte graphique) ; `affichage/gerbes.js` (eau soulevée par le ballon, les pieds, les tacles, déduite des positions : marche aussi au ralenti) ; `CIEL_DE_PLUIE` corrige les fiches d'heure. Il ne pleut pas sous les toits (`BORD_M`).
- Qualité basse : moins de gouttes (`QUALITES`, `p`), puis plus d'éclats ni d'eau soulevée.
- Son : boucle « pluie » de 9 s (Freesound 329760, CC0), 6 dBA sous la rumeur du public. `son.meteo(nom)`.
- Conseil affiché une fois au premier match mouillé (`aide.js`).
- Pas fait : maillots et cheveux mouillés, parapluies ou capuches dans le public.
- Contrôles : `sol.js` (règles et calendrier), `meteo.mjs` (image). `vue.mjs` joue au sec si le scénario ne dit rien.


## v94 : sons de contact

- Retour de Thibaut : sons de contact trop claqués, pas assez réalistes (déjà signalé pour les passes en v51).
- Causes mesurées à la sortie du jeu : une passe au-dessus de 16 m/s jouait le son du tir (131 passes contre 127 vrais tirs sur 16 matchs) ; trop d'énergie au-dessus de 1000 Hz ; têtes et poteaux joués deux fois ; écho sec 71 ms après le coup.
- Passe, tir, contrôle, rebond, tête, gants et poteau viennent maintenant de vrais ballons de football (10 enregistrements, `CREDITS.md`). Nouvelles familles `controle` et `tete`.
- Réglages : `SON.CHOCS` (volume, aigus, écho par famille), `FRAPPES`, `FORCE_FRAPPE`, `FUSION_S` (deux chocs à moins de 70 ms n'en font qu'un).
- Part au-dessus de 1000 Hz, pire variante : passe forte 4,6 puis 0,15 % ; tir 6,9 puis 2,3 % ; corps 15 puis 0,5 % ; gants 25 puis 0,9 %.
- `sons.mjs` mesure les chocs à la sortie de `son.js` ; il échoue sur les sons de la v93. `aide.mjs` ne dépend plus du temps tiré au sort et contrôle le conseil « Terrain mouillé ».
- Avis de Thibaut : « déjà mieux ». À confirmer sur iPhone. Un téléphone rend mal les graves : si la passe courte se perd sous le public, monter `SON.CHOCS.passe.volume`. Recevoir une passe ne fait toujours aucun bruit. Le filet n'a pas changé.


## v95 : nuque sans bourrelet

- Retour de Thibaut, plusieurs fois : « boule bizarre » à l'arrière du cou, de profil. Règle dure inscrite dans le skill `visages-cheveux`.
- Cause mesurée sur la tête de référence : sous le creux de la nuque, la peau repartait de 3,3 cm vers l'arrière avant le col et ressortait en bourrelet ; le muscle du cou (0,55) ajoutait une bosse sur le côté.
- `joueurs/cou.js` : le bas de la nuque avance (`CORPS_COU.BAS_NUQUE`, 1,6 cm au plus, éteint sous le maillot pour rejoindre le corps), creux de la gorge sous le menton (`GORGE`), cou d'homme plus fin que la mâchoire (`TAILLE` 0,07), muscle adouci (0,35).
- Recul de la nuque entre le dessous du crâne et le col : 3,3 puis 1,9 cm. `nuque.mjs` le mesure (au plus 2,5), il échoue sur la v94 ; ajouté à `verifier.mjs`.
- Regardé sur PC : les 16 têtes, face, profils, trois quarts dos et dos ; gros plan de la nuque rasée, homme et femme, à quatre instants de l'animation. Pas vu sur iPhone.
- `aide.mjs` échouait une fois sur deux ou trois dans le passage complet, jamais lancé seul : les boutons lisent l'horloge du PC (double appui, appui trop tôt après un ballon gagné). Le contrôle fait maintenant avancer lui-même cette horloge (`__horloge`).
- Reste : le col du maillot laisse un petit jour derrière la nuque, vu de dessus.

## v96 : la tenue tombe juste sur tous les gabarits

- Retours de Thibaut : maillots « trop froissés », « pas naturel comparé à des images de joueurs réels », à vérifier « pour tous les gabarits ».
- Mesuré en v95 (`tenue.mjs`) : seul le corps de référence avait une tenue propre ; les autres avaient 80 à 404 mailles étirées (manches déchirées, ourlet tiré).
- `joueurs/habiller.js` : chaque corps porte la tenue du corps de référence, déplacée comme la peau la plus proche (`CORPS_HABILLAGE`), puis lissée le long du tissu.
- `joueurs/tombe.js` : sous la poitrine le maillot tombe presque droit (`tomber`, `CORPS_TOMBE`) ; son ourlet suit le bassin et non les cuisses (`retenir`).
- `matieres.js`, `glisserShort` : le haut du short est dessiné un peu plus loin, il reste sous le maillot quand le genou monte (`SOUS_MAILLOT`). Short plus long (`HS` 0,6 puis 0,73).
- `tex/kit_n.jpg` refait : tissu simulé dans Blender sur le joueur du jeu, grandes ondulations d'une maille de sport, sans petits plis. Scripts dans `outils/relief/`.
- Après : 0 à 46 mailles étirées selon le corps, arête la plus longue 3,8 à 7,5 cm. Fabrication d'une tenue : 23 à 33 ms puis 29 à 36 ms par corps, sur PC.
- `tenue.mjs` (15 corps, trois poids, arrêt et course) a un verdict, au plus 60 mailles étirées ; il échoue sur la v95. Ajouté à `verifier.mjs tout`.
- Regardé sur PC : les 15 corps de face, de profil et de dos, à l'arrêt et en course. Reste : un joueur très lourd garde un ventre en ballon (forme du corps). Pas vu sur iPhone.
## v97 : scan du visage refait, grain de peau

- Retours de Thibaut : visage « très lisse », « crâne pas encore bien fait ni implantation », mâchoire, oreilles trop collées, teint livide ; le scan doit marcher avec de simples photos, prises sous des lumières différentes, sans retouche à la main.
- Contour de la tête : `scan/masques.js` découpe cheveux et tête sur chaque vue (MediaPipe Image Segmenter, deux modèles, 1 Mo, un seul ouvert à la fois). `scan/galbe.js` en tire crâne, tempes, joues et mâchoire, profils compris (au-delà de 56° une vue ne donne que son contour). `scan/lisiere.js` lit la ligne des cheveux. `scan/oreilles.js` lit l'écart des oreilles.
- Lumière (`scan/exposition.js`) : la clarté de la peau vient du rapport entre la peau voisine de l'œil et le blanc de l'œil, qui ne dépend pas de l'éclairage (`RAPPORT`, réglé sur 29 visages générés). Blanc lu sur toute l'ouverture de l'œil. S'il n'est pas fiable (œil plissé, lunettes), le teint vient d'une autre photo de la même personne, sinon la photo reste telle quelle. Une correction qui assombrit ne joue qu'à moitié (`ASSOMBRIR`).
- Plusieurs photos : `scan/tri.js` et `saisie.js` gardent les plus nettes par angle ; `peau_vues.js` ramène toutes les vues à la même lumière (`ECART_LUMIERE` 1,7 puis 4).
- Teint (`scan/teint.js`) : lèvres rosies d'après la peau, barbe de la photo gardée, ombre des paupières levée sans tache de couleur (`CERNES_COULEUR`). `joueurs/visage.js` : bornes de la balance des blancs élargies (`CORPS_TEINT`), une peau pâle ne devient plus orange.
- Grain : `joueurs/grain.js` tire le relief de la photo et ajoute des pores quand elle est trop petite ou floue (`CORPS_TETE.GRAIN`). Corps : `tex/skin_n.jpg` (muscles, tendons, grain ; `outils/relief/muscles.py`). Peau éclairée plus doucement, sans le vert de la pelouse (`CORPS_MATIERES.PEAU`).
- Réglages du joueur : mâchoire et menton en plus du nez, des pommettes et des oreilles. Coupe « Brosse avant ». Cils d'homme moins marqués.
- Fiche : la forme garde aussi la lisière, les oreilles et le contour lus. Une fiche ancienne se charge comme avant ; il faut rescanner pour profiter du nouveau scan.
- Mesuré sur PC, `fidelite.mjs`, deux têtes de forme connue : écart moyen 1,49 et 1,18 mm en v95, 1,53 et 1,25 mm ici, soit pareil. Le gain est sur le contour, le teint et le grain, jugés à l'image sur le visage de Thibaut (vidéo et photo) et celui de son cousin (4 photos), hors dépôt.
- `scan.mjs` : la tête d'essai regarde maintenant l'appareil (au repos elle baissait la tête, paupières sur les yeux). Sous la lampe jaune, la peau d'une tête du jeu ressort encore trop orangée : le blanc des yeux du jeu est plus clair que celui d'une vraie photo et le scan ne s'y fie pas.
- Contrôles passés : `tetes`, `coiffures`, `balance`, `pilosite`, `traits`, `scan`, `fidelite`, puis `verifier.mjs tout`. Pas essayé sur iPhone : mémoire du scan à surveiller (deux lectures de plus).
- Reste : couture au milieu du visage avec une seule photo tournée, sourire figé dans la forme, lunettes fines non vues, cheveux lus trop gris au soleil, taches orangées au coin des yeux atténuées seulement, aucun message au joueur quand la photo est mauvaise.
## v98 : maillot moins froissé

- Retour de Thibaut sur l'accueil en v97 : « couture, pli du maillot, ça va pas », « pas naturel ». Une ligne sombre descendait sur la poitrine et des plis en éventail partaient du flanc.
- Cause : le relief `tex/kit_n.jpg` gardait les plis fins et les points de pincement de la simulation de tissu.
- `outils/relief/compose.py` reçoit la largeur sous laquelle un pli est effacé (`flou`, 2,6 puis 8 points sur 1024) ; la hauteur des plis passe de 1,1 à 0,45 et agit aussi sur les ombres des creux. Commande : `python compose.py report.npz joueur.json kit_n.jpg 0.45 8`.
- Pente du tissu, médiane et 99e centile : 0,06 et 0,28 après. Regardé sur PC, accueil en portrait, ancienne et nouvelle image l'une sous l'autre : plus de ligne ni d'éventail, les coutures du bord restent.
- Reste : le maillot gonfle encore au ventre sur les joueurs lourds (forme, pas relief).

## v99 : maillot qui tombe droit sur les joueurs lourds

- Demande de Thibaut : « meilleurs maillots, encore plus réalistes ». Sur un joueur lourd le maillot faisait une poche sous le ventre et des bosses sur les côtés du dos ; dès 9 kg de plus que le poids habituel, le joueur avait un gros ventre.
- Cause : la corpulence grossissait surtout le ventre (`CORPS_CORPULENCE.BUSTE`, devant 0,88) et le tissu revenait vers le corps sous le ventre (`CORPS_TOMBE.RENTREE_LOURD` 0,3).
- Un joueur lourd est maintenant trapu : ventre devant 0,42 et largeur 0,17, poitrine élargie à 0,2 ; `RENTREE_LOURD` 0,1. Les joueurs au poids habituel ne changent pas.
- Tissu un peu moins mat : `CORPS_MATIERES.TISSU_RUGOSITE` 0,7 (0,8 avant ; à 0,58 des taches claires apparaissaient la nuit).
- `tenue.mjs` mesure de combien le maillot dépasse la poitrine au ventre : 7,3 cm en v98 au poids le plus fort (le contrôle échoue), 1,5 à 2 cm après, sur les 15 gabarits. Verdict : 4 cm au plus.
- Regardé sur PC : gros plans face, trois quarts, profil, dos, à l'arrêt et en course ; planches des gabarits ; accueil en portrait et en paysage, ancienne et nouvelle image l'une sous l'autre.
- Reste : au poids le plus fort le dos est large et les bras touchent le maillot ; manches larges ; col et bords de manches sans matière propre.

## v100 : scan, cheveux qui brillent et joueur qui parle

- Essai sur une vidéo d'un proche (gardée hors dépôt) : à contre-jour, il parle, baisse la tête, ne tourne jamais la tête.
- Cheveux bruns lus gris clair (155, 140, 125) : la lampe du plafond fait briller les mèches et `teinteCheveux` gardait la moitié la plus claire. Les points plus de `SCAN_MASQUES.ECLAT` (2) fois plus clairs que la médiane sont maintenant écartés : 100, 88, 77. C'est aussi la cause des « cheveux trop gris au soleil ».
- L'image gardée de face le montrait en train de parler. `tri.js` baisse la note d'une image selon l'ouverture de la bouche (`SCAN_TRI.BOUCHE`) : l'image gardée a la bouche fermée.
- Vidéo de Thibaut rescannée : mêmes images gardées, même écart (2 à 4,2 mm selon la vue), cheveux 61, 49, 41 puis 40, 29, 23, plus proches de la photo.
- Contrôle `regles_scan.mjs`, sur des images fabriquées : passe, et échoue sur la v99 (cheveux lus 168, 160, 150 ; bouche ouverte gardée).
- Reste sur cette vidéo : une seule vue (pas de profil, donc crâne et mâchoire peu fidèles), les images tête baissée ne servent pas, teint un peu moins rosé que la photo (149, 120, 107 contre 166, 120, 108 lus), cheveux encore un peu clairs, image de 576 points de large.

## v101 : visages des autres joueurs refaits avec le scan du jeu

- But : des coéquipiers et adversaires au niveau d'un visage scanné, pas des têtes moins bien faites que celle du joueur.
- Les 16 visages (8 hommes, 8 femmes) sont refabriqués par `outils/tete/cuire.mjs` à partir de `outils/tete/bots.json` : chaque image générée (SFHQ, aucune personne réelle) passe par le scan du jeu, masques, crâne et implantation compris. Texture de 1024 points au lieu de 768 ; la coupe est dans la fiche, `COUPE_JOUEUR` est vide.
- Fiches au nouveau format (`forme` complète) ; le chargeur lisait déjà les deux. Contrôles `tetes`, `coiffures`, `balance`, `pilosite`, `traits`, `scan`, `fidelite` adaptés.
- Poids : `donnees/visages` passe de 0,76 à 1,9 Mo. Mémoire : environ 70 Mo de plus pour 16 têtes (estimation, 1024² contre 768²) : à surveiller sur iPhone.
- Regardé sur PC : les 16 têtes tout autour, avec leur coupe ; accueil en portrait et en paysage.
- Reste : le n° 6 garde des marques rouges près des yeux, la n° 15 a les yeux très ouverts, la n° 12 regarde vers le bas ; couleur de cheveux de la n° 8 donnée à la main dans la liste.

## À améliorer
Dans l'ordre du plan : ambiance (avant-match, ralentis, public, appels des coéquipiers) ; passage en 11 contre 11 (8 contre 8 gardé en option) après mesure de fluidité sur iPhone ; jeu en ligne plus tard, sur demande.

- Après une perte de mémoire graphique, le public ne se redessine pas (déjà le cas en v70).
- Joueurs : dreads clairsemées, vues de près ; petites pointes visibles au bord des cheveux attachés.
- Yeux du jeu : blanc plus clair que sur une photo (pas d'ombre des paupières) ; à revoir avec la lumière.
- Scan : profondeur du nez encore imparfaite, un vrai profil (90°) la donnerait mais le repère ne le voit pas ; petites taches claires au coin des lèvres des barbus (déjà en v88).
- Scan du visage : lunettes, visage très tourné et cheveux sur le front pas encore essayés (visages générés seulement ; jamais de vraie photo dans le dépôt). Peau encore un peu plus foncée que le modèle sur photo sombre.
- Code : `couchesCheveux` et `poilTete` (`scan/tete.js`) ne servent plus qu'au crâne rasé, à retirer.
- Maillot : bord de manche dentelé sous le bras, vu de dos.
- Clubs : Bastion à renforcer si la faiblesse se confirme.
- Joueuses : le texte du sponsor est serré sur le buste.
- Courses : appuis encore imparfaits en course de côté rapide et au demi-tour.
- Fluidité : jamais mesurée sur un vrai iPhone.
- Réseau : three.js et les polices viennent d'Internet ; les mettre dans le dépôt permettrait de jouer hors ligne.
- Code : couper les fonctions trop longues sorties de `game.js` (`tick`, `events`, `hud`, `camera`, `pose`), ranger la fonction `update` de `joueurs/figure.js` et `index.html`.

## Outils
Les scripts de fabrication et de controle sont dans `clubpro/outils/` (voir LISEZMOI.md). Le jeu tourne sans eux. Depuis la v39, chaque livraison est un nouveau commit.

## Version 102 : lumière sur les joueurs, yeux et ombres

- Yeux : le blanc brillait plus que la peau, surtout la nuit et sur une peau foncée. L'œil ne recevait aucune ombre alors qu'il est au fond de l'orbite. Il en reçoit une maintenant (`CORPS_MATIERES.OEIL` : `OMBRE` 0,78, `LUEUR` 0,08). À 0,55 le regard devenait noir.
- Ombres des joueurs sur la pelouse : bord adouci en match (`VUE.OMBRES.match.flou` 2,6 ; 1 = bord net). Même coût : le moteur lit déjà le même nombre de points. À l'accueil, bord inchangé.
- Regardé sur PC : gros plans de trois joueurs de jour, le soir et la nuit, avant et après ; vue de jeu ; accueil en portrait et en paysage. Pas de contrôle automatique ajouté pour la clarté des yeux.
- Reste pour la lumière : côté du visage à l'ombre très sombre la nuit sur peau foncée ; de jour, joueurs un peu plats ; un visage des autres joueurs a les oreilles trop décollées.

## Version 103 : tenues avec finitions de maillot de football

- Retour de Thibaut (capture iPhone, joueur de dos en match) : corps et maillots « toujours pas » au niveau visé, à amener au réalisme des visages. Vu sur PC : maillot en bloc uni, short en aplat, rien qui distingue une tenue de football d'un t-shirt.
- `tex/kit_f.png` (nouveau, 28 Ko, fabriqué par `outils/relief/finitions.py` d'après le maillage de la tenue) : rouge = bords de manches et col, vert = bandes des flancs du maillot et du short, bleu = bas du short. Les bords sont les arêtes libres du tissu ; la bande du flanc passe au milieu de l'épaisseur du corps et finit en pointe sous le bras (en carré, elle faisait une tache sous le bras du gardien).
- `joueurs/tenue.js`, `peindreFinitions` : peint ces trois couches dans la couleur des liserés du club (`CORPS_TENUE.FINITIONS`, opacités). Vaut pour tous les clubs et le gardien.
- Relief du tissu (`tex/kit_n.jpg`) entre la v97 (« trop froissé ») et la v98 (plat) : `python compose.py report.npz joueur.json kit_n.jpg 0.62 6`. Pente médiane et 99e centile : 0,09 et 0,39 (0,06 et 0,28 en v98).
- Regardé sur PC : deux joueurs du club et le gardien sous cinq angles, de jour et de nuit ; six joueurs de trois clubs adverses ; accueil en portrait, ancienne et nouvelle image côte à côte ; match en portrait et en paysage.
- Reste, et c'est le vrai écart avec le niveau visé : la forme. Le maillot est une boîte droite aux manches raides, le short n'a pas de plis, bras et jambes manquent de dessin. Prochaine étape prévue : refaire la forme de la tenue d'après le tissu simulé dans Blender (manches qui suivent le bras, plis en vrai volume), pas seulement son relief peint. Bord de manche encore dentelé de près.

## Version 104 : manches qui suivent le bras

- Demande de Thibaut : corps et maillots au niveau des visages, en comparant à de vrais joueurs et aux jeux de football de référence ; « rendu pro », avec Blender s'il le faut.
- Écarts relevés, dans l'ordre de traitement : manches en ailes raides ; maillot en boîte droite ; short sans plis ; bras, avant-bras, mollets et genoux peu dessinés ; chaussettes et chaussures pauvres.
- Fait ici, le premier point : `CORPS_ATHLETE.MUSCLES`, table `manche` resserrée (hommes : jusqu'à -26 % du rayon au bord ; femmes : -20 %). La manche tombe le long du bras et serre le biceps, comme un maillot de match.
- `tenue.mjs`, 15 corps à trois poids, arrêt et course : 0 à 46 mailles étirées (limite 60), ventre 2 cm au plus. Regardé sur PC : planches de trois gabarits, deux joueurs sous cinq angles avant et après.
- Reste : une petite encoche au bord de la manche, de près ; dos bosselé au poids le plus fort ; tous les autres points de la liste.

## Version 105 : maillot ajusté d'après le tissu simulé dans Blender

- Demande de Thibaut : « rendu pro », avec Blender et ce qui existe en ligne. Cherché : modèles de tenues de football (licences « royalty free », non publiables dans un dépôt public), vêtements MakeHuman (déjà notre source), GarmentCode (outil de patrons, licence non vérifiée). Rien de réutilisable tel quel : on garde notre simulation (`outils/relief/`).
- Jusqu'ici le tissu simulé ne donnait que le relief peint (`kit_n.jpg`). Il donne maintenant aussi la forme : `outils/relief/drape.py` mesure, sommet par sommet, de combien le tissu simulé s'écarte de la tenue du jeu le long de la normale, et écrit `donnees/drape.json` (23 Ko, quarts de millimètre).
- `joueurs/drape.js`, `draper` : déplace chaque sommet de la tenue de cet écart (`CORPS_DRAPE.FORCE`), après `tomber` et `retenir`. Les normales ne changent pas : l'ombre des plis vient de `kit_n.jpg`, tiré de la même simulation.
- Bornes, sinon la peau perce (vu à l'image : épaule, col, arrière du short) : rien sur les manches, rien près du col et des épaules, 12 mm au plus vers le corps sur le buste, 3 mm sur le short.
- Effet : le maillot n'est plus une boîte, il suit la poitrine et la taille. `tenue.mjs`, 15 corps à trois poids : mailles étirées égales ou en baisse (46 au plus, 36 après), peau qui perce inchangée à 0,5 % près, saillie du ventre en baisse.
- Regardé sur PC : deux joueurs sous cinq angles avant et après, planches de trois gabarits à l'arrêt et en course.
- Reste : les plis vers le dehors sont presque tous perdus (la maille du jeu est trop grosse et le tissu simulé est plus près du corps que la tenue du jeu) ; short peu changé ; bras, jambes, chaussettes, chaussures.
- Contrôles : `verifier.mjs tout meme`, 39 sur 44, cinq délais dépassés sur un ordinateur chargé (`pannes`, `pannes paysage`, `rotation droitier`, `reperes paysage`, `heures portrait`). Relancés seuls : quatre passent ; `pannes` passe seul en 120 s (96 d'habitude) et bloque de la même façon sur la v104, donc sans lien avec le maillot. `pannes paysage` non relancé seul.

## Version 106 : le scan rend la mémoire du stade

- Retour de Thibaut sur iPhone (v104) : « dès que je lance un scan ça plante » ; son idée : couper le stade et les joueurs pendant le scan, mettre une animation, puis revenir.
- `repos` (`jeu/game.js`) retirait déjà l'équipe et baissait la définition, mais le stade, le public et le joueur restaient sur la carte graphique. `affichage/repos.js`, `rendreCarte` : toutes les textures et formes de la scène sont rendues à la carte ; three.js les renvoie à la première image après le scan. Les images calculées sur la carte (pelouse, reflets, gradins) restent : 13 Mo.
- Voile `#sVoile` (`index.html`) : fond sombre et visage en fil de fer animé, en CSS seulement, à la place du stade figé.
- Mesuré sur PC, accueil de jour : 140 Mo de textures et 31 Mo de formes rendus ; au retour, image identique, pas une texture de plus qu'avant.
- Contrôle `repos_scan.mjs` (portrait et paysage), ajouté à `verifier.mjs` ; sur la v105 il échoue (fichier absent).
- Pas essayé sur iPhone : c'est là que cela se juge. Si la page redémarre encore, le message au lancement suivant dit à quelle étape.
- Vu aussi en retirant la tenue : il n'y a pas de corps sous le maillot et le short (tête, cou, bras et genoux seulement). La carrure vient donc du vêtement, ce qui explique les torses trop larges sur des jambes fines. À refaire à partir d'un vrai corps d'athlète.
- Contrôles : `verifier.mjs tout meme`, TOUT EST BON, 46 contrôles en 857 s (ordinateur au calme ; les délais dépassés de la v105 ne reviennent pas).

## Version 107 : scan dans ses propres pages, une par étape

- Retour de Thibaut : le scan relançait encore l'application sur iPhone ; il demande de reprendre la méthode de son jeu de boxe, dont le
  scan tient sur le même téléphone.
- Le scan quitte le jeu : `scan/index.html` et `scan/page.js`, sans stade, ni joueurs, ni three.js. Une page par étape : images,
  contour de la tête, fabrication ; puis retour au jeu pour les réglages. Changer de page est la seule façon sûre de rendre la mémoire.
- `scan/travail.js` garde le travail entre deux pages (IndexedDB, clé `travail`, à côté de `liste`), en octets JPEG. Effacé une fois le
  visage gardé, refusé ou abandonné.
- Une étape trouvée « en cours » à l'ouverture a été coupée : elle reprend seule en plus léger (`SCAN_PAGES`), puis s'arrête avec un
  message. Coupé pendant la lecture, l'essai suivant garde des images plus petites. Si l'application rouvre sur le jeu, elle y renvoie.
- Vidéo (`scan/saisie.js`) : ouverte juste après le toucher, avant le téléchargement du moteur ; attente de l'image vraiment affichée.
- `scan/fabrique.js` : des vues à la fiche. `scan/ecran.js` ne garde que la liste et les réglages. Format des fiches inchangé (`m: 2`).
- Contrôle `scan_etapes.mjs` : parcours entier, aucune trace du jeu dans la page, coupures simulées à chaque étape, abandon, retour.
- Vérifié sur PC seulement. Sur iPhone : à essayer avec la vidéo, puis les photos, puis la caméra en direct.
