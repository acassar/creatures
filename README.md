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

- Au premier lancement, tu reçois un œuf tiré au sort, rare ou pas. Les
  suivants arrivent avec ton activité, environ un toutes les deux semaines.
- Un clic sur une créature ouvre son panneau (soins, collection, réglages) ; on
  peut la faire glisser. Trois au plus sont affichées, les autres se reposent.
- L'onglet **Collection** a un **Carnet** : les espèces et les variantes de couleurs
  obtenues, les autres en silhouette. Il se remplit à l'éclosion.
- Tu peux donner un nom à chacune dans son panneau. Il reste entre tes appareils :
  tes amis ne le voient pas.
- Les créatures passent par cinq âges et portent les accessoires de ce qu'elles
  ont vécu avec toi : lunettes (code), casque (jeu), béret (création), notes
  (musique).
- Quand rien ne leur manque, leur humeur change toutes les quelques minutes :
  curieuses, joueuses, câlines, rêveuses, concentrées quand tu codes, surexcitées
  quand tu joues, elles dansent sur ta musique, fatiguent la nuit ou grognent quand
  une jauge baisse.
- « Cacher les créatures », en bas du panneau, les retire du bureau sans arrêter
  le jeu. Elles reviennent avec **Afficher / cacher** dans le menu de l'icône près
  de l'horloge, ou en relançant l'application.
- L'icône près de l'horloge donne les réglages, la pause et le **mode triche**
  (présent jusqu'à la version 1.0).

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

## Appli Android

`Creature.apk` est jointe à la
[dernière version](https://github.com/acassar/creatures/releases/latest). Ouvre-la
sur le téléphone, puis autorise l'installation depuis cette source. Dans
**Réglages**, colle l'adresse « à ouvrir sur le téléphone » copiée sur le PC.

**Widget** : bouton « Ajouter le widget à l'accueil » dans **Réglages**. Il montre ta
créature et son humeur ; toucher *Nourrir* ou *Jouer* ouvre l'appli et fait le soin.
Il se met à jour quand
l'appli est ouverte, et environ toutes les demi-heures avec la synchro.

**Créature de poche** : dans l'onglet **Compagnon**, *L'emmener sur le téléphone*
(depuis le PC avec la synchro, ou depuis l'appli). Elle disparaît du PC, et sur le
téléphone gagne 1 XP tous les 50 pas, 200 XP par jour au plus. Les pas sont comptés
par le téléphone (services Google Play, sans compte) : seul leur nombre est utilisé.
Ils sont relevés à l'ouverture de l'appli. *La faire rentrer* la ramène.

**Notifications** (**Réglages**, aucune par défaut) : au plus 1 ou 3 par jour, entre
9 h et 21 h : elle réclame, elle grandit, un œuf arrive. Appli fermée, le téléphone
interroge ton serveur toutes les demi-heures environ (synchro obligatoire, serveur à
jour) ; le widget suit aussi. Certains téléphones (OnePlus) coupent les tâches de
fond : autorise l'appli à tourner en arrière-plan.

### Clé de signature Android (une seule fois)

Android n'accepte une mise à jour que si elle est signée avec la même clé. Avec un
JDK installé (`winget install EclipseAdoptium.Temurin.17.JDK`), dans PowerShell :

```powershell
keytool -genkeypair -keystore "$HOME\.tauri\creature.jks" -alias creature -keyalg RSA -keysize 4096 -validity 10000 -dname CN=Creature
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\.tauri\creature.jks")) | Set-Clipboard
```

Dans **Secrets and variables → Actions → Secrets** : `ANDROID_KEYSTORE_BASE64` (le
texte copié) et `ANDROID_KEYSTORE_PASSWORD` (le mot de passe choisi). Garde une
copie du fichier `.jks` hors du dépôt. Sans ces secrets, l'APK reste dans les
artefacts de la CI, signée avec une clé jetable : il faut la désinstaller avant
chaque nouvelle version.

## Ailleurs que sur le bureau

- **VS Code** : [l'extension](vscode/README.md).
- **Téléphone** : la page servie par ton [serveur](server/README.md). Elle a les
  rencontres côte à côte (onglet **Amis**) et les notifications (**Réglages**,
  aucune par défaut) : au plus 1 ou 3 par jour, entre 9 h et 21 h.

## Amis

Onglet **Amis** (la synchro doit être active) : échangez vos codes d'ami. Quand vous
vous êtes ajoutés tous les deux, envoyez-vous des créatures (rubrique **Voyage**) :
une visite, et une rencontre par jour et par ami donne 20 XP (3 par jour au plus). Ton ami
voit ton pseudo et l'apparence de tes créatures affichées, rien d'autre. Il faut
être sur le même serveur. Un clic sur la créature d'un ami en visite permet de la
caresser, de lui donner une friandise ou de jouer avec elle (elle réagit chez toi
seulement). Tu peux aussi la **renvoyer** chez son maître.

Une créature en visite rejoint l'une des tiennes et elles jouent ensemble : salut,
balle, goûter, danse, saute-mouton, poursuite, sieste. Il faut qu'elles soient écloses
et de bonne humeur. Tes compagnons le font aussi entre eux, plus rarement.

**Rencontre côte à côte** (même onglet) : l'un montre un code à quatre chiffres,
l'autre le tape. Chacun choisit un salut, une friandise ou une balle pour l'autre :
vous devenez amis, c'est la fête et 20 XP (une fois par jour et par ami), même PC
éteint. Aucune position n'est utilisée. Le serveur doit être à jour.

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
