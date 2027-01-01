# Serveur de synchro

NestJS et Socket.io. Il garde la sauvegarde de chaque « espace » et la partage
entre tes appareils.

## Installer sur le VPS

```sh
git clone https://github.com/acassar/creatures && cd creatures/server
docker compose up -d --build
curl http://127.0.0.1:3000/health # {"ok":true}
```

Si le port 3000 est déjà pris, écris `PORT=3010` dans un fichier `.env` à côté de
`compose.yaml`, et remplace 3000 par 3010 dans la commande ci-dessus et le proxy.

Il faut ensuite un nom de domaine en HTTPS qui renvoie vers ce port, avec les
WebSockets. Avec nginx, dans le bloc `server` du domaine :

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
}
```

Avec Caddy : `reverse_proxy 127.0.0.1:3000`.

## Sur le téléphone

Le serveur sert aussi la « maison » des créatures, avec ou sans PC. Sans PC, ouvre
simplement l'adresse du serveur et reçois un œuf. Avec un PC, dans les réglages de
l'application, copie **Adresse à ouvrir sur le téléphone**, ouvre-la dans Chrome sur
le OnePlus, puis menu ⋮ → *Ajouter à l'écran d'accueil* pour l'avoir en plein écran.
L'écran reste allumé tant qu'elle est affichée. Si la partie vient d'un PC, elles dorment quand il est éteint.

## Mettre à jour

```sh
git pull && docker compose up -d --build
```

Pour que le VPS le fasse seul chaque nuit, ajoute avec `crontab -e` (adapte le
chemin) :

```cron
0 4 * * * cd $HOME/creatures/server && { git pull --ff-only && docker compose up -d --build; } > maj.log 2>&1
```

La page du téléphone prend la nouvelle version quand on la recharge.

Le serveur n'accepte plus les envois d'une version plus ancienne que la dernière qui
a écrit la partie, ni un envoi où l'XP baisse : il note ce second cas dans son
journal (`docker compose logs`).

## Notifications

La page du téléphone peut prévenir, même fermée : **Réglages → Notifications**. Le
serveur crée ses clés Web Push au premier usage (`vapid.key`, dans ses données) et
envoie par le service de push du navigateur ; rien à configurer. Il doit pouvoir
sortir en HTTPS vers ce service.

## Amis

Vos amis doivent utiliser ce serveur, chacun avec son propre code de synchro (50
espaces au plus ; chaque joueur sans PC en prend un, créé avec son premier œuf). Ils peuvent installer l'application et y mettre ton adresse.

Le premier qui enregistre un code prend une place, y compris un inconnu qui trouve
l'adresse. Une fois tes appareils et ceux de tes amis connectés, mets `MAX_SPACES`
au nombre exact d'espaces utilisés (dans `.env`, puis `docker compose up -d`) :
plus aucun nouveau code n'est alors accepté.

## Comptes Discord

Facultatifs : ils retrouvent une partie et donnent l'œuf rare aux membres du Discord.

1. Sur <https://discord.com/developers/applications>, **New Application**.
2. Onglet **OAuth2** : copie le *Client ID*, crée le *Client Secret*, et ajoute dans
   **Redirects** exactement `https://ton-domaine/discord/retour`. Aucun bot à créer.
3. Dans Discord, **Paramètres → Avancés → Mode développeur**, puis clic droit sur ton
   serveur → *Copier l'identifiant*.
4. Sur le VPS, dans `creatures/server/.env` :

```sh
PUBLIC_URL=https://ton-domaine
DISCORD_CLIENT_ID=...
DISCORD_CLIENT_SECRET=...
DISCORD_GUILD_ID=...
ACCOUNT_SECRET=...   # une fois pour toutes : openssl rand -hex 32
```

5. `chmod 600 .env`, puis `docker compose up -d --build`.

Garde une copie d'`ACCOUNT_SECRET` : perdu ou changé, les comptes ne retrouvent plus
leur partie. `.env` ne va jamais dans le dépôt.

## Changer d'adresse

Ajoute le nouveau domaine au proxy (même port). Avec les comptes Discord, ajoute
d'abord `https://nouveau-domaine/discord/retour` aux **Redirects** du portail. Puis
mets le domaine dans `PUBLIC_URL` et relance (`docker compose up -d --build`) : les
applications PC l'adoptent seules à leur prochaine connexion. Garde l'ancien : les
pages des téléphones y restent, et un PC pas encore passé en a besoin.

## Version de test

Pour essayer la prochaine version (`dev`) sans toucher aux vraies parties : un
sous-domaine de test (DNS, HTTPS et WebSockets comme ci-dessus) vers le port 3099.
Avec les comptes Discord, ajoute `https://domaine-de-test/discord/retour` aux
**Redirects** du portail.

```sh
git clone -b dev https://github.com/acassar/creatures ~/creatures-essai
cd ~/creatures-essai/server
cp ~/creatures/server/.env .env   # puis PUBLIC_URL=https://domaine-de-test
printf '\nCOMPOSE_FILE=compose.essai.yaml\n' >> .env
docker compose -f compose.essai.yaml up -d --build
```

La ligne `COMPOSE_FILE` compte : sans elle (ni `-f`), `docker compose` lancé depuis
ce dossier remplacerait le vrai serveur, qui porte le même nom de projet.

La partie de test commence vide. Mettre à jour : `git pull && docker compose up -d
--build`. Tout effacer : `docker compose down -v`.

## Ce qu'il garde

Un fichier par code de synchro, nommé d'après l'empreinte du code : l'état des
créatures, l'ordre des écrans et les envois en cours, et le profil montré aux amis (pseudo, amis ajoutés, apparence des
créatures affichées), et les abonnements aux notifications. Pas d'e-mail. Pour un compte Discord (dossier `accounts`) :
une empreinte du numéro de compte, le code de synchro chiffré et le fait que l'œuf a été donné.
L'activité transmise entre
appareils (une catégorie, jamais un nom de programme) n'est pas écrite.

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | 3000 | port d'écoute |
| `DATA_DIR` | `data` | dossier des sauvegardes |
| `MAX_SPACES` | 50 | nombre d'espaces au plus, le serveur étant ouvert |
| `PUBLIC_URL`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_GUILD_ID`, `ACCOUNT_SECRET` | vides | comptes Discord |

## Développer

```sh
npm ci
npm test
DATA_DIR=data npm start
```
