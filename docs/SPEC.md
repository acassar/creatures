# Spec de Créature

Document de référence du jeu. Il dit ce que le jeu **doit** faire. Le code, les
tests, le [README](../README.md) et le guide intégré s'y conforment.

## Comment l'utiliser

- Chaque règle a un identifiant stable (`XP-03`). On ne le réutilise jamais : une
  règle supprimée laisse son numéro vide, une règle nouvelle prend le suivant.
- Un changement de comportement **respecte la spec**, ou la **modifie à la demande
  du propriétaire du projet**, dans la même PR. Une demande de nouveauté vaut pour
  les règles qu'elle vise, pas pour les autres.
- Une règle non écrite ici n'est pas libre pour autant : si le code la tient, on la
  garde et on l'ajoute.
- Les tests qui vérifient une règle portent son identifiant dans leur titre
  (`[XP-03]`). Les valeurs du [tableau des constantes](#constantes) sont comparées
  au code par `tests/spec.test.ts`.
- Seules les sections 1 à 13 décrivent le comportement actuel.
  [Intentions](#intentions-non-codées) et [Écarts](#écarts-connus) n'autorisent
  aucun code : il faut la demande du propriétaire.

## Constantes

| Constante (`src/core/rules.ts`) | Valeur |
|---|---|
| `AUTO_XP_PER_DAY` | 100 |
| `DAILY_CAPS.care` | 60 |
| `DAILY_CAPS.outings` | 40 |
| `DAILY_CAPS.friends` | 40 |
| `CARE_POINTS_PER_XP` | 3 |
| `TOY_POINTS` | 10 |
| `TOY_POINTS_STEP` | 2 |
| `TOY_POINTS_MIN` | 2 |
| `TOY_FRESH_MS` | 1800000 |
| `OUTING_XP.garden` | 10 |
| `OUTING_XP.forest` | 20 |
| `OUTING_XP.beach` | 30 |
| `OUTING_EGG_ODDS.garden` | 0.005 |
| `OUTING_EGG_ODDS.forest` | 0.015 |
| `OUTING_EGG_ODDS.beach` | 0.03 |
| `OUTING_EGG_EVERY_MS` | 604800000 |
| `MEETING_XP` | 20 |
| `DAILY_MEETINGS` | 3 |
| `TREAT_XP` | 10 |
| `EGG_EVERY_XP` | 1200 |
| `HATCH_MS` | 3600000 |
| `FIRST_HATCH_MS` | 60000 |
| `MAX_SHOWN` | 3 |
| `MAX_NAME` | 20 |
| `MAX_FRIENDS` | 50 |
| `LETTER_MAX` | 200 |
| `MAX_LETTERS` | 20 |
| `ALERT_MAX` | 20 |
| `IDLE_AFTER_SECONDS` | 300 |
| `REQUEST_BELOW` | 30 |
| `NIGHT_FROM` | 22 |
| `NIGHT_TO` | 8 |
| `NIGHT_DRAIN` | 0.5 |
| `AWAKE_SECONDS` | 300 |
| `CELEBRATE_SECONDS` | 8 |
| `UNIQUE_ODDS` | 0.5 |
| `STAGE_XP.baby` | 60 |
| `STAGE_XP.child` | 1500 |
| `STAGE_XP.teen` | 4000 |
| `STAGE_XP.adult` | 9000 |
| `STAGE_XP.senior` | 18000 |
| `APTITUDE_MINUTES` | 300 |
| `FUSION_COUNT` | 3 |
| `FUSION_COSMETIC_ODDS` | 0.6 |
| `TRIO_FUSION_ODDS` | 0.05 |
| `RARE_SOUVENIR_ODDS` | 0.1 |
| `APTITUDE_SHARE` | 0.2 |
| `BORED_AFTER` | 900 |
| `SULK_AFTER` | 1800 |
| `ANGRY_AFTER` | 3600 |
| `LONG_DAY_SECONDS` | 14400 |

## 1. Principes

- **GEN-01** Une créature ne part jamais, ne meurt pas et ne régresse pas. Négligée,
  elle réclame, s'ennuie, boude, se fâche. L'XP n'est jamais retirée.
- **GEN-02** Le serveur et les autres joueurs reçoivent le minimum d'informations
  personnelles (voir [Vie privée](#12-vie-privée-et-sauvegarde)).
- **GEN-03** L'XP est la même sur PC et sur téléphone, comptée une fois par partie.
- **GEN-04** Le hasard du tirage n'est pas contournable : aucune mécanique ne choisit
  l'espèce ou la couleur d'un œuf, ni ne favorise ce qui manque à la collection.
- **GEN-05** Le mobile est la page web servie par le serveur (PWA). Pas d'appli
  Android ni d'extension VS Code ; le serveur refuse l'appareil `vscode`. Le jeu
  marche entièrement sans PC.
- **GEN-06** Pas de mode triche.

## 2. XP et âges

- **XP-01** 100 XP par jour arrivent seuls, application fermée ou en pause comprises,
  au prorata du temps écoulé, dès qu'il y a au moins une créature (même en œuf).
- **XP-02** Jusqu'à 140 XP de plus par jour (date locale de l'appareil qui mène) :
  soins 60, sorties 40, amis 40. Chaque source a son propre plafond ; au-delà, le
  geste agit mais ne rapporte rien.
- **XP-03** L'activité au PC (temps actif, programme utilisé) ne donne aucune XP.
- **XP-04** Chaque gain va en entier à **chaque** créature affichée et éclose, y
  compris en sortie, et une fois au compteur du joueur (prochain œuf). Une créature
  au repos ne gagne rien ; un œuf ne grandit qu'avec le temps.
- **XP-05** Âges, selon l'XP propre : œuf 0, bébé 60, enfant 1 500, ado 4 000,
  adulte 9 000, senior 18 000.
- **XP-06** L'interface montre l'XP de la créature, les gains du jour source par
  source, et la progression vers le prochain œuf avec les jours restants (en prenant
  tout, et sans rien faire).

## 3. Œufs

- **OEUF-01** À la première connexion, l'accueil propose « Nouvelle partie » ou « Se
  connecter » (CPT-06). Nouvelle partie : un pseudo et un œuf parmi trois (rond,
  élancé, pointu). Leurs raretés sont tirées une seule fois, enregistrées et
  visibles ; le contenu reste une surprise. C'est le seul choix d'œuf du jeu.
- **OEUF-02** Un œuf tous les 1 200 XP du joueur, sans limite de nombre de
  créatures. Une longue absence peut en donner plusieurs d'un coup.
- **OEUF-03** Un œuf **affiché** éclot seul en 1 h, application ouverte ou fermée ;
  le tout premier en 1 min (l'œuf offert pour le Discord,
  CPT-04, arrivé entre-temps, ne le ralentit pas). Un œuf au repos n'avance pas, **c'est voulu** : arrivé
  quand 3 créatures sont affichées, il attend qu'on l'affiche. Il se fissure dans le
  dernier tiers.
- **OEUF-04** Un œuf a une rareté : commun 65 %, rare 24 %, épique 9 %, légendaire
  2 %. Elle règle les chances de l'espèce et de la couleur, et son allure.
- **OEUF-05** Une sortie peut rapporter un œuf en plus (jardin 0,5 %, forêt 1,5 %,
  plage 3 %), au plus un tous les 7 jours pour toute la partie. Sa rareté est tirée
  comme les autres.
- **OEUF-06** Un nouvel œuf est affiché s'il reste une des 3 places, sinon au repos.
- **OEUF-07** Un œuf ne révèle jamais son espèce (ni nom, ni image, ni nom imposé).
  Il peut recevoir un nom du joueur.

## 4. Espèces et raretés

- **RARE-01** 4 communes (éléphant, chat, grenouille, canard), 4 rares (renard,
  axolotl, hibou, lama), 2 épiques (panda roux, pieuvre), 1 légendaire (dragon) et
  la créature mystère (unique).
- **RARE-02** La rareté porte sur l'espèce **et** sur la couleur (commune, rare,
  épique, légendaire), tirées séparément avec la table de l'œuf (sauf la créature
  mystère, MYS-01) :

  | Œuf | Commune | Rare | Épique | Légendaire |
  |---|---|---|---|---|
  | Commun | 70 | 22 | 7 | 1 |
  | Rare | 50 | 35 | 12 | 3 |
  | Épique | 30 | 40 | 24 | 6 |
  | Légendaire | 10 | 35 | 40 | 15 |

- **RARE-03** Dans une rareté, les espèces sont équiprobables. Doublons possibles ;
  une espèce rare peut ne jamais venir.
- **RARE-04** La couleur est visible à l'éclosion. Une épique scintille (2 éclats),
  une légendaire davantage (4).
- **RARE-05** L'éclosion est animée selon la rareté qui se voit (la plus haute de
  l'espèce et de la couleur) : l'œuf tremble puis éclate, plus longtemps et avec plus
  d'effets d'un cran à l'autre (commune 2,8 s, rare 4 s, épique 5,6 s, légendaire
  7,4 s). Elle se montre une fois, quand la créature est visible : un œuf éclos
  application fermée ou au repos éclate sous les yeux au retour. Le premier appareil
  qui l'a montrée le note dans la partie, et tous montrent alors la créature éclose.
  Elle attend aussi que le joueur soit actif. Tant qu'aucun ne l'a montrée, elle reste
  partout un œuf jusqu'à la fin de l'éclosion, sauf partie sur un autre écran.
  Encore en œuf, elle l'est partout (écran, compagnons, carnet, menus) : elle ne court pas, ne joue pas, ne se sert pas
  au carton, ne s'offre ni ne s'envoie chez un ami ; à l'écran, elle ne se touche pas
  et son menu ne s'ouvre pas non plus par la liste des compagnons. Si l'appareil demande moins d'animations, l'éclosion et les tours ne
  sont pas joués.
