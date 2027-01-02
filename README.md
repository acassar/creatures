# Créature

Compagnon virtuel en pixel art qui vit sur le bureau Windows. Il sort d'un œuf,
grandit avec ton activité, réclame un peu d'attention et ne part jamais.
[Conception](https://claude.ai/artifact/3jcb7QRirdLRkThf8sJJjc).

## Installer

Télécharge `Creature_…_x64-setup.exe` dans la
[dernière version](https://github.com/acassar/creatures/releases/latest).
L'application n'est pas signée par un éditeur : Windows affiche un avertissement au
premier lancement (« Informations complémentaires » puis « Exécuter quand même »).

## Mises à jour

Les nouveautés sortent par versions, décrites dans le [changelog](CHANGELOG.md) ;
entre deux, `main` ne reçoit que des corrections. L'application PC n'est publiée
qu'à la sortie d'une version, correctif compris. Elle la cherche au
lancement puis toutes les heures, l'installe et se relance (jamais par-dessus un
plein écran, menu ouvert ou créatures cachées). La sauvegarde est conservée. Le numéro est en bas des **Réglages**.

### Clé de signature (une seule fois)

L'application n'accepte qu'une mise à jour signée avec ta clé. Dans PowerShell, sur
ton PC :

```powershell
npx @tauri-apps/cli signer generate -w "$HOME\.tauri\creature.key"
```

Choisis un mot de passe, puis, dans les réglages du dépôt, **Secrets and variables →
Actions** :

| Onglet | Nom | Contenu |
|---|---|---|
| Secrets | `TAURI_SIGNING_PRIVATE_KEY` | tout le fichier `creature.key` |
| Secrets | `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | le mot de passe |
| Variables | `TAURI_UPDATER_PUBKEY` | tout le fichier `creature.key.pub` |

Puis **Actions → CI → Run workflow** sur `main` (ne publie que si le numéro de
version n'a pas encore de publication). Garde une copie de la clé privée et
du mot de passe hors du dépôt : sans eux, les applications installées ne peuvent
plus être mises à jour et il faut réinstaller à la main.

## Extension VS Code (retirée)

L'extension n'existe plus et le serveur la refuse : désinstalle-la depuis le panneau
**Extensions** de VS Code.

## Utiliser

- Au premier lancement, tu choisis ton pseudo et l'un de trois œufs, chacun avec sa
  rareté. Ce qu'il contient reste tiré au sort.
- Un clic sur une créature ouvre **son** menu (soins, nom, sortie, voyage) ; on
  peut la faire glisser. Trois au plus sont affichées, les autres se reposent.
- Sur PC, le **carton** se cache et revient depuis le menu général.
- Le **menu général** (Collection, Amis, Réglages) s'ouvre en relançant
  l'application, par l'icône près de l'horloge, ou avec le bouton « Menu » sur la
  page. « Mes compagnons » y ouvre aussi le menu d'une créature partie ailleurs.
- Une **créature mystère**, unique, se cache parmi les œufs : à toi de la découvrir.
- L'onglet **Collection** a un **Carnet** : les espèces et les variantes de couleurs
  obtenues, les autres en silhouette. Il se remplit à l'éclosion.
- **Prochain œuf**, au même endroit, montre où on en est, les gains du jour et les
  raretés des œufs.
- Tu peux donner un nom à chacune dans son panneau. Il reste entre tes appareils :
  tes amis ne le voient pas.
- Les créatures passent par cinq âges et portent les accessoires de ce qu'elles
  ont vécu avec toi : lunettes (code), casque (jeu), béret (création), notes
  (musique).
- Quand rien ne leur manque, leur humeur change toutes les quelques minutes :
  curieuses, joueuses, câlines, rêveuses, concentrées quand tu codes, surexcitées
  quand tu joues, elles dansent sur ta musique, fatiguent la nuit ou grognent quand
  une jauge baisse.
- Les jauges baissent en continu, application ouverte ou fermée, PC allumé ou non :
  en 6 h la satiété passe de 100 à 30 % (rythme normal), et elles descendent jusqu'à
  zéro. Après un jour application fermée, la créature boude, mais ne part jamais.
- De 22 h à 8 h elle dort et ses jauges baissent deux fois moins vite. La nourrir ou
  jouer avec elle la réveille quelques minutes.
- Quand le PC est inactif, le téléphone dont tu te sers prend la main : tes créatures
  et celles de tes amis y arrivent.
- « Cacher les créatures », en bas du menu général, les retire du bureau sans arrêter
  le jeu. Elles reviennent avec **Afficher / cacher** dans le menu de l'icône près
  de l'horloge, ou en relançant l'application.
- Relancer l'application ne rappelle personne : une créature envoyée ailleurs se
  rappelle depuis son menu (« Rappeler ici »).
- L'icône près de l'horloge donne les réglages et la pause.

## Langues

La page et l'application existent en français, anglais et allemand : la langue est
celle de l'appareil (anglais pour les autres) et se change dans **Réglages**, menu de
l'icône près de l'horloge compris. L'installeur suit la langue de Windows.

## Guide

Dans l'onglet Collection, le bouton « Guide » résume l'XP, les œufs, les raretés et l'âge des créatures, sur PC
comme sur téléphone : dans sa propre fenêtre sur PC, en plein écran ailleurs.

## Sorties

Depuis le panneau d'une créature éclose, envoie-la au jardin (1 h), en forêt (3 h)
ou à la plage (6 h). Une seule créature peut être dehors à la fois. Elle revient avec un souvenir, parfois un cosmétique, qu'elle range dans le carton (à lui faire
porter : plus souvent après une longue sortie). Réunir les trois souvenirs d'un lieu (le troisième est rare) fait
rapporter son cosmétique ★ à la sortie suivante. Pendant ce temps ses jauges baissent
comme à la maison. C'est compté en temps réel, avec ou sans PC, application fermée comprise. La
rappeler avant l'heure la fait rentrer les mains vides.

## Voyager

Les écrans forment une rangée : chaque créature est sur un seul à la fois, sort par
un bord et entre en même temps par le bord du voisin.

- Sur un PC à plusieurs moniteurs côte à côte, elles se promènent de l'un à l'autre.
- Avec la synchro, le téléphone entre dans la rangée. Leur ordre se
  règle dans **Réglages**. Elles partent parfois d'elles-mêmes, et on peut les
  pousser contre un bord.
- Menu de la créature (au clic), rubrique **Voyage** : l'envoyer sur un écran, un moniteur ou
  chez un ami, pour quelques minutes ou jusqu'à nouvel ordre, et la rappeler.

## Synchro

Pour partager les créatures entre appareils, installe le [serveur](server/README.md),
puis dans **Réglages › Mon compte**, « Activer la sauvegarde en ligne » (pour ton
propre serveur, donne son adresse sous « Avancé »). « Jouer ailleurs » donne le lien de
ta partie ; sur l'autre appareil, « Se connecter » et colle-le.

## XP et œufs

C'est pareil sur PC et sur téléphone, et compté une seule fois pour la partie :

- **100 XP par jour** arrivent tout seuls, application fermée comprise ;
- **jusqu'à 140 XP de plus** par jour : soins 60 (1 XP pour 3 points de jauge remplis), sorties 40
  (jardin 10, forêt 20, plage 30), amis 40 (rencontre 20, friandise mangée 10) ;
- un **œuf tous les 1 200 XP**, soit 5 jours en prenant tout et 12 sans rien faire.

Chaque créature affichée gagne la même XP. Un œuf affiché éclot tout seul en une heure
(le tout premier en une minute) ; au repos, il attend.

Chaque œuf a sa rareté, qui règle les chances de l'espèce comme de la variante de
couleurs (en %) :

| Œuf | Commune | Rare | Épique | Légendaire |
|---|---|---|---|---|
| Commun (65 %) | 70 | 22 | 7 | 1 |
| Rare (24 %) | 50 | 35 | 12 | 3 |
| Épique (9 %) | 30 | 40 | 24 | 6 |
| Légendaire (2 %) | 10 | 35 | 40 | 15 |

Une sortie peut aussi rapporter un œuf (jardin 0,5 %, forêt 1,5 %, plage 3 %), un par
semaine au plus.

## Sur téléphone, avec ou sans PC

Le téléphone utilise la page servie par le [serveur](server/README.md) : ouvre son
adresse, puis menu ⋮ → *Ajouter à l'écran d'accueil* (iPhone : Partager → *Sur
l'écran d'accueil*). Rien d'autre à installer, et elle se met à jour avec le serveur.

**Sans PC**, choisir un pseudo et un œuf suffit. La page se crée seule son code de synchro
(amis, rencontres, notifications) ; garde le **lien de ta partie** (**Réglages › Mon compte**)
pour la retrouver sur un autre téléphone.

**Avec un PC** (application Windows, même code), le téléphone est un écran de plus.
L'activité au PC ne donne pas d'XP : elle fait les accessoires et les humeurs.

Sur iPhone, la page ajoutée à l'écran d'accueil ne partage pas la sauvegarde de
Safari : touche « Se connecter » et colle le lien de ta partie.

La page a aussi les notifications (**Réglages**, aucune par défaut), entre 9 h et
21 h. Chaque sujet (lettres, attention, amis, grandes nouvelles) a son nombre par
jour : aucune, 1, 3 ou un nombre libre jusqu'à 20.

## Amis

Onglet **Amis** (la sauvegarde en ligne doit être active) : échangez vos codes d'ami. Quand vous
vous êtes ajoutés tous les deux, envoyez-vous des créatures (rubrique **Voyage**) :
une visite, et une rencontre par jour et par ami donne 20 XP (3 par jour au plus, dans
les 40 XP quotidiens des amis). Ton ami
voit ton pseudo, l'apparence de tes créatures affichées et si ton appli est
ouverte, rien d'autre. Il faut être sur le même serveur. L'onglet montre qui est
**en ligne** (appli ouverte, page visible) ou **absent** : on peut envoyer une
créature ou une friandise à un absent, la créature l'attend chez lui. Un clic sur la créature d'un ami en visite permet de la
caresser, de lui donner une friandise ou de jouer avec elle (elle réagit chez toi
seulement). Tu peux aussi la **renvoyer** chez son maître.

Le bouton **Options** d'un ami propose :

- **Écrire une lettre** (200 caractères et un timbre) : la créature que tu choisis la
  porte dans sa bouche et attend chez ton ami qu'il la touche. Les 20 dernières reçues
  restent dans sa boîte à lettres, avec « Répondre ».
- **Envoyer une friandise** (à volonté) : une de tes créatures en prend une au carton,
  sort de l'écran et va la déposer dans le sien. S'il n'est pas là, elle arrivera à sa
  prochaine visite. Le serveur en garde 5 au plus par ami en attente.
- **Envoyer un objet** : un exemplaire d'un objet ou d'un cosmétique du carton
  change de maison (on confirme le dernier exemplaire et les grandes raretés). Ton ami l'ouvre depuis son écran Amis.
- **Offrir un œuf** pas encore éclos : il part pour de bon (on confirme), avec sa rareté. Il
  faut qu'une autre créature reste chez toi.
- **Envoyer ma créature** : un écran pour choisir laquelle, et pour combien de temps.

## Carton

Un petit carton posé sur le sol (on peut le glisser ailleurs) recueille les trouvailles
des sorties ; touche-le pour qu'une créature vienne mettre un cosmétique
(quatre emplacements : chapeau, visage, cou, corps). Trois objets identiques se fusionnent en une trouvaille
plus rare. Les carnets « Objets » et « Cosmétiques » sont dans Collection. Touche un objet du carton
pour l'envoyer à un ami, doublons compris.

Quand un ami envoie une friandise, sa créature vient la déposer et le carton brille.
Touche-le, lis le mot, réponds **Merci** : la friandise tombe et l'une des tiennes la mange.
Elle gagne 10 XP, dans les 40 XP quotidiens des amis.

Une créature en visite rejoint l'une des tiennes et elles jouent ensemble : salut,
balle, goûter, danse, saute-mouton, poursuite, sieste. Il faut qu'elles soient écloses
et de bonne humeur. Tes compagnons le font aussi entre eux, plus rarement.

**Jouer** : glisse un objet hors du carton ouvert et lance-le. Les créatures courent après,
le poussent, puis le rapportent. Rien n'est perdu ni gagné.

## Vie privée

Le programme au premier plan est classé (code, jeu, création, autre) puis oublié.
La sauvegarde (créatures, réglages, totaux par aptitude) est un fichier local.
Sans synchro, rien n'est envoyé ; avec elle, ton serveur reçoit l'état des
créatures et la catégorie d'activité, jamais un nom de programme.

## Développer

La [spec](docs/SPEC.md) fait foi sur ce que le jeu doit faire ; voir aussi
[CLAUDE.md](CLAUDE.md).

```sh
npm ci
npm run tauri dev   # sous Windows
npm run dev         # interface seule dans un navigateur, activité simulée
npm test            # règles du jeu
npm run sprites     # régénère les images (Python + Pillow)
```

| Dossier | Contenu |
|---|---|
| `src/core` | règles du jeu, sans interface ni système (testées) |
| `src/ui` | composants Vue |
| `src-tauri` | fenêtre, icône, collecteur d'activité, sauvegarde |
| `tools/sprites` | générateur de sprites (quelques minutes) |
| `server` | synchro, amis, page du téléphone |
