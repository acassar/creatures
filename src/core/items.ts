/**
 * Les objets du joueur : cosmétiques à porter et objets (souvenirs des sorties, objets
 * de fusion). `GameState.items` compte ceux qu'il possède et que personne ne porte.
 */
import { words } from '../i18n'
import type { GameState, Variant } from './types'

const NAMES = words({
  bow: ['Nœud', 'Bow', 'Schleife'],
  cap: ['Casquette', 'Cap', 'Kappe'],
  scarf: ['Écharpe', 'Scarf', 'Schal'],
  flower: ['Fleur', 'Flower', 'Blume'],
  glasses: ['Lunettes de soleil', 'Sunglasses', 'Sonnenbrille'],
  crown: ['Couronne', 'Crown', 'Krone'],
  straw: ['Chapeau de paille', 'Straw hat', 'Strohhut'],
  leafcape: ['Cape de feuilles', 'Leaf cape', 'Blätterumhang'],
  buoy: ['Bouée', 'Swim ring', 'Schwimmring'],
  bobble: ['Bonnet à pompon', 'Bobble hat', 'Bommelmütze'],
  partyhat: ['Chapeau de fête', 'Party hat', 'Partyhut'],
  wizard: ['Chapeau de magicien', 'Wizard hat', 'Zaubererhut'],
  pirate: ['Chapeau de pirate', 'Pirate hat', 'Piratenhut'],
  halo: ['Auréole', 'Halo', 'Heiligenschein'],
  roundglasses: ['Lunettes rondes', 'Round glasses', 'Runde Brille'],
  mustache: ['Moustache', 'Moustache', 'Schnurrbart'],
  mask: ['Masque de héros', 'Hero mask', 'Heldenmaske'],
  starglasses: ['Lunettes étoilées', 'Star glasses', 'Sternenbrille'],
  bowtie: ['Nœud papillon', 'Bow tie', 'Fliege'],
  bell: ['Grelot', 'Jingle bell', 'Glöckchen'],
  pearls: ['Collier de perles', 'Pearl necklace', 'Perlenkette'],
  medal: ['Médaille d’or', 'Gold medal', 'Goldmedaille'],
  backpack: ['Sac à dos', 'Backpack', 'Rucksack'],
  sweater: ['Pull rayé', 'Striped sweater', 'Ringelpulli'],
  herocape: ['Cape de héros', 'Hero cape', 'Heldenumhang'],
  armor: ['Petite armure', 'Little armour', 'Kleine Rüstung'],
  wings: ['Ailes de fée', 'Fairy wings', 'Feenflügel'],
  clover: ['Trèfle', 'Clover', 'Kleeblatt'],
  feather: ['Plume', 'Feather', 'Feder'],
  marble: ['Bille', 'Marble', 'Murmel'],
  acorn: ['Gland', 'Acorn', 'Eichel'],
  mushroom: ['Champignon', 'Mushroom', 'Pilz'],
  pinecone: ['Pomme de pin', 'Pine cone', 'Tannenzapfen'],
  shell: ['Coquillage', 'Seashell', 'Muschel'],
  starfish: ['Étoile de mer', 'Starfish', 'Seestern'],
  seaglass: ['Verre poli', 'Sea glass', 'Meerglas'],
  spintop: ['Toupie', 'Spinning top', 'Kreisel'],
  kite: ['Cerf-volant', 'Kite', 'Drachen'],
  boat: ['Petit bateau', 'Little boat', 'Bötchen'],
  bottle: ['Message en bouteille', 'Message in a bottle', 'Flaschenpost'],
  lantern: ['Lanterne', 'Lantern', 'Laterne'],
  handbell: ['Clochette', 'Hand bell', 'Handglocke'],
  snowglobe: ['Boule à neige', 'Snow globe', 'Schneekugel'],
  musicbox: ['Boîte à musique', 'Music box', 'Spieluhr'],
  map: ['Carte au trésor', 'Treasure map', 'Schatzkarte'],
  pearl: ['Perle géante', 'Giant pearl', 'Riesenperle'],
  starjar: ['Étoile en bocal', 'Star in a jar', 'Stern im Glas'],
  lamp: ['Lampe magique', 'Magic lamp', 'Wunderlampe'],
})

