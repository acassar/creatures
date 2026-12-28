# Serveur de synchro

NestJS et Socket.io. Il garde la sauvegarde de chaque « espace » et la partage
entre tes appareils.

## Installer sur le VPS

```sh
git clone https://github.com/acassar/creatures && cd creatures/server
docker compose up -d --build      # PORT=3010 devant la commande si 3000 est pris
curl http://127.0.0.1:3000/health # {"ok":true}
```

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

## Ce qu'il garde

Un fichier par code de synchro, nommé d'après l'empreinte du code : l'état des
créatures et les réglages. Pas de compte, pas d'e-mail. L'activité transmise entre
appareils (une catégorie, jamais un nom de programme) n'est pas écrite.

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | 3000 | port d'écoute |
| `DATA_DIR` | `data` | dossier des sauvegardes |
| `MAX_SPACES` | 20 | nombre d'espaces au plus, le serveur étant ouvert |

## Développer

```sh
npm ci
npm test
DATA_DIR=data npm start
```
