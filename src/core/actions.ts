/** Les gestes du joueur, sous une forme qu'un appareil peut transmettre au meneur. */
import {
  care,
  encounter,
  meet,
  playToy,
  rename,
  reveal,
  setFriend,
  setName,
  setShown,
  startGame,
  type Gift,
} from './game'
import { give, openGift, parseOffer, parseParcel, snack, type Offer, type Parcel } from './gifts'
import { fuse } from './fusion'
import { TOY_POINTS } from './rules'
import { isAccessory, isObject, isSlot, wear, type AccessoryId, type ObjectId, type Slot } from './items'
import { isPlace, leave, recall, seeFound, type Place } from './outings'
import { parseSave } from './save'
import type { Activity, GameState, Need, Shell } from './types'

/**
 * Ce que cette version sait garder et faire. Le serveur fait mener l'appareil le
 * plus à jour : un meneur en retard ignore les gestes récents et efface de la
 * partie ce qu'il ne connaît pas (cadeau qui revient, sortie aussitôt annulée).
 * À augmenter avec chaque nouveau geste ou champ de la partie.
 */
export const STATE_LEVEL = 14

export type Action =
  | { kind: 'care'; id: number; need: Need }
  | { kind: 'toy'; id: number; points: number }
  | { kind: 'starter'; shell?: Shell; name?: string }
  | { kind: 'shown'; id: number; shown: boolean }
  /** `accessory: null` vide l'emplacement `slot`. */
  | { kind: 'wear'; id: number; accessory: AccessoryId | null; slot?: Slot }
  | { kind: 'fuse'; item: ObjectId }
  | { kind: 'outing'; id: number; place: Place }
  | { kind: 'comeback'; id: number }
  | { kind: 'found'; at: number }
  | { kind: 'name'; name: string }
  | { kind: 'rename'; id: number; nickname: string }
  | { kind: 'friend'; code: string; friend: boolean }
  | { kind: 'meet'; code: string }
  | { kind: 'encounter'; code: string; gift: Gift }
  | { kind: 'give'; code: string; offer: Offer }
  | { kind: 'open'; parcel: Parcel }
  | { kind: 'snack'; id: number; treat: string }
  | { kind: 'hatched'; id: number }

export function applyAction(state: GameState, action: Action, today: string): GameState {
  switch (action.kind) {
    case 'care':
      return care(state, action.id, action.need, today)
    case 'toy':
      return playToy(state, action.id, action.points, today)
    case 'starter':
      return startGame(state, undefined, action)
    case 'shown':
      return setShown(state, action.id, action.shown)
    case 'wear':
      return wear(state, action.id, action.accessory, action.slot)
    case 'fuse':
      return fuse(state, action.item)
    case 'outing':
      return leave(state, action.id, action.place, Date.now())
    case 'comeback':
      return recall(state, action.id)
    case 'found':
      return seeFound(state, action.at)
    case 'name':
      return setName(state, action.name)
    case 'rename':
      return rename(state, action.id, action.nickname)
    case 'friend':
      return setFriend(state, action.code, action.friend)
    case 'meet':
      return meet(state, action.code, today)
    case 'encounter':
      return encounter(state, action.code, action.gift, today)
    case 'give':
      return give(state, action.offer)
    case 'open':
      return openGift(state, action.parcel)
    case 'snack':
      return snack(state, action.id, action.treat, today)
    case 'hatched':
      return reveal(state, action.id)
  }
}

/** Lit un geste reçu d'un autre appareil ; `null` s'il n'a pas la bonne forme. */
export function parseAction(raw: any): Action | null {
  const id = typeof raw?.id === 'number' ? raw.id : null
  switch (raw?.kind) {
    case 'care':
      return id !== null && (raw.need === 'hunger' || raw.need === 'play')
        ? { kind: 'care', id, need: raw.need }
        : null
    case 'toy':
      return id !== null && typeof raw.points === 'number' && raw.points > 0 && raw.points <= TOY_POINTS
        ? { kind: 'toy', id, points: raw.points }
        : null
    case 'starter':
      return {
        kind: 'starter',
        ...([1, 2, 3].includes(raw.shell) && { shell: raw.shell as Shell }),
        ...(typeof raw.name === 'string' && { name: raw.name }),
      }
    case 'shown':
      return id !== null && typeof raw.shown === 'boolean'
        ? { kind: 'shown', id, shown: raw.shown }
        : null
    case 'wear':
      if (id === null) return null
      if (isAccessory(raw.accessory)) return { kind: 'wear', id, accessory: raw.accessory }
      return raw.accessory === null && isSlot(raw.slot)
        ? { kind: 'wear', id, accessory: null, slot: raw.slot }
        : null
    case 'fuse':
      return isObject(raw.item) ? { kind: 'fuse', item: raw.item } : null
    case 'outing':
      return id !== null && isPlace(raw.place) ? { kind: 'outing', id, place: raw.place } : null
    case 'comeback':
      return id !== null ? { kind: 'comeback', id } : null
    case 'found':
      return typeof raw.at === 'number' ? { kind: 'found', at: raw.at } : null
    case 'name':
      return typeof raw.name === 'string' ? { kind: 'name', name: raw.name } : null
    case 'rename':
      return id !== null && typeof raw.nickname === 'string'
        ? { kind: 'rename', id, nickname: raw.nickname }
        : null
    case 'friend':
      return typeof raw.code === 'string' && typeof raw.friend === 'boolean'
        ? { kind: 'friend', code: raw.code, friend: raw.friend }
        : null
    case 'encounter':
      return typeof raw.code === 'string' && ['hello', 'treat', 'ball'].includes(raw.gift)
        ? { kind: 'encounter', code: raw.code, gift: raw.gift }
        : null
    case 'give': {
      const offer = parseOffer(raw.offer)
      return offer && typeof raw.code === 'string' ? { kind: 'give', code: raw.code, offer } : null
    }
    case 'open': {
      const parcel = parseParcel(raw.parcel)
      return parcel ? { kind: 'open', parcel } : null
    }
    case 'snack':
      return id !== null && typeof raw.treat === 'string' ? { kind: 'snack', id, treat: raw.treat } : null
    case 'hatched':
      return id !== null ? { kind: 'hatched', id } : null
    case 'meet':
      return typeof raw.code === 'string' ? { kind: 'meet', code: raw.code } : null
    default:
      return null
  }
}

export function parseActivity(raw: any): Activity | null {
  if (typeof raw?.idleSeconds !== 'number') return null
  if (!['code', 'game', 'creative', 'other'].includes(raw.category)) return null
  return { idleSeconds: raw.idleSeconds, category: raw.category, music: raw.music === true }
}

/** La partie échangée entre appareils ; les réglages restent sur chacun. */
export const packState = (state: GameState) => JSON.stringify({ state })
export function unpackState(data: string, today: string): GameState | null {
  const state = parseSave(data, today)?.state
  if (!state) return null
  // La lecture d'une sauvegarde réveille tout le monde ; en direct, on suit le meneur.
  const raw = JSON.parse(data).state
  return {
    ...state,
    away: raw.away === true,
    creatures: state.creatures.map((c, i) => ({
      ...c,
      celebrateSeconds: Number(raw.creatures?.[i]?.celebrateSeconds) || 0,
    })),
  }
}
