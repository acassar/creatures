export function config() {
  return {
    port: Number(process.env.PORT ?? 3000),
    dataDir: process.env.DATA_DIR ?? 'data',
    /** La page du téléphone (l'interface construite) ; absente, rien n'est servi. */
    webDir: process.env.WEB_DIR ?? '../dist',
    /** Borne ce qu'un inconnu peut remplir : le serveur est ouvert. */
    maxSpaces: Number(process.env.MAX_SPACES ?? 20),
  }
}
