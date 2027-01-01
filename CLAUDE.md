# Consignes

## La spec fait foi

[docs/SPEC.md](docs/SPEC.md) décrit ce que le jeu doit faire. Lis les sections
touchées **avant** de coder.

- Tout changement de comportement **respecte la spec**, ou la **met à jour à la
  demande du propriétaire du projet**, dans la même PR. Sa demande de nouveauté vaut
  pour les règles qu'elle vise : ne casse, n'ajoute et ne retire rien d'autre.
- Si la demande contredit une règle sans le dire, ou s'il faudrait en changer une
  autre pour la tenir, demande avant.
- Un comportement nouveau ou changé a sa règle dans la spec et, quand c'est
  faisable, un test dont le titre cite son identifiant (`[XP-02]`). Une constante
  changée se change aussi dans le tableau de la spec.
- Ne supprime ni n'affaiblis un test lié à une règle sans que la règle change.
- Les « Intentions » et les « Écarts » de la spec ne sont pas des demandes : ne les
  code pas et ne les corrige pas de toi-même. Un écart découvert s'y ajoute.
- La créature mystère ne se présente jamais à un joueur qui ne l'a pas (MYS-03).

## Versions (MAJ-02)

`main` est ce que les joueurs ont ; `dev` prépare la version suivante.

- Une PR de nouveauté part de `dev` et vise `dev` (squash). Elle ajoute, si un joueur
  voit la différence, une ligne sous la version « à venir » de `CHANGELOG.md`.
- Une correction urgente part de `main` et vise `main`, avec sa ligne sous la
  version en cours. Puis `main` est fusionnée dans `dev`.
- L'application PC n'est construite et publiée que quand le numéro de
  `tauri.conf.json` n'a pas encore de publication (MAJ-01). Un correctif qui doit
  arriver sur PC est donc une version corrective : passe le dernier chiffre au
  suivant (0.5.0 → 0.5.1) dans les cinq fichiers ci-dessous, et dis-le au
  propriétaire.
- La version sort seulement quand le propriétaire le demande (« on sort ») : sur
  `dev`, on date son entrée du changelog et on passe le numéro (`0.5.0`) dans
  `src-tauri/tauri.conf.json`, `package.json`, `package-lock.json`,
  `src-tauri/Cargo.toml` et `Cargo.lock` ; puis une PR `dev` → `main`, fusionnée par
  un **commit de fusion** (pas de squash, sinon les branches divergent). Donne alors
  au propriétaire l'annonce Discord, en français, tirée du changelog, et rappelle-lui
  de mettre le serveur à jour.
- L'annonce ne nomme jamais la créature mystère (MYS-03).

## Revue de PR

La revue vérifie, et bloque sinon :

1. chaque comportement changé par le diff est couvert par une règle, à jour ;
2. aucune règle n'est changée ou retirée sans demande du propriétaire ;
3. aucun comportement existant ne disparaît en passant (bouton, onglet, message,
   geste, champ sauvegardé) ;
4. les tests cités par les règles touchées passent toujours et disent la même chose.

## Dépôt

Dépôt public : ni secret, ni donnée personnelle, ni photo. `npm test` à la racine et
dans `server/`.
