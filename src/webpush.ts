/**
 * Notifications de la page du téléphone : elle s'abonne au service de push du
 * navigateur, et le serveur la prévient même fermée (voir server/src/alerts.ts).
 */
import type { Alerts } from './core/types'

/** L'espace auquel l'abonnement est rattaché. */
const SPACE_KEY = 'creatures-push-space'

export const pushSupported =
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window

async function call(url: string, key: string, method: string, body?: unknown) {
  const response = await fetch(`${url.replace(/\/+$/, '')}/alertes${method === 'GET' ? '/cle' : ''}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new Error(`Serveur : ${response.status}`)
  return response.json()
}

async function stop(url: string, key: string) {
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  // Même si le serveur ne répond pas : un abonnement résilié y sera oublié.
  if (url && key) await call(url, key, 'DELETE', { endpoint: subscription.endpoint }).catch(() => {})
  await subscription.unsubscribe()
}

/**
 * À appeler dès le choix du réglage : certains navigateurs n'affichent la
 * demande que pendant le geste de la personne.
 */
export function askPermission() {
  if (Notification.permission === 'default') void Notification.requestPermission()
}

/** Faux si le téléphone les refuse ; une erreur vaut un nouvel essai plus tard. */
export async function webAlerts({
  limits,
  url,
  key,
  lang,
}: {
  limits: Alerts
  url: string
  key: string
  lang: string
}) {
  if (!Object.values(limits).some((n) => n > 0) || !url || !key) {
    await stop(url, key)
    return true
  }
  const permission = await Notification.requestPermission()
  if (permission === 'denied') return false
  // Demande fermée sans réponse : elle reviendra à la prochaine ouverture.
  if (permission !== 'granted') return true
  await navigator.serviceWorker.register('/sw.js')
  const registration = await navigator.serviceWorker.ready
  const options = {
    userVisibleOnly: true,
    applicationServerKey: (await call(url, key, 'GET')).key as string,
  }
  // Un autre code de synchro : l'ancien abonnement ne doit plus rien recevoir.
  const before = localStorage.getItem(SPACE_KEY)
  if (before && before !== key) await (await registration.pushManager.getSubscription())?.unsubscribe()
  const subscription = await registration.pushManager.subscribe(options).catch(async () => {
    // Le serveur a changé de clés : on repart d'un abonnement neuf.
    await (await registration.pushManager.getSubscription())?.unsubscribe()
    return registration.pushManager.subscribe(options)
  })
  localStorage.setItem(SPACE_KEY, key)
  await call(url, key, 'PUT', {
    subscription: subscription.toJSON(),
    limits,
    lang,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    screen: localStorage.getItem('creatures-screen'),
  })
  return true
}
