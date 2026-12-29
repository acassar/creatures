/**
 * Les objets du joueur : accessoires à porter et souvenirs rapportés de sortie.
 * `GameState.items` compte ceux qu'il possède et que personne ne porte.
 */
import type { GameState } from './types'

export const ACCESSORIES = {
  bow: { name: 'Nœud' },
  cap: { name: 'Casquette' },
  scarf: { name: 'Écharpe' },
  flower: { name: 'Fleur' },
  glasses: { name: 'Lunettes de soleil' },
  crown: { name: 'Couronne' },
}
export const SOUVENIRS = {
  clover: { name: 'Trèfle' },
  feather: { name: 'Plume' },
  marble: { name: 'Bille' },
  acorn: { name: 'Gland' },
  mushroom: { name: 'Champignon' },
  pinecone: { name: 'Pomme de pin' },
  shell: { name: 'Coquillage' },
  starfish: { name: 'Étoile de mer' },
  seaglass: { name: 'Verre poli' },
}

export type AccessoryId = keyof typeof ACCESSORIES
export type SouvenirId = keyof typeof SOUVENIRS
export type ItemId = AccessoryId | SouvenirId
export type Items = Partial<Record<ItemId, number>>

export const MAX_ITEM = 999

export const isAccessory = (v: unknown): v is AccessoryId =>
  typeof v === 'string' && Object.hasOwn(ACCESSORIES, v)
export const isItem = (v: unknown): v is ItemId =>
  isAccessory(v) || (typeof v === 'string' && Object.hasOwn(SOUVENIRS, v))

export const itemName = (id: ItemId) =>
  isAccessory(id) ? ACCESSORIES[id].name : SOUVENIRS[id].name

/** Ajoute (ou retire, avec `count` négatif) des exemplaires. */
export function addItem(state: GameState, id: ItemId, count = 1): GameState {
  const total = Math.min(MAX_ITEM, Math.max(0, (state.items[id] ?? 0) + count))
  const items = { ...state.items, [id]: total }
  if (!total) delete items[id]
  return { ...state, items }
}

/** Fait porter un accessoire possédé (ou rien) ; l'ancien retourne avec les autres. */
export function wear(state: GameState, creatureId: number, id: AccessoryId | null): GameState {
  const creature = state.creatures.find((c) => c.id === creatureId)
  if (!creature || creature.wearing === id || (id && !state.items[id])) return state
  let next = state
  if (id) next = addItem(next, id, -1)
  if (creature.wearing) next = addItem(next, creature.wearing)
  return {
    ...next,
    creatures: next.creatures.map((c) => (c.id === creatureId ? { ...c, wearing: id } : c)),
  }
}

export function parseItems(raw: unknown): Items {
  const items: Items = {}
  if (!raw || typeof raw !== 'object') return items
  for (const [id, n] of Object.entries(raw)) {
    if (isItem(id) && Number.isInteger(n) && (n as number) > 0) {
      items[id] = Math.min(MAX_ITEM, n as number)
    }
  }
  return items
}
