/**
 * La partie sans PC : le téléphone ne détecte rien, ce sont les visites qui font
 * grandir les créatures.
 */
import { dayFor, earnEggs, requests, NEEDS } from './game'
import {
  DAILY_ACTIVITY_XP,
  FIRST_VISIT_MS,
  REQUEST_BELOW,
  VISIT_EVERY_MS,
  VISIT_XP,
  drainPerSecond,
  stageFor,
} from './rules'
import type { SyncStatus } from '../sync'
import type { Demand, GameState } from './types'

/**
 * La page du téléphone n'est pas regardée, ou un PC fait vivre la partie (ou on ne
 * le sait pas encore) : son dernier toucher ne compte pas. Sans PC, elle mène.
 */
export function phoneStandsBy(solo: boolean, hidden: boolean, status: SyncStatus): boolean {
  return !solo && (hidden || (status !== 'off' && status !== 'leader'))
}

/**
 * À appeler à chaque battement où le joueur est là. Une visite toutes les deux
 * heures rapporte de l'XP.
 */
export function live(
  state: GameState,
  now: number,
  today: string,
  random?: () => number,
): GameState {
  if (!state.creatures.length) return state
  let next = state.visitAt
    ? state
    : { ...state, visitAt: now - VISIT_EVERY_MS + FIRST_VISIT_MS }
  if (now - next.visitAt < VISIT_EVERY_MS) return next

  const day = dayFor(next, today)
  const gained = Math.max(0, Math.min(VISIT_XP, DAILY_ACTIVITY_XP - day.activityXp))
  // Plafond atteint : la visite reste due, elle comptera demain.
  if (!gained) return next
  day.activityXp += gained
  next = {
    ...next,
    day,
    visitAt: now,
    creatures: next.creatures.map((c) => (c.shown ? { ...c, xp: c.xp + gained } : c)),
  }
  return earnEggs(next, gained, random)
}

/** Quand la première créature éclose réclamera, si personne ne revient. */
export function nextRequest(state: GameState, demand: Demand, now: number): GameState['nextRequest'] {
  const hatched = state.creatures.filter((x) => x.shown && stageFor(x.xp) !== 'egg')
  // Toutes en sortie : la demande se compte à partir du retour.
  const c = hatched.find((x) => !x.outing) ?? hatched[0]
  if (!c || requests(c).length) return null
  const [first] = NEEDS.map((need) => ({
    id: c.id,
    need,
    at: Math.max(now, c.outing?.until ?? 0) + Math.round(((c.gauges[need] - REQUEST_BELOW) / drainPerSecond(need, demand)) * 1000),
  })).sort((a, b) => a.at - b.at)
  return first ?? null
}