/** Un emplacement par partie du corps : une créature porte un cosmétique sur chacun. */
export const SLOTS = ['head', 'face', 'neck', 'body'] as const
export type Slot = (typeof SLOTS)[number]

const item = <R extends Variant>(id: keyof typeof NAMES, rarity: R) => ({
  rarity,
  get name() {
    return NAMES[id]
  },
})
/** `source` : d'où il vient (`outing` : accessoire d'un lieu, `trio` : récompense d'un lieu). */
const wearable = (id: keyof typeof NAMES, slot: Slot, rarity: Variant, source: 'outing' | 'trio' | 'fusion') => ({
  rarity,
  get name() {
    return NAMES[id]
  },
  slot,
  source,
})

/** Les cosmétiques. */
export const ACCESSORIES = {
  bow: wearable('bow', 'head', 'common', 'outing'),
  flower: wearable('flower', 'head', 'common', 'outing'),
  cap: wearable('cap', 'head', 'common', 'outing'),
  crown: wearable('crown', 'head', 'rare', 'outing'),
  straw: wearable('straw', 'head', 'epic', 'trio'),
  bobble: wearable('bobble', 'head', 'rare', 'fusion'),
  partyhat: wearable('partyhat', 'head', 'rare', 'fusion'),
  wizard: wearable('wizard', 'head', 'epic', 'fusion'),
  pirate: wearable('pirate', 'head', 'epic', 'fusion'),
  halo: wearable('halo', 'head', 'legendary', 'fusion'),
  glasses: wearable('glasses', 'face', 'rare', 'outing'),
  roundglasses: wearable('roundglasses', 'face', 'rare', 'fusion'),
  mustache: wearable('mustache', 'face', 'rare', 'fusion'),
  mask: wearable('mask', 'face', 'epic', 'fusion'),
  starglasses: wearable('starglasses', 'face', 'legendary', 'fusion'),
  scarf: wearable('scarf', 'neck', 'common', 'outing'),
  bowtie: wearable('bowtie', 'neck', 'rare', 'fusion'),
  bell: wearable('bell', 'neck', 'rare', 'fusion'),
  pearls: wearable('pearls', 'neck', 'epic', 'fusion'),
  medal: wearable('medal', 'neck', 'legendary', 'fusion'),
  leafcape: wearable('leafcape', 'body', 'epic', 'trio'),
  buoy: wearable('buoy', 'body', 'epic', 'trio'),
  backpack: wearable('backpack', 'body', 'rare', 'fusion'),
  sweater: wearable('sweater', 'body', 'rare', 'fusion'),
  herocape: wearable('herocape', 'body', 'epic', 'fusion'),
  armor: wearable('armor', 'body', 'epic', 'fusion'),
  wings: wearable('wings', 'body', 'legendary', 'fusion'),
}
export const SOUVENIRS = {
  clover: item('clover', 'common'),
  feather: item('feather', 'common'),
  marble: item('marble', 'rare'),
  acorn: item('acorn', 'common'),
  mushroom: item('mushroom', 'common'),
  pinecone: item('pinecone', 'rare'),
  shell: item('shell', 'common'),
  starfish: item('starfish', 'common'),
  seaglass: item('seaglass', 'rare'),
}
/** Les objets qu'on n'obtient que par fusion. */
export const TOYS = {
  spintop: item('spintop', 'rare'),
  kite: item('kite', 'rare'),
  boat: item('boat', 'rare'),
  bottle: item('bottle', 'rare'),
  lantern: item('lantern', 'rare'),
  handbell: item('handbell', 'rare'),
  snowglobe: item('snowglobe', 'epic'),
  musicbox: item('musicbox', 'epic'),
  map: item('map', 'epic'),
  pearl: item('pearl', 'epic'),
  starjar: item('starjar', 'legendary'),
  lamp: item('lamp', 'legendary'),
}

