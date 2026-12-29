/**
 * Notifications de la page du téléphone (Web Push). Le serveur compare la
 * créature à ce que ce téléphone en savait : au plus `max` par jour, entre 9 h et 21 h chez lui.
 */
import { isDeepStrictEqual } from 'node:util'
import type { Summary } from './summary.js'
import { SCREEN_ID } from './world.js'

export interface Watcher {
  endpoint: string
  keys: { p256dh: string; auth: string }
  max: number
  /** Langue de la page ; absente des anciennes, en français. */
  lang?: Lang
  /** Fuseau du téléphone, par exemple `Europe/Paris`. */
  zone: string
  /** Son écran : affiché, il n'y a rien à annoncer. */
  screen?: string
  seen?: Summary
  day?: string
  sent?: number
}

const MESSAGES = {
  egg: { fr: 'Un nouvel œuf est arrivé !', en: 'A new egg has arrived!', de: 'Ein neues Ei ist da!' },
  hatched: { fr: "L'œuf a éclos !", en: 'The egg has hatched!', de: 'Das Ei ist geschlüpft!' },
  grown: { fr: 'Ta créature a grandi !', en: 'Your creature has grown!', de: 'Deine Kreatur ist gewachsen!' },
  hunger: { fr: 'Ta créature a faim.', en: 'Your creature is hungry.', de: 'Deine Kreatur hat Hunger.' },
  play: { fr: 'Ta créature veut jouer.', en: 'Your creature wants to play.', de: 'Deine Kreatur will spielen.' },
}
type Lang = keyof typeof MESSAGES.egg

/** Appareils prévenus par espace ; au-delà, le plus ancien est oublié. */
export const MAX_WATCHERS = 5

/**
 * Le serveur poste à l'adresse que donne le client : seuls les services de push
 * des navigateurs sont acceptés, pas une machine au choix d'un inconnu.
 */
const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'push.services.mozilla.com',
  'push.apple.com',
  'notify.windows.com',
]

const text = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max

function pushAddress(endpoint: string): boolean {
  try {
    const { protocol, hostname, port } = new URL(endpoint)
    return (
      protocol === 'https:' &&
      !port &&
      PUSH_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))
    )
  } catch {
    return false
  }
}

function knownZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

export function parseWatcher(raw: any): Watcher | null {
  const { subscription, max, zone, screen, lang } = raw ?? {}
  const { endpoint, keys } = subscription ?? {}
  if (!text(endpoint, 1000) || !pushAddress(endpoint)) return null
  // Une clé publique de 65 octets et un secret de 16, en base64url.
  if (!/^[\w-]{87}=?$/.test(keys?.p256dh) || !/^[\w-]{22}(==)?$/.test(keys?.auth)) return null
  if (max !== 1 && max !== 3) return null
  if (!text(zone, 60) || !knownZone(zone)) return null
  return {
    endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    max,
    lang: lang === 'en' || lang === 'de' ? lang : 'fr',
    zone,
    screen: typeof screen === 'string' && SCREEN_ID.test(screen) ? screen : undefined,
  }
}

function news(seen: Summary, now: Summary): keyof typeof MESSAGES | null {
  if (now.count > seen.count) return 'egg'
  if (now.id !== seen.id) return null
  if (now.stage > seen.stage) return now.stage === 1 ? 'hatched' : 'grown'
  if (now.need && !seen.need) return now.need
  return null
}

/** Jour et heure chez le téléphone. */
function local(zone: string, at: Date): { day: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (type: string) => parts.find((p) => p.type === type)!.value
  return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) }
}

/**
 * Ce qu'il faut retenir et, peut-être, annoncer. Rend le même objet si rien ne
 * change. La nuit ou le quota atteint, l'ancien état reste : la nouvelle attendra.
 */
export function decide(
  watcher: Watcher,
  now: Summary,
  at: Date,
  visible: boolean,
): { watcher: Watcher; message?: string } {
  const event = watcher.seen && !visible ? news(watcher.seen, now) : null
  if (!event) {
    return isDeepStrictEqual(watcher.seen, now) ? { watcher } : { watcher: { ...watcher, seen: now } }
  }
  const { day, hour } = local(watcher.zone, at)
  const sent = watcher.day === day ? (watcher.sent ?? 0) : 0
  if (hour < 9 || hour >= 21 || sent >= watcher.max) return { watcher }
  return { watcher: { ...watcher, seen: now, day, sent: sent + 1 }, message: MESSAGES[event][watcher.lang ?? 'fr'] }
}
