# Barre Rentrante — crédits et licences

Jeu de football pour téléphone, jouable dans le navigateur.

## Éléments tiers

| Élément | Source | Licence |
|---|---|---|
| Moteur 3D | three.js r170 (`jeu/tiers/three.module.min.js`, fichier d'origine du paquet npm `three@0.170.0`) | MIT |
| Corps, mains, peaux, cheveux, vêtements | MakeHuman et sa communauté | CC0 |
| Marche, attente, frappes, têtes | CMU Graphics Lab Motion Capture Database | usage libre, mention demandée |
| Courses, freinages, virages, gardien, tacles, volée, retourné, tête plongeante | Gameplay Football (Bastiaan Konings Schuiling), par le dépôt google-research/football | Unlicense (domaine public) |
| Repérage du visage (scan) | MediaPipe Face Landmarker, Google | Apache 2.0 |
| Découpe des cheveux et de la tête (scan) | MediaPipe Image Segmenter, modèles `hair_segmenter` et `selfie_segmenter`, Google (`scan/hair.tflite`, `scan/selfie.tflite`) | Apache 2.0 |
| Sons | Freesound (par FSD50K) et Wikimedia Commons, détail plus bas | CC0, CC BY 3.0, CC BY 4.0 |
| Lettres du logo | Barlow Condensed (Jeremy Tribby), modifiées | SIL Open Font License 1.1 |
| Têtes en 3D | ICT-FaceKit, USC Institute for Creative Technologies | MIT |
| Visages des autres joueurs | Images générées du jeu SFHQ, David Beniaguev (aucune personne réelle) | MIT |

Le détail figure aussi dans le jeu : Réglages, Crédits.

## Sons

Tous coupés, filtrés et mélangés par `outils/son/fabriquer.py` ; le résultat est `donnees/sons.json`. Licence lue dans les fiches de FSD50K 1.0 (jeu de données publié par l'équipe de Freesound, https://zenodo.org/records/4060432) pour les sons de Freesound, sur la page du fichier pour Wikimedia Commons et pour les dix enregistrements de ballon ajoutés en version 94 (127456, 788268, 813402, 555042, 433722, 37157, 428260, 446639, 261267, 420164), pris dans la version d'écoute publique en mp3. Textes : [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| Son | Auteur | Adresse | Licence |
|---|---|---|---|
| applause.wav | cognito perceptu | https://freesound.org/s/57587/ | CC0 1.0 |
| ball tap catch basketball.wav | shakaharu | https://freesound.org/s/88499/ | CC0 1.0 |
| small crowd yelling 'YEAH'.wav | Tomlija | https://freesound.org/s/99636/ | CC BY 3.0 |
| RoaringCrowd.wav | benfree | https://freesound.org/s/130568/ | CC0 1.0 |
| Running through grass | Slave2theLight | https://freesound.org/s/157037/ | CC BY 3.0 |
| BodyFall.wav | 000600 | https://freesound.org/s/187136/ | CC0 1.0 |
| Syracuse Dome Cheering.wav | jjhouse4 | https://freesound.org/s/201203/ | CC BY 3.0 |
| Heavy Impacts | RICHERlandTV | https://freesound.org/s/232358/ | CC BY 3.0 |
| Football Crowd - 3 Near miss 2- Southampton Vs Hull at Saint Mary's Stadium.wav | Quistard | https://freesound.org/s/237675/ | CC BY 3.0 |
| Football Crowd - Near miss Ooh 3 - Southampton Vs Hull at Saint Mary's Stadium.wav | Quistard | https://freesound.org/s/237682/ | CC BY 3.0 |
| Football Crowd - Near Miss ooh - Southampton Vs Hull at Saint Mary's Stadium.wav | Quistard | https://freesound.org/s/237683/ | CC BY 3.0 |
| Football Crowd - Near miss ooh 2 - Southampton Vs Hull at Saint Mary's Stadium.wav | Quistard | https://freesound.org/s/237684/ | CC BY 3.0 |
| SI SE PUEDE.wav | vinjatovix | https://freesound.org/s/240760/ | CC BY 3.0 |
| Football stadium fans are not happy with the referee | avakas | https://freesound.org/s/263680/ | CC BY 3.0 |
| soil_13c_sportshoes_run.wav | sturmankin | https://freesound.org/s/278927/ | CC0 1.0 |
| Blocking Arm With Hand | mmasonghi | https://freesound.org/s/321810/ | CC0 1.0 |
| Applause 07.wav | kwahmah_02 | https://freesound.org/s/324182/ | CC BY 3.0 |
| Applause 08.wav | kwahmah_02 | https://freesound.org/s/324189/ | CC BY 3.0 |
| Heavy Rain | maksinkster | https://freesound.org/s/329760/ | CC0 1.0 |
| boo 01.wav | Corsica_S | https://freesound.org/s/336997/ | CC BY 3.0 |
| Marching band drumming in parade | SoundsAreGr8 | https://freesound.org/s/340936/ | CC0 1.0 |
| Body fall_04.wav | Adam_N | https://freesound.org/s/346692/ | CC0 1.0 |
| Body fall_03.wav | Adam_N | https://freesound.org/s/346693/ | CC0 1.0 |
| Body fall_02.wav | Adam_N | https://freesound.org/s/346694/ | CC0 1.0 |
| Body fall_01.wav | Adam_N | https://freesound.org/s/346695/ | CC0 1.0 |
| PUNCH-BOXING-02.wav | newagesoup | https://freesound.org/s/348243/ | CC0 1.0 |
| PUNCH-BOXING-01.wav | newagesoup | https://freesound.org/s/348244/ | CC0 1.0 |
| VSH-10-fist-thump-metal pipe-short.wav | newagesoup | https://freesound.org/s/369081/ | CC0 1.0 |
| Maraca_05.aif | _vk | https://freesound.org/s/369419/ | CC0 1.0 |
| Thump; close.wav | TylerAM | https://freesound.org/s/389665/ | CC0 1.0 |
| Crowd Cheer | FoolBoyMedia | https://freesound.org/s/397434/ | CC0 1.0 |
| metallic thumps.wav | eardeer | https://freesound.org/s/400866/ | CC0 1.0 |
| crowd_warmup.wav | djnicke | https://freesound.org/s/410866/ | CC0 1.0 |
| soccer training 01.wav | klankbeeld | https://freesound.org/s/127456/ | CC BY 4.0 |
| Soccer Ball Kick Dribble in Grass | amsaenz03 | https://freesound.org/s/788268/ | CC0 1.0 |
| Soccer ball kick | Luisa_Sanchez | https://freesound.org/s/813402/ | CC0 1.0 |
| Soccer Ball Kick | bittermelonheart | https://freesound.org/s/555042/ | CC0 1.0 |
| Soccer Kicking a football | dersuperanton | https://freesound.org/s/433722/ | CC BY 4.0 |
| soccer kick 02.wav | volivieri | https://freesound.org/s/37157/ | CC BY 4.0 |
| 45-Kicking Soccer Ball Shoe.wav | Leoctiurs | https://freesound.org/s/428260/ | CC BY 4.0 |
| Ball Kick | Nicolas4677 | https://freesound.org/s/446639/ | CC0 1.0 |
| Soccer Kick.wav | musita182 | https://freesound.org/s/261267/ | CC0 1.0 |
| 07 Football - Goalpost.wav | 14GPanskaValaChristoffer | https://freesound.org/s/420164/ | CC BY 4.0 |
| Referee whistle blow, gymnasium | SpliceSound | https://commons.wikimedia.org/wiki/File:218318_splicesound_referee-whistle-blow-gymnasium.wav | CC0 1.0 |
| Football Austria vs. Sweden | Torsten Nilsson, Work With Sounds | https://commons.wikimedia.org/wiki/File:WWS_FootballAustriavs.Sweden.ogg | CC BY 4.0 |

## Données personnelles

Le scan du visage est calculé sur l'appareil et gardé dans le navigateur du joueur. Aucune image n'est envoyée.