export type AccessoryId = keyof typeof ACCESSORIES
export type SouvenirId = keyof typeof SOUVENIRS
export type ObjectId = SouvenirId | keyof typeof TOYS
export type ItemId = AccessoryId | ObjectId
export type Items = Partial<Record<ItemId, number>>
export type Outfit = Partial<Record<Slot, AccessoryId>>

export const OBJECTS = { ...SOUVENIRS, ...TOYS }

export const MAX_ITEM = 999

export const isAccessory = (v: unknown): v is AccessoryId =>
  typeof v === 'string' && Object.hasOwn(ACCESSORIES, v)
export const isObject = (v: unknown): v is ObjectId =>
  typeof v === 'string' && Object.hasOwn(OBJECTS, v)
export const isItem = (v: unknown): v is ItemId => isAccessory(v) || isObject(v)
export const isSlot = (v: unknown): v is Slot => (SLOTS as readonly unknown[]).includes(v)

const entry = (id: ItemId) => (isAccessory(id) ? ACCESSORIES[id] : OBJECTS[id])
export const itemName = (id: ItemId) => entry(id).name
export const itemRarity = (id: ItemId): Variant => entry(id).rarity
/** Le cosmétique d'un trio, marqué « ★ » partout. */
export const isSpecial = (id: ItemId) => isAccessory(id) && ACCESSORIES[id].source === 'trio'

export const worn = (outfit: Outfit): AccessoryId[] =>
  SLOTS.map((slot) => outfit[slot]).filter((id) => id !== undefined)

/** Les exemplaires possédés, rangés ou portés. */
export const owned = (state: GameState, id: ItemId) =>
  (state.items[id] ?? 0) +
  (isAccessory(id) ? state.creatures.filter((c) => c.outfit[ACCESSORIES[id].slot] === id).length : 0)

/** Un don à confirmer : le dernier exemplaire, ou une rareté au-dessus de « rare ». */
export const precious = (state: GameState, id: ItemId) =>
  owned(state, id) < 2 || itemRarity(id) === 'epic' || itemRarity(id) === 'legendary'

/** Ajoute (ou retire, avec `count` négatif) des exemplaires ; un ajout entre au carnet. */
export function addItem(state: GameState, id: ItemId, count = 1): GameState {
  const total = Math.min(MAX_ITEM, Math.max(0, (state.items[id] ?? 0) + count))
  const items = { ...state.items, [id]: total }
  if (!total) delete items[id]
  const seen = count > 0 && !state.seen.includes(id) ? [...state.seen, id] : state.seen
  return { ...state, items, seen }
}

/**
 * Fait porter un cosmétique possédé, à son emplacement ; `null` vide l'emplacement
 * donné. Celui qu'elle portait là retourne avec les autres.
 */
export function wear(state: GameState, creatureId: number, id: AccessoryId | null, slot?: Slot): GameState {
  const creature = state.creatures.find((c) => c.id === creatureId)
  const at = id ? ACCESSORIES[id].slot : slot
  if (!creature || !at) return state
  const before = creature.outfit[at]
  if ((before ?? null) === id || (id && !state.items[id])) return state
  let next = state
  if (id) next = addItem(next, id, -1)
  if (before) next = addItem(next, before)
  const outfit = { ...creature.outfit }
  if (id) outfit[at] = id
  else delete outfit[at]
  return { ...next, creatures: next.creatures.map((c) => (c.id === creatureId ? { ...c, outfit } : c)) }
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

/** Des cosmétiques rangés chacun à son emplacement ; les inconnus sont laissés. */
export function outfitOf(ids: unknown[]): Outfit {
  const outfit: Outfit = {}
  for (const id of ids) if (isAccessory(id)) outfit[ACCESSORIES[id].slot] = id
  return outfit
}
