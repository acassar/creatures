/** `https://domaine`, sans chemin : la seule forme que l'application PC accepte. */
const PLAIN = /^https:\/\/[A-Za-z0-9.:-]+$/

function address() {
  const url = process.env.PUBLIC_URL?.replace(/\/+$/, '')
  return url && PLAIN.test(url) ? url : undefined
}

/** Les comptes restent éteints tant que tout n'est pas réglé. */
function discord() {
  const {
    DISCORD_CLIENT_ID: clientId,
    DISCORD_CLIENT_SECRET: clientSecret,
    DISCORD_GUILD_ID: guildId,
    PUBLIC_URL: url,
    ACCOUNT_SECRET: secret,
    DISCORD_API: api = 'https://discord.com',
  } = process.env
  if (!clientId || !clientSecret || !guildId || !url || !secret) return undefined
  if (secret.length < 32) {
    console.warn('ACCOUNT_SECRET trop court (32 caractères au moins) : comptes éteints.')
    return undefined
  }
  const publicUrl = url.replace(/\/+$/, '')
  // L'application PC n'ouvre que cette forme (voir src-tauri/src/desktop.rs).
  if (!PLAIN.test(publicUrl)) {
    console.warn('PUBLIC_URL doit être https://ton-domaine, sans chemin : sinon l’appli PC n’ouvrira pas la connexion.')
  }
  return { clientId, clientSecret, guildId, publicUrl, secret, api }
}

export function config() {
  return {
    discord: discord(),
    address: address(),
    port: Number(process.env.PORT ?? 3000),
    dataDir: process.env.DATA_DIR ?? 'data',
    /** La page du téléphone (l'interface construite) ; absente, rien n'est servi. */
    webDir: process.env.WEB_DIR ?? '../dist',
    /** Contact que les services de push demandent à l'expéditeur. */
    vapidSubject: process.env.VAPID_SUBJECT ?? 'https://github.com/acassar/creatures',
    /** Borne ce qu'un inconnu peut remplir : le serveur est ouvert. */
    maxSpaces: Number(process.env.MAX_SPACES ?? 50),
  }
}
