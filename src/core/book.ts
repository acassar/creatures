/** Les carnets des objets et des cosmétiques : ce qu'on a déjà eu au moins une fois. */
import { ACCESSORIES, OBJECTS, SLOTS, SOUVENIRS, type ItemId, type Slot } from './items'
import { PLACES, type Place } from './outings'
import type { GameState } from './types'

export interface Section {
  /** Un lieu, la fusion ou un emplacement de cosmétiques. */
  key: Place | 'fusion' | Slot
  entries: { id: ItemId; found: boolean }[]
}

export function itemBook(state: GameState, kind: 'objects' | 'cosmetics'): Section[] {
  const entry = (id: ItemId) => ({ id, found: state.seen.includes(id) })
  if (kind === 'cosmetics') {
    const ids = Object.keys(ACCESSORIES) as (keyof typeof ACCESSORIES)[]
    return SLOTS.map((slot) => ({ key: slot, entries: ids.filter((id) => ACCESSORIES[id].slot === slot).map(entry) }))
  }
  const places = (Object.keys(PLACES) as Place[]).map((place) => ({
    key: place,
    entries: PLACES[place].souvenirs.map(entry),
  }))
  const fusion = (Object.keys(OBJECTS) as (keyof typeof OBJECTS)[]).filter((id) => !(id in SOUVENIRS))
  return [...places, { key: 'fusion', entries: fusion.map(entry) }]
}
