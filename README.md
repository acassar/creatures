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

Chaque changement sur `main` publie une version. L'application la cherche au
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

Puis **Actions → CI → Run workflow** sur `main`. Garde une copie de la clé privée et
du mot de passe hors du dépôt : sans eux, les applications installées ne peuvent
plus être mises à jour et il faut réinstaller à la main.

## Utiliser

- Au premier lancement, tu choisis ton pseudo et l'un de trois œufs. Seule son
  allure change : ce qu'il contient est tiré au sort, rare ou pas. Les suivants
  arrivent avec ton activité, environ un toutes les deux semaines.
- Un clic sur une créature ouvre son panneau (soins, collection, réglages) ; on
  peut la faire glisser. Trois au plus sont affichées, les autres se reposent.
- Le **chien** est unique : il ne sort qu'une fois. Il pue souvent, attire les
  mouches et fait des crottes, qu'on ramasse d'un clic.
- L'onglet **Collection** a un **Carnet** : les espèces et les variantes de couleurs
  obtenues, les autres en silhouette. Il se remplit à l'éclosion.
- **Prochain œuf**, au même endroit, montre où on en est et l'XP gagnée aujourd'hui.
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
- « Cacher les créatures », en bas du panneau, les retire du bureau sans arrêter
  le jeu. Elles reviennent avec **Afficher / cacher** dans le menu de l'icône près
  de l'horloge, ou en relançant l'application.
- **Relancer l'application** alors qu'elle tourne déjà rappelle aussi les
  créatures envoyées ailleurs (autre écran, autre appareil, chez un ami). Celles
  en sortie la finissent.
- L'icône près de l'horloge donne les réglages et la pause.

## Langues

La page et l'application existent en français, anglais et allemand : la langue est
celle de l'appareil (anglais pour les autres) et se change dans **Réglages**, menu de
l'icône près de l'horloge compris. L'installeur suit la langue de Windows. Les menus et
messages propres à l'extension VS Code restent en français pour l'instant.

## Sorties

Depuis le panneau d'une créature éclose, envoie-la au jardin (1 h), en forêt (3 h)
ou à la plage (6 h). Elle revient avec un souvenir, parfois un accessoire, qu'elle range dans le carton, à lui faire
porter (plus souvent après une longue sortie). Pendant ce temps ses jauges ne bougent
pas. C'est compté en temps réel, avec ou sans PC, application fermée comprise. La
rappeler avant l'heure la fait rentrer les mains vides.

## Voyager

Les écrans forment une rangée : chaque créature est sur un seul à la fois, sort par
un bord et entre en même temps par le bord du voisin.

- Sur un PC à plusieurs moniteurs côte à côte, elles se promènent de l'un à l'autre.
- Avec la synchro, le téléphone et VS Code entrent dans la rangée. Leur ordre se
  règle dans **Réglages**. Elles partent parfois d'elles-mêmes, et on peut les
  pousser contre un bord.
- Onglet **Compagnon**, rubrique **Voyage** : l'envoyer sur un écran, un moniteur ou
  chez un ami, pour quelques minutes ou jusqu'à nouvel ordre, et la rappeler.

## Synchro

Pour partager les créatures entre appareils, installe le [serveur](server/README.md),
puis dans **Réglages** donne son adresse, crée un code et reprends le même code sur
chaque appareil.

## Sur téléphone, avec ou sans PC

Le téléphone utilise la page servie par le [serveur](server/README.md) : ouvre son
adresse, puis menu ⋮ → *Ajouter à l'écran d'accueil* (iPhone : Partager → *Sur
l'écran d'accueil*). Rien d'autre à installer, et elle se met à jour avec le serveur.

**Sans PC**, choisir un pseudo et un œuf suffit. La page se crée seule son code de synchro
(amis, rencontres, notifications) ; garde le **lien de ta partie** (**Réglages**)
pour la retrouver sur un autre téléphone. L'œuf éclot après une minute, puis :

- une visite toutes les 2 heures donne 60 XP, et chaque minute passée avec elle
  (un geste de moins de 5 minutes) 1 XP : 240 par jour au plus, comme au PC ;
- répondre à une demande donne 10 XP (3 fois par jour).

**Avec un PC** (application ou extension VS Code, même code), c'est l'activité au
PC qui fait grandir, et le téléphone est un écran de plus. PC éteint, les créatures se
réveillent sur la page : chaque minute passée avec elles donne 1 XP, sous le même
plafond. Une partie qui a connu un PC reste dans ce mode (pas de visites à 60 XP).

Sur iPhone, la page ajoutée à l'écran d'accueil ne partage pas la sauvegarde de
Safari : colle le lien de ta partie dans ses réglages.

## Ailleurs que sur le bureau

- **VS Code** : [l'extension](vscode/README.md).
- **Téléphone** : la page ci-dessus. Elle a les rencontres côte à côte (onglet
  **Amis**) et les notifications (**Réglages**, aucune par défaut) : au plus 1 ou 3
  par jour, entre 9 h et 21 h.

## Amis

Onglet **Amis** (la synchro doit être active) : échangez vos codes d'ami. Quand vous
vous êtes ajoutés tous les deux, envoyez-vous des créatures (rubrique **Voyage**) :
une visite, et une rencontre par jour et par ami donne 20 XP (3 par jour au plus), qui
comptent aussi pour le prochain œuf. Ton ami
voit ton pseudo, l'apparence de tes créatures affichées et si ton appli est
ouverte, rien d'autre. Il faut être sur le même serveur. L'onglet montre qui est
**en ligne** (appli ouverte, page visible) ou **absent** : on n'envoie pas de
créature à un absent, mais on peut toujours lui envoyer une friandise. Une créature
déjà chez lui y reste. Un clic sur la créature d'un ami en visite permet de la
caresser, de lui donner une friandise ou de jouer avec elle (elle réagit chez toi
seulement). Tu peux aussi la **renvoyer** chez son maître.

Le bouton **Options** d'un ami propose :

- **Envoyer une friandise** (à volonté) : une de tes créatures en prend une au carton,
  sort de l'écran et va la déposer dans le sien. S'il n'est pas là, elle arrivera à sa
  prochaine visite. Le serveur en garde 5 au plus par ami en attente.
- **Envoyer ma créature** : un écran pour choisir laquelle, et pour combien de temps.

## Carton

Un petit carton posé sur le sol (on peut le glisser ailleurs) recueille les trouvailles
des sorties ; touche-le pour qu'une créature vienne mettre un accessoire.

Quand un ami envoie une friandise, sa créature vient la déposer et le carton brille.
Touche-le, lis le mot, réponds **Merci** : la friandise tombe et l'une des tiennes la mange.
Elle gagne 10 XP (3 friandises par jour comptent, aussi pour le prochain œuf).

Une créature en visite rejoint l'une des tiennes et elles jouent ensemble : salut,
balle, goûter, danse, saute-mouton, poursuite, sieste. Il faut qu'elles soient écloses
et de bonne humeur. Tes compagnons le font aussi entre eux, plus rarement.

## Vie privée

Le programme au premier plan est classé (code, jeu, création, autre) puis oublié.
La sauvegarde (créatures, réglages, totaux par aptitude) est un fichier local.
Sans synchro, rien n'est envoyé ; avec elle, ton serveur reçoit l'état des
créatures et la catégorie d'activité, jamais un nom de programme.

## Développer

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
| `vscode` | extension VS Code |
