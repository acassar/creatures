/** La fusion : trois objets identiques donnent une trouvaille plus rare. */
import {
  ACCESSORIES,
  TOYS,
  addItem,
  isObject,
  itemRarity,
  type AccessoryId,
  type ItemId,
  type ObjectId,
} from './items'
import { PLACES, type Place } from './outings'
import {
  FUSION_COSMETIC_ODDS,
  FUSION_COUNT,
  FUSION_ODDS,
  TRIO_FUSION_ODDS,
  drawRarity,
} from './rules'
import type { GameState, Variant } from './types'

export const canFuse = (state: GameState, id: ItemId): id is ObjectId =>
  isObject(id) && itemRarity(id) !== 'legendary' && (state.items[id] ?? 0) >= FUSION_COUNT

/** `held` : l'objet d'un envoi sans réponse, dont un exemplaire est peut-être déjà parti. */
export const fusable = (state: GameState, id: ItemId, held: ItemId | null): id is ObjectId =>
  canFuse(state, id) && state.items[id]! - (held === id ? 1 : 0) >= FUSION_COUNT

/** Les raretés possibles : selon le lieu pour un souvenir commun, sinon selon la rareté. */
function odds(id: ObjectId) {
  const rarity = itemRarity(id)
  if (rarity === 'rare') return FUSION_ODDS.rare
  if (rarity === 'epic') return FUSION_ODDS.epic
  const place = (Object.keys(PLACES) as Place[]).find((p) =>
    (PLACES[p].souvenirs as ObjectId[]).includes(id),
  )
  return FUSION_ODDS[place ?? 'garden']
}

function draw(state: GameState, input: ObjectId, random: () => number): ItemId {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!
  // Une fusion d'objets rares rend parfois le cosmétique d'un trio déjà débloqué.
  if (itemRarity(input) === 'rare' && state.trios.length && random() < TRIO_FUSION_ODDS) {
    return PLACES[pick(state.trios)].reward
  }
  const rarity: Variant = drawRarity(random(), odds(input))
  const cosmetics = (Object.keys(ACCESSORIES) as AccessoryId[]).filter(
    (a) => ACCESSORIES[a].source === 'fusion' && ACCESSORIES[a].rarity === rarity,
  )
  // Jamais l'objet qu'on vient de fusionner.
  const objects = (Object.keys(TOYS) as (keyof typeof TOYS)[]).filter(
    (o) => TOYS[o].rarity === rarity && o !== input,
  )
  return random() < FUSION_COSMETIC_ODDS ? pick(cosmetics) : pick(objects)
}

export function fuse(
  state: GameState,
  id: ItemId,
  now: number = Date.now(),
  random: () => number = Math.random,
): GameState {
  if (!canFuse(state, id)) return state
  const got = draw(state, id, random)
  const next = addItem(addItem(state, id, -FUSION_COUNT), got)
  // `trades` : la copie d'avant la fusion ne doit pas rendre les trois objets.
  return { ...next, fused: { item: got, at: now }, trades: state.trades + 1 }
}
