/**
 * Cadeaux entre amis. Ils attendent dans l'espace de qui les reçoit, jusqu'à ce
 * qu'il les ouvre : les deux n'ont pas besoin d'être là en même temps.
 */

import { parseVisitor, type Visitor } from './friends.js'

export type GiftContent =
  | { kind: 'treat'; courier?: Visitor }
  | { kind: 'egg'; species: string; variant: string; shell?: number; egg?: string }
  | { kind: 'item'; item: string }
  /** L'œuf rare offert pour le Discord : seul le serveur en envoie (voir accounts.ts). */
  | { kind: 'welcome' }
  | { kind: 'letter'; text: string; stamp: string; courier: Visitor }

export interface Parcel {
  id: string
  /** Code d'ami et pseudo de qui l'offre. */
  from: string
  name: string
  gift: GiftContent
}

/** Comme `LETTER_MAX` dans src/core/rules.ts : un test le vérifie. */
export const LETTER_MAX = 200
export const MAX_PARCELS = 30
/** Envois dont on se souvient, pour ne pas les recevoir deux fois. */
export const MAX_RECEIVED = 100
/** Cadeaux d'un même ami qui peuvent attendre à la fois. */
export const MAX_FROM_SAME = 5

const word = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 30

/** Ne garde que les champs attendus ; `null` si la forme est mauvaise. */
export function parseGift(raw: any): GiftContent | null {
  if (raw?.kind === 'treat') {
    const courier = parseVisitor(raw.courier)
    return { kind: 'treat', ...(courier && { courier }) }
  }
  if (raw?.kind === 'egg' && word(raw.species) && word(raw.variant)) {
    const shell = [1, 2, 3].includes(raw.shell) && { shell: raw.shell as number }
    const egg = word(raw.egg) && { egg: raw.egg as string }
    return { kind: 'egg', species: raw.species, variant: raw.variant, ...shell, ...egg }
  }
  if (raw?.kind === 'item' && word(raw.item)) return { kind: 'item', item: raw.item }
  if (raw?.kind === 'letter' && typeof raw.text === 'string' && word(raw.stamp)) {
    // Sans porteuse, une lettre ne part pas.
    const courier = parseVisitor(raw.courier)
    const text = raw.text.trim()
    if (!courier || !text || text.length > LETTER_MAX) return null
    return { kind: 'letter', text, stamp: raw.stamp, courier }
  }
  return null
}

export const hasRoomFor = (parcels: Parcel[], from: string) =>
  parcels.length < MAX_PARCELS && parcels.filter((p) => p.from === from).length < MAX_FROM_SAME
