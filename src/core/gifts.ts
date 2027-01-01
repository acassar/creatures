/**
 * Cadeaux entre amis : une friandise (à volonté, portée par une créature jusqu'au
 * carton de l'ami), une lettre, un objet, ou un de ses œufs pas encore éclos. Objets et œufs
 * changent de maison. Le serveur les garde jusqu'à l'ouverture.
 */
import { visitorCreature, type Visitor } from './friends'
import { addEgg, newCreature, nextId, reward, shownCount, update, withUnique } from './game'
import { ACCESSORIES, addItem, isAccessory, isItem, wear, worn, type ItemId } from './items'
import { isStamp, keepLetters, letterText, type Stamp } from './letters'
import { MAX_SHOWN, stageFor, AWAKE_SECONDS, TREAT_XP } from './rules'
import { SPECIES, colorOf } from './species'
import type { Creature, GameState, Shell, Species, Variant } from './types'

export type GiftContent =
  /** `courier` : la créature qui l'apporte, telle que chez son maître. */
  | { kind: 'treat'; courier?: Visitor }
  /** `egg` : la rareté de l'œuf. */
  | { kind: 'egg'; species: Species; variant: Variant; shell?: Shell; egg?: Variant }
  | { kind: 'item'; item: ItemId }
  /** L'œuf rare offert pour le Discord, envoyé par le serveur. */
  | { kind: 'welcome' }
  /** `courier` absent : une porteuse inconnue de cette version. */
  | { kind: 'letter'; text: string; stamp: Stamp; courier?: Visitor }

/** Ce qu'on choisit d'offrir : la friandise, un de ses œufs ou un de ses objets. */
export type Offer = { kind: 'treat' } | { kind: 'egg'; id: number } | { kind: 'item'; item: ItemId }

export interface Parcel {
  id: string
  from: string
  name: string
  gift: GiftContent
}

export const MAX_OPENED = 40
/** Friandises gardées dans le carton ; la plus ancienne laisse sa place. */
export const MAX_TREATS = 12
const VARIANTS = ['common', 'rare', 'epic', 'legendary']

/** `null` si le cadeau n'est pas connu de cette version. */
export function parseGift(raw: any): GiftContent | null {
  const courier = Array.isArray(raw?.courier?.aptitudes) && visitorCreature(-1, raw.courier)
  const carried = courier ? { courier: raw.courier as Visitor } : {}
  if (raw?.kind === 'treat') return { kind: 'treat', ...carried }
  if (raw?.kind === 'letter') {
    const text = letterText(raw.text)
    if (!text) return null
    return { kind: 'letter', text, stamp: isStamp(raw.stamp) ? raw.stamp : 'heart', ...carried }
  }
  if (raw?.kind === 'egg' && Object.hasOwn(SPECIES, raw.species) && VARIANTS.includes(raw.variant)) {
    const shell = [1, 2, 3].includes(raw.shell) && { shell: raw.shell as Shell }
    const egg = VARIANTS.includes(raw.egg) && { egg: raw.egg as Variant }
    return { kind: 'egg', species: raw.species, variant: raw.variant, ...shell, ...egg }
  }
  if (raw?.kind === 'item' && isItem(raw.item)) return { kind: 'item', item: raw.item }
  if (raw?.kind === 'welcome') return { kind: 'welcome' }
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

/** Une suite de tirages fixée par un texte. */
function seeded(text: string): () => number {
  let a = 2166136261
  for (const char of text) a = Math.imul(a ^ char.charCodeAt(0), 16777619)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Les œufs qu'on peut offrir : il reste toujours une créature à la maison. */
export function giftableEggs(state: GameState): Creature[] {
  if (state.creatures.length < 2) return []
  return state.creatures.filter((c) => stageFor(c.xp) === 'egg' && !c.bound)
}

/** Ce que devient ma partie une fois le cadeau reçu par le serveur. */
export function give(state: GameState, offer: Offer): GameState {
  // La réserve de friandises est sans fin.
  if (offer.kind === 'treat') return state
  const trades = state.trades + 1
  if (offer.kind === 'item') {
    if (state.items[offer.item]) return { ...addItem(state, offer.item, -1), trades }
    // Mis pendant l'envoi : il est déjà chez l'ami, on le retire à qui le porte.
    const id = offer.item
    if (!isAccessory(id)) return state
    const { slot } = ACCESSORIES[id]
    const wearer = state.creatures.find((c) => c.outfit[slot] === id)
    if (!wearer) return state
    // Retiré, il revient au carton, d'où il part.
    return { ...addItem(wear(state, wearer.id, null, slot), id, -1), trades }
  }
  // Même éclos entre-temps : il est déjà parti chez l'ami.
  const gone = state.creatures.find((c) => c.id === offer.id)
  const creatures = state.creatures.filter((c) => c.id !== offer.id)
  if (!gone || !creatures.length) return state
  if (!creatures.some((c) => c.shown)) creatures[0] = { ...creatures[0]!, shown: true }
  // Habillé entre-temps, il rend ses cosmétiques.
  const kept = worn(gone.outfit).reduce((s, id) => addItem(s, id), state)
  return { ...kept, creatures, given: [...state.given, offer.id], trades }
}

export function openGift(state: GameState, parcel: Parcel, now: number = Date.now()): GameState {
  if (state.opened.includes(parcel.id) || state.letters.some((l) => l.id === parcel.id)) return state
  const opened = [...state.opened, parcel.id].slice(-MAX_OPENED)
  const next = { ...state, opened, trades: state.trades + 1 }
  const gift = parcel.gift
  if (gift.kind === 'item') return addItem(next, gift.item)
  if (gift.kind === 'welcome') {
    // Tiré d'après le numéro du colis : le même sur chaque appareil, sans nouvel essai.
    const added = addEgg(next, seeded(parcel.id), 'rare')
    const creatures = added.creatures.map((c, i) => (i === added.creatures.length - 1 ? { ...c, bound: true as const } : c))
    return { ...added, creatures }
  }
  if (gift.kind === 'egg') {
    const egg = newCreature(nextId(state), gift.species, () => 0)
    egg.variant = colorOf(gift.species, gift.variant)
    egg.egg = gift.egg ?? 'common'
    egg.shell = gift.shell ?? 0
    egg.shown = shownCount(state) < MAX_SHOWN
    return { ...next, creatures: [...state.creatures, egg], uniques: withUnique(state.uniques, egg.species) }
  }
  if (gift.kind === 'letter') {
    const { text, stamp } = gift
    const letter = { id: parcel.id, from: parcel.from, name: parcel.name, text, stamp, at: now }
    return { ...next, letters: keepLetters([...state.letters, letter]) }
  }
  const treat = { id: parcel.id, from: parcel.name }
  return { ...next, treats: [...state.treats, treat].slice(-MAX_TREATS) }
}

/** Une créature mange une friandise du carton : de l'XP, aussi pour l'œuf. */
export function snack(
  state: GameState,
  creatureId: number,
  treatId: string,
  today: string,
  now: number = Date.now(),
): GameState {
  const creature = state.creatures.find((c) => c.id === creatureId)
  const treats = state.treats.filter((t) => t.id !== treatId)
  if (!creature || creature.outing || stageFor(creature.xp) === 'egg') return state
  if (treats.length === state.treats.length) return state
  const next = update({ ...state, treats, trades: state.trades + 1 }, creatureId, (c) => ({
    ...c,
    gauges: { ...c.gauges, hunger: 100 },
    ignoredSeconds: 0,
    awakeUntil: now + AWAKE_SECONDS * 1000,
  }))
  return reward(next, 'friends', TREAT_XP, today)
}
