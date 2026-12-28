# Créature

Compagnon virtuel en pixel art qui vit sur le bureau Windows. Il sort d'un œuf,
grandit avec ton activité, réclame un peu d'attention et ne part jamais.
[Conception de la V1](https://claude.ai/artifact/3jcb7QRirdLRkThf8sJJjc).

## Installer

Chaque exécution de la CI produit l'installeur : onglet **Actions**, dernière
exécution sur `main`, artefact `creature-installeur-windows`. L'application n'est
pas signée : Windows affiche un avertissement au premier lancement
(« Informations complémentaires » puis « Exécuter quand même »).

## Utiliser

- Un clic sur la créature ouvre son panneau ; on peut la faire glisser.
- L'icône près de l'horloge donne les réglages, la pause et le **mode triche**
  (présent jusqu'à la version 1.0).

## Vie privée

Le programme au premier plan est classé (code, jeu, création, autre) puis oublié.
Seuls l'état de la créature, les réglages et des totaux par aptitude sont écrits,
dans un fichier local. Rien n'est envoyé.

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
| `tools/sprites` | générateur de sprites |
