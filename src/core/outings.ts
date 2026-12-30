/**
 * Les sorties : la créature part quelques heures et rapporte un souvenir ou un
 * accessoire. Tout se compte en temps réel, avec ou sans PC, page fermée comprise.
 */
import { t } from '../i18n'
import { addEgg, localDate, reward, update } from './game'
import { addItem, type AccessoryId, type ItemId, type SouvenirId } from './items'
import {
  CELEBRATE_SECONDS,
  OUTING_EGG_EVERY_MS,
  OUTING_EGG_ODDS,
  OUTING_XP,
  stageFor,
} from './rules'
import type { GameState } from './types'

export interface Destination {
  /** « au jardin », « en forêt »… */
  where: string
  name: string
  hours: number
  /** Chance de rapporter un accessoire plutôt qu'un souvenir. */
  odds: number
  souvenirs: SouvenirId[]
  accessories: AccessoryId[]
}

export const PLACES = {
  garden: {
    get name() {
      return t('Le jardin', 'The garden', 'Der Garten')
    },
    get where() {
      return t('au jardin', 'in the garden', 'im Garten')
    },
    hours: 1,
    odds: 0.15,
    souvenirs: ['clover', 'feather', 'marble'],
    accessories: ['bow', 'flower'],
  },
  forest: {
    get name() {
      return t('La forêt', 'The forest', 'Der Wald')
    },
    get where() {
      return t('en forêt', 'in the forest', 'im Wald')
    },
    hours: 3,
    odds: 0.35,
    souvenirs: ['acorn', 'mushroom', 'pinecone'],
    accessories: ['flower', 'scarf', 'cap'],
  },
  beach: {
    get name() {
      return t('La plage', 'The beach', 'Der Strand')
    },
    get where() {
      return t('à la plage', 'at the beach', 'am Strand')
    },
    hours: 6,
    odds: 0.6,
    souvenirs: ['shell', 'starfish', 'seaglass'],
    accessories: ['cap', 'glasses', 'crown'],
  },
} satisfies Record<string, Destination>

export type Place = keyof typeof PLACES

export interface Outing {
  place: Place
  /** Heure du retour, en millisecondes. */
  until: number
}

const HOUR_MS = 3_600_000

export const isPlace = (v: unknown): v is Place =>
  typeof v === 'string' && Object.hasOwn(PLACES, v)

export function parseOuting(raw: any): Outing | null {
  return isPlace(raw?.place) && Number.isFinite(raw.until)
    ? { place: raw.place, until: raw.until }
    : null
}

/** Celle qui est dehors : une seule à la fois pour toute la partie. */
export const outAlready = (state: GameState) => state.creatures.find((c) => c.outing)

/** Part en sortie ; un œuf ou une créature au repos reste là, comme si une autre est dehors. */
export function leave(state: GameState, id: number, place: Place, now: number): GameState {
  const c = state.creatures.find((x) => x.id === id)
  if (!c || !c.shown || outAlready(state) || stageFor(c.xp) === 'egg') return state
  const until = now + PLACES[place].hours * HOUR_MS
  return update(state, id, (x) => ({ ...x, outing: { place, until }, celebrateSeconds: 0 }))
}

/** Rappelée avant l'heure : elle rentre les mains vides. */
export function recall(state: GameState, id: number): GameState {
  return update(state, id, (c) => ({ ...c, outing: null }))
}

/** Ce qu'elle rapporte. Un accessoire déjà eu laisse la place à un souvenir. */
function find(state: GameState, place: Place, random: () => number): ItemId {
  const { odds, accessories, souvenirs } = PLACES[place]
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!
  const owned = (a: AccessoryId) =>
    !!state.items[a] || state.creatures.some((c) => c.wearing === a)
  const fresh = (accessories as AccessoryId[]).filter((a) => !owned(a))
  return fresh.length && random() < odds ? pick(fresh) : pick(souvenirs as SouvenirId[])
}

/** Un œuf trouvé en route : rare, un par semaine au plus, avec sa propre rareté. */
function findEgg(state: GameState, place: Place, now: number, random: () => number): GameState {
  if (now - state.outingEggAt < OUTING_EGG_EVERY_MS) return state
  if (random() >= OUTING_EGG_ODDS[place]) return state
  return { ...addEgg(state, random), outingEggAt: now }
}

/** À chaque battement : fait rentrer celles dont l'heure est passée. */
export function comeBack(
  state: GameState,
  now: number,
  random: () => number = Math.random,
): GameState {
  let next = state
  /** Celle qui a trouvé un œuf : c'est son retour qu'on annonce. */
  let lucky: GameState['found'] = null
  for (const c of state.creatures) {
    if (!c.outing || c.outing.until > now) continue
    const { place } = c.outing
    const item = find(next, place, random)
    next = addItem(next, item)
    next = update(next, c.id, (x) => ({ ...x, outing: null, celebrateSeconds: CELEBRATE_SECONDS }))
    next = { ...next, found: { id: c.id, item, at: now } }
    const before = next.outingEggAt
    next = findEgg(next, place, now, random)
    if (next.outingEggAt !== before) lucky = { id: c.id, item, at: now, egg: true }
    next = reward(next, 'outings', OUTING_XP[place], localDate(new Date(now)), random)
  }
  return lucky ? { ...next, found: lucky } : next
}
