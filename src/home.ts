/**
 * La page servie par le serveur, ouverte sur le téléphone : la « maison » des
 * créatures. Elle remplit l'écran, le garde allumé et se connecte d'elle-même.
 */
import { bridge } from './bridge'
import { SERVER_URL } from './core/link'

/** Hors développement, un navigateur est un téléphone ou un hub. */
export const isHome = bridge.device === 'phone' && import.meta.env.PROD

/** Le code arrive après `#`, que le navigateur n'envoie jamais au serveur. */
export function homeSync(saved: { url: string; key: string }) {
  const code = new URLSearchParams(location.hash.slice(1)).get('code')
  if (code) history.replaceState(null, '', location.pathname + location.search)
  return { url: saved.url || location.origin, key: code ?? saved.key }
}

/**
 * L'application PC : l'adresse du serveur est déjà là, une adresse saisie reste.
 * Avec un code mais sans adresse, la synchro a été coupée : elle le reste.
 */
export const desktopSync = (saved: { url: string; key: string }) => ({ ...saved, url: saved.url || (saved.key ? '' : SERVER_URL) })

export function setUpHome() {
  document.documentElement.classList.add('home')
  // L'écran reste allumé tant que la page est visible ; refusé, tant pis.
  const awake = () => {
    if (document.visibilityState === 'visible') {
      void navigator.wakeLock?.request('screen').catch(() => {})
    }
  }
  document.addEventListener('visibilitychange', awake)
  awake()
}
