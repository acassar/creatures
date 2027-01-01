/**
 * Notifications de la page du téléphone (Web Push). Le serveur compare la
 * créature et les cadeaux en attente à ce que ce téléphone en savait : au plus
 * tant par sujet et par jour, entre 9 h et 21 h chez lui.
 */
import { isDeepStrictEqual } from 'node:util'
import type { Summary } from './summary.js'
import { SCREEN_ID } from './world.js'

export const KINDS = ['letters', 'attention', 'friends', 'news'] as const
export type Kind = (typeof KINDS)[number]
export type Limits = Record<Kind, number>
/** Comme `ALERT_MAX` dans src/core/rules.ts : un test le vérifie. */
export const ALERT_MAX = 20

export interface Watcher {
  endpoint: string
  keys: { p256dh: string; auth: string }
  /** Au plus tant par jour et par sujet, 0 pour aucune. */
  limits?: Limits
  /** Abonnement d'avant les sujets : 1 ou 3 par jour. */
  max?: number
  /** Langue de la page ; absente des anciennes, en français. */
  lang?: Lang
  /** Fuseau du téléphone, par exemple `Europe/Paris`. */
  zone: string
  /** Son écran : affiché, il n'y a rien à annoncer. */
  screen?: string
  seen?: Summary
  day?: string
  /** Envoyées ce jour-là, par sujet ; un nombre : d'avant les sujets. */
  sent?: Partial<Limits> | number
  /** Cadeaux en attente déjà annoncés, ou vus. */
  parcels?: string[]
}

const MESSAGES = {
  egg: { fr: 'Un nouvel œuf est arrivé !', en: 'A new egg has arrived!', de: 'Ein neues Ei ist da!' },
  hatched: { fr: "L'œuf a éclos !", en: 'The egg has hatched!', de: 'Das Ei ist geschlüpft!' },
  grown: { fr: 'Ta créature a grandi !', en: 'Your creature has grown!', de: 'Deine Kreatur ist gewachsen!' },
  hunger: { fr: 'Ta créature a faim.', en: 'Your creature is hungry.', de: 'Deine Kreatur hat Hunger.' },
  play: { fr: 'Ta créature veut jouer.', en: 'Your creature wants to play.', de: 'Deine Kreatur will spielen.' },
  // Ni le texte ni l'auteur : l'écran verrouillé se lit par-dessus l'épaule.
  letter: { fr: 'Tu as une lettre.', en: 'You have a letter.', de: 'Du hast einen Brief.' },
  gift: { fr: "Un ami t'a envoyé un cadeau.", en: 'A friend sent you a gift.', de: 'Ein Freund hat dir etwas geschickt.' },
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

/** Les anciennes pages demandent 1 ou 3 par jour : demandes et nouvelles. */
const oldLimits = (max: number): Limits => ({ letters: 0, attention: max, friends: 0, news: max })

function parseLimits(limits: any, max: unknown): Limits | null {
  if (!limits) return max === 1 || max === 3 ? oldLimits(max) : null
  const valid = KINDS.every((k) => Number.isInteger(limits[k]) && limits[k] >= 0 && limits[k] <= ALERT_MAX)
  if (!valid || !KINDS.some((k) => limits[k] > 0)) return null
  return Object.fromEntries(KINDS.map((k) => [k, limits[k] as number])) as Limits
}

export function parseWatcher(raw: any): Watcher | null {
  const { subscription, max, zone, screen, lang } = raw ?? {}
  const limits = parseLimits(raw?.limits, max)
  const { endpoint, keys } = subscription ?? {}
  if (!text(endpoint, 1000) || !pushAddress(endpoint)) return null
  // Une clé publique de 65 octets et un secret de 16, en base64url.
  if (!/^[\w-]{87}=?$/.test(keys?.p256dh) || !/^[\w-]{22}(==)?$/.test(keys?.auth)) return null
  if (!limits) return null
  if (!text(zone, 60) || !knownZone(zone)) return null
  return {
    endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    limits,
    lang: lang === 'en' || lang === 'de' ? lang : 'fr',
    zone,
    screen: typeof screen === 'string' && SCREEN_ID.test(screen) ? screen : undefined,
  }
}

/** Œuf, éclosion ou nouvel âge. */
function bigNews(seen: Summary, now: Summary): 'egg' | 'hatched' | 'grown' | null {
  if (now.count > seen.count) return 'egg'
  if (now.id === seen.id && now.stage > seen.stage) return now.stage === 1 ? 'hatched' : 'grown'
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

/** Un cadeau qui attend, réduit à ce que l'annonce en dit. */
export interface Waiting {
  id: string
  gift: { kind: string }
}

/**
 * Ce qu'il faut retenir et, peut-être, annoncer. Rend le même objet si rien ne
 * change. La nuit ou le quota atteint, l'ancien état reste : la nouvelle attendra.
 * Une seule annonce à la fois : le reste au passage suivant.
 */
export function decide(
  watcher: Watcher,
  now: Summary | null,
  at: Date,
  visible: boolean,
  waiting: Waiting[] = [],
): { watcher: Watcher; message?: string; topic?: Kind } {
  const limits = watcher.limits ?? oldLimits(watcher.max ?? 0)
  const { day, hour } = local(watcher.zone, at)
  const today = watcher.day === day ? watcher.sent : undefined
  const sent: Partial<Limits> = typeof today === 'number' ? { attention: today, news: today } : { ...today }
  const can = (kind: Kind) => hour >= 9 && hour < 21 && (sent[kind] ?? 0) < limits[kind]
  let next = watcher
  let message: string | undefined
  let topic: Kind | undefined
  const say = (kind: Kind, key: keyof typeof MESSAGES) => {
    next = { ...next, day, sent: { ...sent, [kind]: (sent[kind] ?? 0) + 1 } }
    message = MESSAGES[key][watcher.lang ?? 'fr']
    topic = kind
  }

  const kindOf = (p: Waiting): Kind => (p.gift.kind === 'letter' ? 'letters' : 'friends')
  const before = watcher.parcels ?? []
  const fresh = waiting.filter((p) => !before.includes(p.id))
  // Vus à l'écran, ou d'un sujet éteint : rien à annoncer, jamais.
  const seen = fresh.filter((p) => visible || !limits[kindOf(p)])
  const due = fresh.filter((p) => !seen.includes(p))
  const kind = (['letters', 'friends'] as const).find((k) => can(k) && due.some((p) => kindOf(p) === k))
  if (kind) {
    say(kind, kind === 'letters' ? 'letter' : 'gift')
    seen.push(...due.filter((p) => kindOf(p) === kind))
  }
  const known = [...before.filter((id) => waiting.some((p) => p.id === id)), ...seen.map((p) => p.id)]
  if (!isDeepStrictEqual(known, before)) next = { ...next, parcels: known }

  if (now) {
    const old = watcher.seen
    const event = old && !visible ? bigNews(old, now) : null
    const need = old && !visible && now.id === old.id && !old.need ? now.need : null
    // Chaque sujet à part : en attente, il garde son ancien état sans retenir l'autre.
    let seen = now
    if (event && limits.news) {
      if (!message && can('news')) say('news', event)
      else seen = { ...seen, id: old!.id, stage: old!.stage, count: old!.count }
    }
    if (need && limits.attention) {
      if (!message && can('attention')) say('attention', need)
      else seen = { ...seen, need: old!.need }
    }
    if (!isDeepStrictEqual(old, seen)) next = { ...next, seen }
  }
  return { watcher: next, ...(message && { message, topic }) }
}