- **RARE-06** Au-delà de la commune, la même rareté anime aussi les joies (caresse,
  repas, jeu, fête), un tour fait de soi-même toutes les 15 à 35 s d'humeur contente,
  et une traînée à la marche : bond et anneau (rare), pirouette (épique), salto et
  gerbe dorée (légendaire).

## 5. La créature mystère

- **MYS-01** C'est le chien (`dog` dans `species.ts`), d'espèce « unique » : 0,5 % de
  chance par œuf, quelle que soit sa rareté, pris sur les communes. Il n'a qu'une
  rareté : pas de variantes de couleurs (une autre couleur sauvegardée ou reçue est
  ramenée à la sienne), et une seule case au carnet.
- **MYS-02** Obtenue une fois, elle ne sort plus, même offerte ensuite ou sur une
  autre copie de la partie. Reçue en cadeau, elle compte comme obtenue.
- **MYS-03** **Ne jamais la présenter à un joueur qui ne l'a pas obtenue** : ni nom,
  ni image, ni silhouette reconnaissable dans l'appli, le guide, les aides ou les
  textes destinés aux joueurs. Au plus « créature mystère ». Cette spec, le code et
  les tests s'adressent aux développeurs. Seule exception : elle se
  montre telle quelle à un ami qui ne l'a pas quand elle lui rend visite ou lui porte
  une friandise ou une lettre.
- **MYS-04** Une fois éclose, elle porte un nom imposé et ne se renomme pas.
- **MYS-05** Elle pue souvent, attire les mouches par moments et fait des crottes
  (première après 1 à 3 min, puis toutes les 4 à 8 min, 3 au plus à l'écran, 15 min
  de vie) qu'on ramasse d'un clic. Pas de crotte endormie (ni la nuit), tenue, en voyage ou en
  scène. C'est un spectacle : rien n'est enregistré ni ne change le jeu.
