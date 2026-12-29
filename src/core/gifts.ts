/**
 * Cadeaux entre amis : une friandise (une par ami et par jour), un objet, ou un
 * de ses œufs pas encore éclos. Objets et œufs changent de maison. Le serveur les
 * garde jusqu'à l'ouverture.
 */
import { dayFor, newCreature, nextId, shownCount, withUnique } from './game'
import { addItem, isItem, type ItemId } from './items'
import { CELEBRATE_SECONDS, MAX_CREATURES, MAX_SHOWN, stageFor } from './rules'
import { SPECIES } from './species'
import type { Creature, GameState, Shell, Species, Variant } from './types'

export type GiftContent =
  | { kind: 'treat' }
  | { kind: 'egg'; species: Species; variant: Variant; shell?: Shell }
  | { kind: 'item'; item: ItemId }

/** Ce qu'on choisit d'offrir : la friandise, un de ses œufs ou un de ses objets. */
export type Offer = { kind: 'treat' } | { kind: 'egg'; id: number } | { kind: 'item'; item: ItemId }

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
    const shell = [1, 2, 3].includes(raw.shell) && { shell: raw.shell as Shell }
    return { kind: 'egg', species: raw.species, variant: raw.variant, ...shell }
  }
  if (raw?.kind === 'item' && isItem(raw.item)) return { kind: 'item', item: raw.item }
  return null
}

export function parseOffer(raw: any): Offer | null {
  if (raw?.kind === 'treat') return { kind: 'treat' }
  if (raw?.kind === 'egg' && typeof raw.id === 'number') return { kind: 'egg', id: raw.id }
  if (raw?.kind === 'item' && isItem(raw.item)) return { kind: 'item', item: raw.item }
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

/** Ce que devient ma partie une fois le cadeau reçu par le serveur. */
export function give(state: GameState, code: string, offer: Offer, today: string): GameState {
  if (offer.kind === 'treat') {
    const day = dayFor(state, today)
    if (day.treated.includes(code)) return state
    day.treated = [...day.treated, code]
    return { ...state, day }
  }
  const trades = state.trades + 1
  if (offer.kind === 'item') {
    return state.items[offer.item] ? { ...addItem(state, offer.item, -1), trades } : state
  }
  // Même éclos entre-temps : il est déjà parti chez l'ami.
  const creatures = state.creatures.filter((c) => c.id !== offer.id)
  if (creatures.length === state.creatures.length || !creatures.length) return state
  if (!creatures.some((c) => c.shown)) creatures[0] = { ...creatures[0]!, shown: true }
  return { ...state, creatures, given: [...state.given, offer.id], trades }
}

/** Faux tant qu'il n'y a pas de quoi l'accueillir : le cadeau attend. */
export function canOpen(state: GameState, gift: GiftContent): boolean {
  if (gift.kind === 'egg') return state.creatures.length < MAX_CREATURES
  if (gift.kind === 'item') return true
  return state.creatures.some((c) => c.shown && !c.outing && stageFor(c.xp) !== 'egg')
}

export function openGift(state: GameState, parcel: Parcel): GameState {
  if (state.opened.includes(parcel.id) || !canOpen(state, parcel.gift)) return state
  const opened = [...state.opened, parcel.id].slice(-MAX_OPENED)
  const next = { ...state, opened, trades: state.trades + 1 }
  const gift = parcel.gift
  if (gift.kind === 'item') return addItem(next, gift.item)
  if (gift.kind === 'egg') {
    const egg = newCreature(nextId(state), gift.species, () => 0)
    egg.variant = gift.variant
    egg.shell = gift.shell ?? 0
    egg.shown = shownCount(state) < MAX_SHOWN
    return { ...next, creatures: [...state.creatures, egg], uniques: withUnique(state.uniques, egg.species) }
  }
  const creatures = state.creatures.map((c) =>
    c.shown && !c.outing && stageFor(c.xp) !== 'egg'
      ? { ...c, gauges: { ...c.gauges, hunger: 100 }, ignoredSeconds: 0, celebrateSeconds: CELEBRATE_SECONDS }
      : c,
  )
  return { ...next, creatures }
}
