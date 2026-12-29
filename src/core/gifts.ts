/**
 * Cadeaux entre amis : une friandise (une par ami et par jour) ou un de ses œufs
 * pas encore éclos, qui change alors de maison. Le serveur les garde jusqu'à
 * l'ouverture.
 */
import { dayFor, newCreature, shownCount } from './game'
import { CELEBRATE_SECONDS, MAX_CREATURES, MAX_SHOWN, stageFor } from './rules'
import { SPECIES } from './species'
import type { Creature, GameState, Species, Variant } from './types'

export type GiftContent =
  | { kind: 'treat' }
  | { kind: 'egg'; species: Species; variant: Variant }

export interface Parcel {
  id: string
  from: string
  name: string
  gift: GiftContent
}

export const MAX_OPENED = 40
const VARIANTS = ['common', 'rare', 'epic', 'legendary']

/** `null` si le cadeau n'est pas connu de cette version. */
export function parseGift(raw: any): GiftContent | null {
  if (raw?.kind === 'treat') return { kind: 'treat' }
  if (raw?.kind === 'egg' && Object.hasOwn(SPECIES, raw.species) && VARIANTS.includes(raw.variant)) {
    return { kind: 'egg', species: raw.species, variant: raw.variant }
  }
  return null
}

export function parseParcel(raw: any): Parcel | null {
  const gift = parseGift(raw?.gift)
  if (!gift || typeof raw.id !== 'string' || typeof raw.from !== 'string') return null
  return { id: raw.id, from: raw.from, name: typeof raw.name === 'string' ? raw.name : '', gift }
}

/** Les œufs qu'on peut offrir : il reste toujours une créature à la maison. */
export function giftableEggs(state: GameState): Creature[] {
  if (state.creatures.length < 2) return []
  return state.creatures.filter((c) => stageFor(c.xp) === 'egg')
}

export const treatedToday = (state: GameState, code: string, today: string) =>
  dayFor(state, today).treated.includes(code)

/** Ce que devient ma partie une fois le cadeau parti ; `egg` : l'œuf offert. */
export function give(state: GameState, code: string, egg: number | null, today: string): GameState {
  if (egg === null) {
    const day = dayFor(state, today)
    if (day.treated.includes(code)) return state
    day.treated = [...day.treated, code]
    return { ...state, day }
  }
  if (!giftableEggs(state).some((c) => c.id === egg)) return state
  const creatures = state.creatures.filter((c) => c.id !== egg)
  if (!creatures.some((c) => c.shown)) creatures[0] = { ...creatures[0]!, shown: true }
  return { ...state, creatures }
}

/** Faux tant qu'il n'y a pas de quoi l'accueillir : le cadeau attend. */
export function canOpen(state: GameState, gift: GiftContent): boolean {
  if (gift.kind === 'egg') return state.creatures.length < MAX_CREATURES
  return state.creatures.some((c) => c.shown && stageFor(c.xp) !== 'egg')
}

export function openGift(state: GameState, parcel: Parcel): GameState {
  if (state.opened.includes(parcel.id) || !canOpen(state, parcel.gift)) return state
  const next = { ...state, opened: [...state.opened, parcel.id].slice(-MAX_OPENED) }
  const gift = parcel.gift
  if (gift.kind === 'egg') {
    const id = Math.max(0, ...state.creatures.map((c) => c.id)) + 1
    const egg = newCreature(id, gift.species, () => 0)
    egg.variant = gift.variant
    egg.shown = shownCount(state) < MAX_SHOWN
    return { ...next, creatures: [...state.creatures, egg] }
  }
  const creatures = state.creatures.map((c) =>
    c.shown && stageFor(c.xp) !== 'egg'
      ? { ...c, gauges: { ...c.gauges, hunger: 100 }, ignoredSeconds: 0, celebrateSeconds: CELEBRATE_SECONDS }
      : c,
  )
  return { ...next, creatures }
}
