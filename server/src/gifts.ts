/**
 * Cadeaux entre amis. Ils attendent dans l'espace de qui les reçoit, jusqu'à ce
 * qu'il les ouvre : les deux n'ont pas besoin d'être là en même temps.
 */

export type GiftContent =
  | { kind: 'treat' }
  | { kind: 'egg'; species: string; variant: string }
  | { kind: 'item'; item: string }

export interface Parcel {
  id: string
  /** Code d'ami et pseudo de qui l'offre. */
  from: string
  name: string
  gift: GiftContent
}

export const MAX_PARCELS = 30
/** Cadeaux d'un même ami qui peuvent attendre à la fois. */
export const MAX_FROM_SAME = 5

const word = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 30

/** Ne garde que les champs attendus ; `null` si la forme est mauvaise. */
export function parseGift(raw: any): GiftContent | null {
  if (raw?.kind === 'treat') return { kind: 'treat' }
  if (raw?.kind === 'egg' && word(raw.species) && word(raw.variant)) {
    return { kind: 'egg', species: raw.species, variant: raw.variant }
  }
  if (raw?.kind === 'item' && word(raw.item)) return { kind: 'item', item: raw.item }
  return null
}

export const hasRoomFor = (parcels: Parcel[], from: string) =>
  parcels.length < MAX_PARCELS && parcels.filter((p) => p.from === from).length < MAX_FROM_SAME
