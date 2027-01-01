/**
 * Lettres entre amis : un petit mot et un timbre, qu'une créature porte dans sa
 * bouche. Elle attend chez le destinataire qu'il la touche ; les lettres lues
 * restent dans sa boîte.
 */
import { LETTER_MAX, MAX_LETTERS } from './rules'

export const STAMPS = ['heart', 'star', 'paw', 'sun', 'flower', 'moon'] as const
export type Stamp = (typeof STAMPS)[number]

export interface Letter {
  /** Celui du colis : la même lettre ne se range pas deux fois. */
  id: string
  /** Code d'ami et pseudo de qui l'écrit. */
  from: string
  name: string
  text: string
  stamp: Stamp
  /** Quand elle a été lue. */
  at: number
}

export const isStamp = (v: unknown): v is Stamp => STAMPS.includes(v as Stamp)

/** Le mot tel qu'il part ; vide ou trop long, il ne part pas. */
export function letterText(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const text = v.trim()
  return text && text.length <= LETTER_MAX ? text : null
}

/** La boîte garde les dernières lettres lues, dans l'ordre. */
export function keepLetters(letters: Letter[]): Letter[] {
  const byId = new Map(letters.map((l) => [l.id, l]))
  return [...byId.values()].sort((a, b) => a.at - b.at).slice(-MAX_LETTERS)
}

export function parseLetters(raw: unknown): Letter[] {
  if (!Array.isArray(raw)) return []
  return keepLetters(
    raw.flatMap((l: any) => {
      const text = letterText(l?.text)
      if (!text || typeof l.id !== 'string' || typeof l.from !== 'string') return []
      const name = typeof l.name === 'string' ? l.name.slice(0, 20) : ''
      const at = Number.isFinite(l.at) ? (l.at as number) : 0
      return [{ id: l.id, from: l.from, name, text, stamp: isStamp(l.stamp) ? l.stamp : 'heart', at }]
    }),
  )
}
