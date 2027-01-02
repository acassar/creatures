/** Reprendre une partie : lire ce qui a été collé, et voir la partie avant de la prendre. */
import { STATE_LEVEL, unpackState } from './core/actions'
import { splitSyncLink } from './core/link'
import type { GameState } from './core/types'
import { MIN_KEY_LENGTH } from './sync'

export type Link = { url: string; key: string }

/** Code donné à la main et pas encore rejoint : retenu si l'appli se ferme avant. */
export const JOIN_KEY = 'creatures-joining'

/**
 * Faut-il prendre la partie de ce code, même moins avancée que celle d'ici ? Oui
 * quand il vient d'être donné à la main (`changed`), sur PC comme sur téléphone.
 */
export function joins(storage: Pick<Storage, 'getItem' | 'setItem'>, key: string, changed: boolean): boolean {
  if (changed && key) storage.setItem(JOIN_KEY, key)
  return !!key && storage.getItem(JOIN_KEY) === key
}

/**
 * Un lien de partie entier, ou son code seul (pris sur le serveur `server`).
 * `incomplete` : il en manque un bout.
 */
export function parseGameLink(text: string, server: string): Link | 'not-link' | 'incomplete' {
  const typed = text.trim()
  if (!typed || /\s/.test(typed)) return 'not-link'
  if (typed.includes('#')) {
    const link = splitSyncLink(typed)
    if (!link) return 'not-link'
    if (link.key.length < MIN_KEY_LENGTH) return 'incomplete'
    return { url: /^https?:\/\//i.test(link.url) ? link.url : `https://${link.url}`, key: link.key }
  }
  // Une adresse sans son code : le lien a été coupé.
  if (/^https?:\/\//i.test(typed) || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(typed)) return 'incomplete'
  if (typed.length >= MIN_KEY_LENGTH) return { url: server.trim().replace(/\/+$/, ''), key: typed }
  return /^[0-9a-f]{8,}$/i.test(typed) ? 'incomplete' : 'not-link'
}

export type Peek =
  | { status: 'found'; state: GameState }
  /** `unknown` : un serveur pas encore à jour ne sait pas montrer la partie. */
  | { status: 'none' | 'outdated' | 'offline' | 'unknown' }

/** La partie qu'un code désigne, sans la rejoindre. */
export async function peekGame({ url, key }: Link, today: string): Promise<Peek> {
  try {
    const response = await fetch(`${url.replace(/\/+$/, '')}/partie`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    })
    if (response.status === 404) return { status: 'unknown' }
    if (!response.ok) return { status: 'offline' }
    const reply = (await response.json()) as { data?: unknown; level?: unknown }
    if (Number(reply.level) > STATE_LEVEL) return { status: 'outdated' }
    const state = typeof reply.data === 'string' ? unpackState(reply.data, today) : null
    return state?.creatures.length ? { status: 'found', state } : { status: 'none' }
  } catch {
    return { status: 'offline' }
  }
}
