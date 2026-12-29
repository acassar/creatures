/**
 * Les objets du joueur : accessoires à porter et souvenirs rapportés de sortie.
 * `GameState.items` compte ceux qu'il possède et que personne ne porte.
 */
import { words } from '../i18n'
import type { GameState } from './types'

const NAMES = words({
  bow: ['Nœud', 'Bow', 'Schleife'],
  cap: ['Casquette', 'Cap', 'Kappe'],
  scarf: ['Écharpe', 'Scarf', 'Schal'],
  flower: ['Fleur', 'Flower', 'Blume'],
  glasses: ['Lunettes de soleil', 'Sunglasses', 'Sonnenbrille'],
  crown: ['Couronne', 'Crown', 'Krone'],
  clover: ['Trèfle', 'Clover', 'Kleeblatt'],
  feather: ['Plume', 'Feather', 'Feder'],
  marble: ['Bille', 'Marble', 'Murmel'],
  acorn: ['Gland', 'Acorn', 'Eichel'],
  mushroom: ['Champignon', 'Mushroom', 'Pilz'],
  pinecone: ['Pomme de pin', 'Pine cone', 'Tannenzapfen'],
  shell: ['Coquillage', 'Seashell', 'Muschel'],
  starfish: ['Étoile de mer', 'Starfish', 'Seestern'],
  seaglass: ['Verre poli', 'Sea glass', 'Meerglas'],
})
const item = (id: keyof typeof NAMES) => ({
  get name() {
    return NAMES[id]
  },
})

export const ACCESSORIES = {
  bow: item('bow'),
  cap: item('cap'),
  scarf: item('scarf'),
  flower: item('flower'),
  glasses: item('glasses'),
  crown: item('crown'),
}
export const SOUVENIRS = {
  clover: item('clover'),
  feather: item('feather'),
  marble: item('marble'),
  acorn: item('acorn'),
  mushroom: item('mushroom'),
  pinecone: item('pinecone'),
  shell: item('shell'),
  starfish: item('starfish'),
  seaglass: item('seaglass'),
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
