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
- Les créatures passent par cinq âges et portent les accessoires de ce qu'elles
  ont vécu avec toi : lunettes (code), casque (jeu), béret (création), notes
  (musique).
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

## Ailleurs que sur le bureau

- **VS Code** : [l'extension](vscode/README.md).
- **Téléphone** : la page servie par ton [serveur](server/README.md).

## Amis

Onglet **Amis** (la synchro doit être active) : échangez vos codes d'ami. Quand vous
vous êtes ajoutés tous les deux, envoyez-vous des créatures (rubrique **Voyage**) :
une visite, et une rencontre par jour et par ami donne 20 XP (3 par jour au plus). Ton ami
voit ton pseudo et l'apparence de tes créatures affichées, rien d'autre. Il faut
être sur le même serveur.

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