- **MYS-06** Elle a ses propres animations, au-dessus de la légendaire (RARE-05,
  RARE-06) : éclosion de 11,5 s avec faux calme, arc-en-ciel, confettis, traces de
  pattes, mouches et son nom en grand ; ensuite des tours et des traces de pattes à
  elle. Rien n'en paraît ailleurs que sur la créature elle-même (MYS-03).

## 6. Soins et humeurs

- **SOIN-01** Deux jauges de 0 à 100 : satiété et amusement. Elles baissent en
  continu, application ouverte, fermée ou en pause, jusqu'à 0.
- **SOIN-02** Rythme « normal » : de 100 à 30 en 6 h (satiété) et 4 h 48
  (amusement). « Calme » : 3 fois plus lent ; « exigeant » : 2 fois plus rapide. Ce
  réglage est propre à chaque appareil ; celui du meneur s'applique. Ces durées sont
  celles du jour (la nuit : SOIN-08). Les réglages annoncent environ 2, 6 ou 11
  demandes par jour (soignée dès qu'elle réclame, réveillée).
- **SOIN-03** Sous 30, la créature réclame. Un œuf ne réclame rien.
- **SOIN-04** Seule une créature au repos a ses jauges figées. En sortie, elles
  baissent comme à la maison ; elle ne réclame et ne boude qu'une fois rentrée.
- **SOIN-05** Nourrir remplit la jauge. Jouer, c'est lancer la balle ou un objet du
  carton (JEU-01) : il n'y a pas de bouton, et l'amusement remonte d'une part
  (JEU-05). L'un et l'autre effacent la bouderie et la rendent joyeuse un moment.
  Possible seulement si elle est affichée, éclose et à la maison.
- **SOIN-06** Tout soin rapporte selon la quantité remplie, sans seuil : 1 XP pour 3
  points de jauge, arrondi en dessous (plafond 60 par jour).
- **SOIN-07** Caresser anime la créature sans rien changer à la partie, ni la
  réveiller.
- **SOIN-08** De 22 h à 8 h, à l'heure de l'appareil, les jauges baissent deux fois
  moins vite : la créature dort. En sortie aussi (SOIN-04).
- **SOIN-09** La nuit, une créature à la maison dort : elle ne réclame pas, ne se
  promène pas, ne joue pas avec les autres et rien n'est compté comme ignoré. La
  nourrir, jouer avec elle ou lui faire manger une friandise la réveille 5 min : les
  jauges baissent alors au rythme du jour, puis elle se rendort. Une créature en
  visite chez un ami ne dort pas la nuit chez lui.
- **HUM-01** Demande ignorée, comptée en temps d'activité : réclame, puis s'ennuie
  (15 min), boude (30 min), se fâche (1 h).
- **HUM-02** Après 24 h ou plus sans que la partie ait vécu (application fermée), elle
  boude si elle réclame à ce moment-là.
- **HUM-03** Après 5 min sans activité, toutes dorment ; au retour les créatures
  écloses font la fête 8 s, puis se rendorment s'il fait nuit
  (SOIN-09). Un jeu au premier plan compte comme actif, même sans
  clavier ni souris.
- **HUM-04** Quand rien ne manque, l'humeur change toutes les 2 à 5 min d'activité,
  jamais deux fois la même : joyeuse, curieuse, joueuse, câline, rêveuse ;
  concentrée (code), surexcitée (jeu), elle danse (musique), fatiguée (22 h à 6 h,
  ou après 4 h d'activité), grognon (une jauge sous 55). Danse, concentration et
  excitation cessent avec ce qui les a causées.
- **HUM-05** Elle se promène quand elle est joyeuse, curieuse, joueuse, câline,
  surexcitée, grognon ou réclame ; sinon elle reste sur place. Boudeuse, elle tourne
  le dos. Une demande s'affiche en bulle (pomme ou balle).

## 7. Aptitudes, activité et apparence

- **ACT-01** Sur PC (Windows), le programme au premier plan donne une catégorie :
  code, jeu, création ou autre. S'y ajoutent l'inactivité et la musique en lecture.
  Les jeux sont reconnus par leur dossier de boutique, hors lanceurs, plus la liste
  ajoutée à la main.
- **ACT-02** Le téléphone ne détecte rien : seul un toucher sur la page dit qu'on est
  là.
- **ACT-03** La pause arrête la détection (le programme n'est plus lu), les humeurs
  et les aptitudes, pas les jauges, l'XP automatique ni les sorties.
- **ACT-04** Plusieurs appareils : c'est le plus récemment utilisé, de préférence
  avec une catégorie connue, qui donne l'activité ; la musique de n'importe lequel
  compte.
- **APT-01** Chaque créature affichée cumule ses minutes actives par aptitude (code,
  jeu, création, musique).
- **APT-02** Une aptitude se voit à partir de 300 min et de 20 % du total ; elles se
  mélangent. Accessoires à partir de l'enfance : lunettes (code), casque (jeu), béret
  (création), notes (musique).
- **APT-03** Un cosmétique porté prend la place de l'accessoire d'aptitude au même
  endroit : au visage, sur les lunettes ; casquette, fleur, couronne ou chapeau (de
  paille, à pompon, de fête, de magicien, de pirate, auréole) sur le béret.

## 8. Sorties, objets et carton

- **SORT-01** Jardin 1 h (10 XP), forêt 3 h (20), plage 6 h (30), en temps réel,
  application fermée comprise.
- **SORT-02** Une seule créature dehors à la fois pour toute la partie. Il faut
  qu'elle soit affichée et éclose. Partie ailleurs, elle est d'abord rappelée.
- **SORT-03** Dehors : absente de l'écran et de chez les amis, pas de soin ni de
  friandise. Ses jauges baissent (SOIN-04).
- **SORT-04** Rappelée avant l'heure, elle rentre les mains vides et sans XP.
- **SORT-05** Au retour : un objet (et le cosmétique du trio, OBJ-05), l'XP, une fête, une annonce, et la trouvaille
  posée au carton. Peut-être un œuf (OEUF-05). L'annonce, touchée sur un appareil, ne
  se montre plus sur aucun autre. Touchée, elle ouvre le menu de
  la créature (la liste des compagnons si elle se repose), qui redit ce qu'elle a
  rapporté jusqu'à sa fermeture.
- **SORT-06** Après les trois lieux, une case « ? » marquée « Bientôt » annonce que
  d'autres se préparent. Elle ne se touche pas.
- **OBJ-01** Accessoire avec 15 % (jardin), 35 % (forêt) ou 60 % (plage) de chance,
  sinon un souvenir du lieu : 45 % pour chacun des deux communs, 10 % pour le rare. Un
  accessoire déjà possédé (rangé ou porté) n'est jamais rapporté de nouveau.

  | Lieu | Souvenirs (le dernier est rare) | Accessoires | Cosmétique ★ du trio |
  |---|---|---|---|
  | Jardin | trèfle, plume, bille | nœud, fleur | chapeau de paille |
  | Forêt | gland, champignon, pomme de pin | fleur, écharpe, casquette | cape de feuilles |
  | Plage | coquillage, étoile de mer, verre poli | casquette, lunettes, couronne | bouée |

- **OBJ-02** Quatre emplacements : chapeau, visage, cou, corps. Une créature porte au
  plus un cosmétique par emplacement ; l'ancien retourne au carton. Toutes les espèces
  portent tout. Les objets ne se portent pas. 999 exemplaires au plus par objet.
- **OBJ-04** Objets et cosmétiques ont une rareté : commun, rare, épique, légendaire.

  | Emplacement | Commun | Rare | Épique | Légendaire |
  |---|---|---|---|---|
  | Chapeau | nœud, fleur, casquette | couronne, bonnet à pompon, chapeau de fête | chapeau de paille ★, chapeau de magicien, chapeau de pirate | auréole |
  | Visage | | lunettes de soleil, lunettes rondes, moustache | masque de héros | lunettes étoilées |
  | Cou | écharpe | nœud papillon, grelot | collier de perles | médaille d'or |
  | Corps | | sac à dos, pull rayé | cape de feuilles ★, bouée ★, cape de héros, petite armure | ailes de fée |
  | Objets | souvenirs communs | bille, pomme de pin, verre poli, toupie, cerf-volant, petit bateau, message en bouteille, lanterne, clochette | boule à neige, boîte à musique, carte au trésor, perle géante | étoile en bocal, lampe magique |

- **OBJ-05** Trio : les trois souvenirs d'un lieu une fois au carnet (même donnés ou
  fusionnés depuis, ou reçus d'un ami), la sortie suivante qui rentre de ce lieu
  rapporte son cosmétique ★, en plus de sa trouvaille. Une seule fois par partie. Ce
  cosmétique et son nom se marquent « ★ », avec un cadre en pointillés au carnet.
- **OBJ-06** Deux carnets dans Collection, « Objets » (21) et « Cosmétiques » (27) :
  ce qu'on a eu au moins une fois reste coché, même donné ou fusionné ; le reste est
  une silhouette sans nom, avec sa rareté et comment l'avoir.
- **FUS-01** Trois objets identiques du carton (hors légendaires ; jamais un
  cosmétique) se fusionnent en une trouvaille. Aucune garantie contre la malchance.
  Tant que l'envoi d'un objet reste sans réponse, un de ses exemplaires ne compte
  pas. Depuis un appareil qui suit, c'est le meneur qui tire.
- **FUS-02** La rareté obtenue, jamais plus basse que celle fusionnée :

  | Fusion | Rare | Épique | Légendaire |
  |---|---|---|---|
  | Souvenir commun du jardin | 90 | 9 | 1 |
  | Souvenir commun de la forêt | 85 | 13 | 2 |
  | Souvenir commun de la plage | 78 | 18 | 4 |
  | Objet rare | | 85 | 15 |
  | Objet épique | | 65 | 35 |

- **FUS-03** Puis 60 % de cosmétique, 40 % d'objet, à chances égales dans la rareté :
  seulement ceux qui ne viennent ni des lieux ni des trios, et jamais l'objet fusionné.
  Avec des objets rares, 5 % des fusions donnent d'abord le cosmétique ★ d'un trio
  déjà débloqué.
- **FUS-04** La fusion s'anime dans le carton ouvert : les trois objets tournent de
  plus en plus vite en se rejoignant, puis la trouvaille surgit à la couleur de sa
  rareté, plus longtemps et avec plus d'effets d'un cran à l'autre (rare 1,5 s,
  épique 2 s, légendaire 2,8 s avant de surgir). Jusque-là, ni son nom ni son
  exemplaire ne paraissent dans la liste, et aucune autre fusion ne se lance. Toucher
  l'animation l'abrège. Seul l'appareil qui a demandé la fusion la montre ; si
  l'appareil demande moins d'animations, le résultat s'affiche directement.
- **OBJ-03** Le carton est posé au sol, déplaçable ; sa place est propre à
  l'appareil. Le toucher l'ouvre (sur PC, son menu s'ouvre juste au-dessus de lui) ; « Mettre » fait venir la créature se servir. Sur
  PC, le menu général permet de le cacher et de le faire revenir ; ce choix est
  propre à l'appareil et gardé au redémarrage. Caché, son contenu reste.

- **JEU-01** Tout ce que contient le carton (objet ou cosmétique) se lance, ainsi que la
  balle que chacun y trouve (elle ne se donne, ne se fusionne ni ne se porte) : on le glisse
  hors de la liste du carton ouvert, au doigt ou à la souris, et l'élan du geste
  l'envoie. Au doigt, le geste part de côté ou en biais : de haut en bas, il fait
  défiler la liste sans rien lancer. Il tombe, rebondit au sol et sur les bords, et se
  rattrape pour le relancer. Un seul à la fois. Lâché sur le carton, il y rentre.
- **JEU-02** Les créatures présentes, écloses et libres (les siennes et les
  visiteuses) courent après et le poussent, même endormies, boudeuses, fâchées ou en
  pause. Celles qui sont occupées (soin, course, voyage) ne jouent pas.
- **JEU-03** Après 6 touches ou 20 s, la plus proche le rapporte au carton. Sans
  personne pour jouer, il rentre seul après 4 s.
- **JEU-04** Un objet lancé n'est jamais perdu : il reste compté dans le carton.
  Chaque écran ne montre que le sien.
- **JEU-05** Au premier coup qu'elle lui donne à chaque lancer, une créature à soi
  gagne 10 points d'amusement (XP selon SOIN-06). Relancer le même objet rapporte 2
  points de moins à chaque fois, jusqu'à 2 ; en changer, ou le laisser 30 min,
  redonne 10. Ce compte est propre à l'écran. Les visiteuses jouent sans rien y
  gagner chez leur maître.

## 9. Affichage, écrans et animations

- **AFF-01** 3 créatures affichées au plus, au moins une. Les autres se reposent,
  figées (ni XP, ni jauges, ni éclosion, ni aptitudes).
- **AFF-02** Deux menus distincts. Toucher une créature ouvre **son** menu (soins,
  nom, sortie, voyage). Le **menu général** a Collection (mes compagnons, prochain
  œuf, carnet, objets, cosmétiques), Amis et Réglages (avec le bouton « Mon compte »,
  CPT-08) ; il s'ouvre en relançant l'appli ou par l'icône
  près de l'horloge sur PC, par le bouton « Menu » sur la page, et partout par le bouton
  « Menu » du menu d'une créature, qui le remplace. « Mes compagnons »
  ouvre aussi le menu de chaque créature affichée, même absente de l'écran, et dit
  où elle est. Toucher à côté, Échap ou « retour » ferme. Une créature se fait
  glisser. Sur PC, le menu général se déplace aussi, en faisant glisser son en-tête,
  sans sortir de la bande (BUR-01) ; sa place est propre à l'appareil et gardée au
  redémarrage. Tant qu'un plein écran couvre cette place, il revient à sa place
  d'origine.
- **AFF-03** Nom d'une créature : 20 caractères au plus, vide = nom de l'espèce. Il
  suit la synchro. Les amis le voient quand la créature est chez eux (visite, friandise
  ou lettre qu'elle porte) : à côté du pseudo de son maître et en tête de son panneau.
- **AFF-04** Le carnet montre les espèces et couleurs **écloses**, avec l'âge le plus
  avancé ; le reste est en silhouette, et la créature mystère non obtenue n'est qu'un
  « ? » (MYS-03).
- **AFF-06** Après les espèces, le carnet a une case « ? » marquée « Bientôt » :
  d'autres créatures se préparent. Elle ne compte pas dans les totaux.
- **AFF-05** Le menu général a un bouton « Rejoindre le Discord », sur PC et sur la
  page : il ouvre l'invitation au serveur du jeu dans le navigateur. L'accueil de la
  première connexion (OEUF-01) présente aussi le serveur, avec le même bouton.
- **AFF-07** Petits sons, **coupés par défaut** : « Sons » dans les réglages, choix
  propre à l'appareil. Caresse et autres joies, repas, jeu, fête, demande, éclosion
  (plus riche avec la rareté ; la créature mystère a le sien), retour de sortie,
  cadeau ou lettre qui arrive. Rien pour des créatures cachées, sous un plein écran ou
  page masquée. Le navigateur n'ouvre le son qu'après un premier toucher ou clic.
- **AFF-08** Le numéro de version est écrit en petit en bas de chaque menu (menu
  général, menu d'une créature, carton). L'onglet Réglages le donne sur sa ligne
  « Version » (MAJ-01).
- **AFF-09** Quand des créatures ou le carton se superposent, toucher ou cliquer de
  nouveau au même endroit dans la seconde passe à ce qui est derrière, puis reboucle,
  même si le menu ouvert recouvre l'endroit.
- **BUR-01** Bureau : bande transparente au bas des écrans côte à côte, au-dessus de
  la barre des tâches ; les clics traversent hors des éléments du jeu.
- **BUR-02** Un plein écran cache les créatures de son moniteur.
- **BUR-03** « Cacher les créatures » (menu général) : elles continuent de vivre ; retour par
  l'icône près de l'horloge. Menu de l'icône : afficher ou cacher, réglages, pause,
  quitter.
- **BUR-04** Une seule instance ; relancer l'appli fait réapparaître les créatures
  cachées et ouvre le menu général. Celles parties ailleurs y restent.
- **DEP-01** Plusieurs moniteurs : elles passent de l'un à l'autre. Plusieurs
  appareils synchronisés : les écrans forment une rangée, de gauche à droite,
  réordonnable ; une créature est sur un seul écran à la fois.
- **DEP-02** D'elle-même (au bout de 45 s sur place) ou poussée contre un bord, elle
  passe à l'écran voisin, avec départ et arrivée synchronisés.
- **DEP-03** Ordre « va là » : un moniteur, un écran ou un ami, pour N minutes ou
  jusqu'à nouvel ordre ; elle marche jusqu'au bord. Elle peut être rappelée. Un
  écran éteint ne reçoit rien.
- **DEP-04** Sur le serveur, l'ordre des écrans et les ordres survivent au
  redémarrage ; à la fin d'un ordre, elle rentre à l'accueil (écran du meneur).
- **SCN-01** Deux créatures écloses, de bonne humeur et libres jouent ensemble (pas
  pendant qu'un objet est lancé, JEU-02) :
  salut (d'abord), balle, goûter, danse, saute-mouton, poursuite, sieste. Toutes les
  8 à 18 s avec un ami, 90 à 240 s entre compagnons. Rien n'est enregistré.

## 10. Amis, rencontres et cadeaux

- **AMI-01** Les amis passent par le serveur, le même pour tous. Code d'ami de 12
  caractères, qui ne permet pas de retrouver le code de synchro ; 50 amis au plus.
  Rien ne se voit avant que les deux se soient ajoutés, et « Ajouter un ami » le dit :
  chacun copie son code, l'envoie à l'autre et colle celui qu'il reçoit.
- **AMI-02** Un ami voit le pseudo, l'apparence et le nom (AFF-03) des créatures
  qu'on lui envoie (parmi les affichées, hors sortie), ce qu'on lui envoie (cadeaux, lettres) et si
  l'appli est ouverte (« en ligne » ou « absent »). Rien d'autre.
- **AMI-03** On envoie une créature à un ami, même absent : elle l'attend chez lui et il
  la trouve en ouvrant l'appli. La durée d'un ordre court dès l'envoi (DEP-03). L'hôte
  peut la renvoyer. Retirer un ami la fait rentrer.
- **AMI-04** Visiteurs : 6 au plus, sur l'écran d'accueil. Caresser, nourrir ou jouer
  avec eux n'agit que chez l'hôte.
- **AMI-05** Rencontre : automatique quand une créature d'un ami est chez nous, ou la
  nôtre chez lui, si l'on est actif et pas en pause. Une par ami et par jour, 3 par
  jour, 20 XP (dans le plafond des amis). Toutes en sortie : elle reste à faire.
- **AMI-06** Rencontre en vrai (code à 4 chiffres, 3 min, petit cadeau) : règles et
  serveur conservés, **retirée de l'interface**. 5 essais manqués au plus par code.
- **CAD-01** Friandise : à volonté, vers un ami même absent, portée par une créature
  s'il y en a une de libre. Chez le destinataire, la créature de l'ami la dépose ; le
  carton brille, on lit le mot, « Merci », une créature libre la mange : satiété
  pleine et 10 XP (plafond des amis).
- **CAD-02** Le carton garde 12 friandises ; la plus ancienne laisse sa place.
- **CAD-03** Le serveur garde les cadeaux jusqu'à l'ouverture : 30 au plus par
  joueur, dont 5 d'un même ami. Un cadeau ne s'ouvre qu'une fois et ne quitte
  l'expéditeur que si le serveur l'a reçu. Sans réponse en 5 s, l'envoi d'un objet ou
  d'un œuf reste en attente sur l'appareil, qui le renvoie jusqu'à la réponse ; le
  serveur ne le livre qu'une fois, puis le sort de l'envoi s'annonce. S'il n'est
  plus à offrir (œuf éclos), il ne part plus : on demande seulement s'il était
  arrivé. Pendant ce temps, aucun autre objet ni œuf ne
  part de cet appareil.
- **CAD-04** Objet offert (un cosmétique non porté ou un objet) : un exemplaire par
  envoi, depuis « Options » d'un ami ou en touchant l'objet dans le carton, même vers
  un ami absent. Une créature libre, s'il y en a une, va le prendre au carton et sort
  de l'écran avec, puis revient. Mis sur une créature pendant l'envoi, il lui est
  retiré.
- **CAD-05** Les cadeaux reçus se voient dans Amis, avec « Ouvrir » ; les friandises
  arrivent seules.
- **CAD-06** Œuf offert, après confirmation : seulement un œuf pas éclos, jamais sa
  dernière créature. Il part avec espèce, couleur, rareté et allure, rend ses
  cosmétiques, et ne revient pas avec une vieille copie de la partie.
- **CAD-07** L'œuf offert pour le Discord (CPT-04) reste chez son maître : il ne se
  donne pas.
- **CAD-08** Tout objet et cosmétique se donne. Un dernier exemplaire, un épique ou un
  légendaire demande une confirmation.

- **LET-01** Lettre : 200 caractères au plus et un timbre parmi six (cœur, étoile,
  patte, soleil, fleur, lune), vers un ami même absent, depuis ses « Options » ou par
  « Répondre ». La porteuse est obligatoire et choisie : une créature affichée,
  éclose, ni en sortie, ni chez un ami, ni occupée ; sans elle, rien ne part. Même
  limite d'attente que les cadeaux (CAD-03) ; un nouvel essai après un silence du
  serveur n'arrive pas deux fois. La lettre ne rapporte pas d'XP.
- **LET-02** La porteuse emporte la lettre dans la bouche (ou le bec) si elle est sur
  cet écran, puis revient, disponible. Chez le destinataire, à l'accueil, la créature
  attend près du carton, la lettre dans la bouche, une à la fois, jusqu'à ce qu'on la
  touche : elle repart et le mot s'affiche, avec « Répondre ». Porteuse inconnue de
  cette version : la lettre s'ouvre depuis Amis, comme un cadeau.
- **LET-03** Une lettre lue va dans la boîte à lettres (onglet Amis), une seule fois.
- **LET-04** La boîte garde les 20 dernières, avec la sauvegarde. Le serveur garde le
  texte, non chiffré, jusqu'à l'ouverture, puis dans la sauvegarde synchronisée.

## 11. Synchro, serveur, téléphone et notifications

- **SYNC-01** Un code de synchro (24 caractères au moins) réunit les appareils d'un
  joueur. Un seul **mène** et fait vivre la partie : d'abord la version la plus à
  jour (`STATE_LEVEL`), puis un appareil dont on se sert (PC actif, ou page visible et
  touchée depuis moins de 5 min), puis le PC devant le téléphone, puis l'écran
  visible. Ainsi le téléphone prend la main quand le PC est inactif, avec l'accueil
  (créatures à la maison et visiteurs des amis), et la rend à son retour. Les autres
  affichent et transmettent gestes et activité. Quand un appareil délaissé perd la
  main, les créatures qui s'y trouvaient sans ordre rejoignent le nouveau meneur.
- **SYNC-02** Tout nouveau geste ou champ de la partie, ou nouvelle façon de réunir
  deux copies, augmente `STATE_LEVEL`.
- **SYNC-03** À la connexion, la partie la plus avancée l'emporte : avoir des
  créatures, puis l'XP gagnée en jouant (hors XP automatique), puis les dons et
  cadeaux, le nombre d'œufs, la dernière trouvaille. Rejoindre par un lien ou un code
  donné à la main prend la partie désignée, sur PC comme sur téléphone.
- **SYNC-04** Sans serveur, chaque appareil continue seul et se réconcilie au retour.
  Au lancement, on attend le serveur jusqu'à 10 s avant de faire vivre la partie.
- **SYNC-05** Réunir deux copies d'une même partie (au moins une créature commune)
  ne fait rien baisser : la copie retenue garde le plus haut de l'XP du joueur, de
  l'XP automatique, de l'XP et des aptitudes de chaque créature et des compteurs du
  même jour, et reprend les créatures que l'autre avait en plus (hors œufs offerts).
  Cela vaut à la connexion, pour la copie proposée par un autre appareil et après un
  refus (SYNC-07). Une éclosion montrée sur l'une le reste (RARE-05).
- **SYNC-06** Le serveur retient la version (`STATE_LEVEL`) la plus haute ayant écrit
  la sauvegarde. Un appareil plus ancien ne peut plus écrire la sauvegarde, publier
  son profil ni envoyer de cadeau ; il continue de jouer sur place, et une fois à
  jour rien de son XP n'est perdu (SYNC-05). Il affiche « Mets l'appli à jour » ; la
  page se recharge d'elle-même une fois, l'application PC cherche la mise à jour
  sans attendre l'heure.
- **SYNC-07** Le serveur refuse et note un envoi où baisse l'XP du joueur ou d'une
  créature encore présente (une créature offerte peut disparaître). L'appareil
  reprend alors ce qui lui manque, sans rien demander au joueur.
- **SYNC-08** Sur PC, l'adresse du serveur est préremplie (`https://creatures.nukeapps.fr`) ;
  une adresse déjà saisie est gardée, et un code sans adresse (synchro coupée) le reste.
- **SYNC-09** Le serveur annonce son adresse publique (`PUBLIC_URL`) : l'application
  PC l'adopte d'elle-même, après avoir vérifié que le jeu y répond et y annonce la même adresse, avec le même code de
  synchro. La page du téléphone reste à son adresse.
- **SRV-01** Le serveur n'interprète pas la sauvegarde pour jouer (il la lit pour
  les notifications et SYNC-07) ; il n'écrit jamais
  le code de synchro en clair : son empreinte, et pour un compte (CPT-02) une copie
  chiffrée avec un secret gardé hors des données. 50 espaces par défaut, 1 Mo par
  sauvegarde.
- **TEL-01** La page fonctionne seule : dès le premier œuf elle se crée un code. Le
  « lien de ta partie » la retrouve ailleurs.
- **TEL-02** Partie jamais passée par un PC : le téléphone mène ; page masquée, rien
  ne s'anime et le temps se rattrape au retour. Partie passée par un PC : le
  téléphone est un écran de plus ; PC éteint ou inactif, la page dont on se sert
  mène et réveille les créatures (SYNC-01).
- **TEL-03** La page garde l'écran allumé et son décor suit l'heure (jour, soir,
  nuit).
- **TEL-04** Sur la page, le pré monte jusqu'à mi-écran : les créatures s'y promènent en
  profondeur, plus petites et derrière les autres vers le fond, et on peut les y poser.
  Elles viennent devant pour un soin, un objet lancé, une course, une scène, une
  éclosion et tant que leur menu est ouvert. Un œuf reste devant. Sur PC, rien ne change
  (BUR-01).
- **TEL-05** Sur la page, le hibou et le dragon volent dans le ciel et restent où on les
  lâche un moment ; ils se posent dans le pré pour dormir, et pour tout ce qui les fait
  venir devant (TEL-04). Écran trop bas (couché), ils restent au pré.
- **NOTIF-01** Page fermée, aucune notification par défaut ; entre 9 h et 21 h chez le
  joueur. Rien si l'écran est visible.
- **NOTIF-02** On choisit par sujet, au plus par jour : aucune, 1, 3 ou un nombre libre
  jusqu'à 20. Sujets : lettres ; attention (faim, envie de jouer) ; amis (friandises,
  objets, œufs reçus) ; grandes nouvelles (nouvel œuf, éclosion, nouvel âge). Le texte
  d'une lettre et son auteur n'y figurent pas. Un ancien réglage « 1 » ou « 3 par
  jour » vaut pour l'attention et les grandes nouvelles.

### Comptes

- **CPT-01** Compte facultatif, par Discord, réglé sur le serveur (sans réglage, rien
  ne s'affiche). La connexion se fait dans le navigateur, qui montre un code à 6
  chiffres à recopier dans le jeu : la demande dure 10 min, 5 essais au plus. Le même retour
  de Discord reçu deux fois réaffiche le même code.
- **CPT-02** Le compte garde la partie entière (son code de synchro) : « Se connecter »
  et « Mon compte » permettent de la reprendre sur un autre appareil (sur PC,
  l'adresse est préremplie, SYNC-08). Chercher sa partie ne relie jamais celle de
  l'appareil au compte.
- **CPT-03** Un compte garde une seule partie, une partie n'a qu'un compte. « Retirer
  le compte » (second clic) détache les deux ; la partie reste.
- **CPT-04** Les membres du serveur Discord du jeu (règles acceptées) reçoivent un œuf
  **rare** offert, ouvert depuis les cadeaux : une fois par compte Discord et une fois
  par partie, même après retrait du compte. Quitter le Discord ne le retire pas. Avant la
  connexion, le jeu dit qu'on peut le recevoir après avoir rejoint le Discord, par
  « Recevoir mon œuf ». Son
  tirage est fixé à l'envoi, comme un œuf rare ordinaire (GEN-04 ; une créature
  unique obtenue entre-temps n'en sort plus).
- **CPT-05** De Discord, le serveur ne garde qu'une empreinte du numéro de compte : ni
  pseudo, ni e-mail, ni jeton d'accès.

- **CPT-06** « Se connecter » : par Discord (s'il est réglé) ou avec le lien de la
  partie, dans un seul champ qui accepte le lien entier ou le code seul et dit ce qui
  cloche (pas un lien, lien incomplet, aucune partie, serveur muet, appli à mettre à
  jour).
- **CPT-07** Avant de reprendre une partie désignée, on la montre (pseudo, créatures,
  œufs, XP), à côté de celle de l'appareil s'il y en a une : rien n'est remplacé sans
  confirmation. L'avertissement dit si la partie quittée n'est pas sauvegardée, et
  sinon donne son lien. Vaut pour un lien collé, un compte Discord, un code saisi dans
  les champs avancés et un lien ouvert sur une page qui a déjà une autre partie. Un
  serveur pas à jour ne sait pas la montrer : on le dit, avec la même confirmation.
- **CPT-08** « Mon compte » (dans les réglages) réunit tout ce qui touche à la
  connexion : état de la sauvegarde, « Activer la sauvegarde en ligne » sur un PC sans
  code, « Jouer ailleurs » (lien, QR code sur PC, mise en garde : il ouvre la partie),
  Discord, « Reprendre une autre partie » et, sous « Avancé », adresse et code.

## 12. Vie privée et sauvegarde

- **VIE-01** Le nom du programme au premier plan est classé puis oublié. Ni nom de
  programme ni titre de fenêtre ne sort du PC ; la synchro envoie l'état des
  créatures et une catégorie d'activité, que le serveur n'écrit pas.
- **VIE-02** Ni e-mail, ni position. Aucun compte n'est nécessaire pour jouer (CPT-01).
- **SAUV-01** Sauvegarde locale écrite sans risque de fichier à moitié. Illisible :
  mise de côté avant d'en repartir. Impossible à lire : rien n'est écrit.
- **SAUV-02** Toute ancienne sauvegarde reste lisible : un champ manquant prend une
  valeur par défaut, rien n'est perdu à une mise à jour.

## 13. Versions, langues et guide

- **MAJ-01** L'application PC n'est construite et publiée, signée, qu'à la sortie
  d'une version (correctif compris) : quand le numéro de `tauri.conf.json` change.
  Elle la cherche au lancement puis toutes les heures (une recherche ratée se refait
  5 min après) et l'installe seule, jamais
  par-dessus un plein écran, un menu ouvert ou des créatures cachées. La page prend
  la version du serveur au rechargement et affiche son numéro et sa date de
  construction.
- **MAJ-02** Les nouveautés sortent par versions numérotées (0.4, 0.5, puis 1.0),
  quand le propriétaire le demande : elles attendent sur la branche `dev` et arrivent
  toutes ensemble sur `main`. Seule une correction urgente va droit sur `main`.
  `CHANGELOG.md` dit, pour les joueurs, ce que chaque version apporte.
- **GUIDE-01** Dans Collection, le bouton « Guide » résume XP, œufs, raretés et âges :
  dans sa fenêtre sur PC, en plein écran ailleurs. Ses chiffres viennent de
  `rules.ts`, sauf les durées du catalogue (issues de simulations, écrites en dur, à
  refaire si les règles changent). Il suit MYS-03. Sous la barre de chaque œuf, chaque
  pourcentage se place au plus près sous la part qu'il chiffre, dans la couleur de la
  rareté de la créature (pas celle de l'œuf).
- **GUIDE-02** Le guide ne dit pas quelles sont les créatures : silhouettes seulement,
  sans nom d'espèce (les œufs, eux, sont montrés).
- **LANG-01** Français, anglais, allemand ; langue de l'appareil (anglais sinon),
  modifiable dans les réglages, propre à l'appareil. Tout texte affiché passe par
  `t()` ou `words()`, notifications et menu de l'icône compris.

## Intentions non codées

Rien ici n'est un comportement actuel ni un accord pour le coder.

- **INT-01** Série de visites à paliers donnant des œufs : en réflexion. Contrainte
  posée : un palier ne redonne jamais un œuf.
- **INT-02** Reproduction : mise de côté. Contrainte posée : elle ne contourne pas le
  tirage de rareté (GEN-04).
- **INT-03** Échanger les doubles contre de l'XP : laissé de côté pour l'instant.
- **INT-05** Refaire le système d'envoi de cadeaux : noté, pas lancé.
- **INT-06** Remplacer les apparences d'aptitude par des cosmétiques rapportés au
  hasard, pour égaliser mobile et PC : noté, pas lancé.
- **INT-07** Rythme des œufs : « peut-être à revoir ».
- **INT-08** Téléphone posé en « hub » pour plusieurs usages ; sources en ligne
  (GitHub, Steam) ; IA locale (hors périmètre) : idées, rien de lancé.
- **INT-09** Plusieurs trouvailles par sortie (une seule pour l'instant, à revoir
  selon le nombre d'objets) ; liste d'envies visible des amis ; récompense quand une
  page de carnet est complète.

## Écarts connus

Constatés en écrivant la spec. **À trancher par le propriétaire**, pas à corriger de
soi-même. Un écart tranché disparaît d'ici et la règle est mise à jour.

- **ECART-05** « Presque aucune différence entre PC et mobile » a été demandé, mais
  les aptitudes, leurs accessoires et les humeurs liées à l'activité n'existent
  qu'avec un PC. Reporté par le propriétaire
  (2026-12-30) : à régler plus tard.
