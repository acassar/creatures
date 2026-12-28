# Créature pour VS Code

La créature vit dans une vue de l'explorateur. Ton activité dans l'éditeur la fait
grandir, et un commit ou une tâche de build ou de test réussie lui fait la fête.

Pour voir les mêmes créatures que sur ton bureau, ouvre **Réglages** (icône en
haut de la vue) et saisis l'adresse du serveur et le code de synchro. Sans synchro,
VS Code garde ses propres créatures.

## Installer

Télécharge `creature.vsix` (CI, artefact `creature-vscode`), puis :

```sh
code --install-extension creature.vsix
```

## Construire

```sh
npm ci && npm run build:vscode    # à la racine : l'interface, dans vscode/web
cd vscode && npm ci && npm run package
```
