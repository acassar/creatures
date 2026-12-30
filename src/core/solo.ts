/**
 * La partie sans PC : le téléphone ne détecte rien, c'est le temps réel et les
 * visites qui font vivre les créatures.
 */
import { dayFor, earnEggs, requests, NEEDS } from './game'
import {
  DAILY_ACTIVITY_XP,
  FIRST_VISIT_MS,
  REQUEST_BELOW,
  SULK_AFTER,
  VISIT_EVERY_MS,
  VISIT_XP,
  drainPerSecond,
  stageFor,
} from './rules'
import type { SyncStatus } from '../sync'
import type { Demand, GameState } from './types'

/** En deçà, la page était encore là : le battement du jeu a fait le travail. */
const AWAY_MS = 60_000
/** Au-delà, une demande restée sans réponse la fait bouder. */
const MISSED_MS = 24 * 60 * 60_000

/**
 * La page du téléphone n'est pas regardée, ou un PC fait vivre la partie (ou on ne
 * le sait pas encore) : son dernier toucher ne compte pas. Sans PC, elle mène.
 */
export function phoneStandsBy(solo: boolean, hidden: boolean, status: SyncStatus): boolean {
  return !solo && (hidden || (status !== 'off' && status !== 'leader'))
}

/**
 * À appeler à chaque battement où le joueur est là. Page fermée, les jauges ont
 * baissé ; une visite toutes les deux heures rapporte de l'XP. Elle ne part jamais.
 */
export function live(
  state: GameState,
  now: number,
  today: string,
  demand: Demand,
  random?: () => number,
): GameState {
  if (!state.creatures.length) return state
  const gap = state.seenAt ? now - state.seenAt : 0
  let next: GameState = { ...state, seenAt: now }
  if (gap > AWAY_MS) {
    next.creatures = next.creatures.map((c) => {
      if (!c.shown || stageFor(c.xp) === 'egg') return c
      // En sortie, seul le temps écoulé depuis son retour compte.
      const home = c.outing ? Math.max(0, Math.min(gap, now - c.outing.until)) : gap
      if (!home) return c
      const gauges = { ...c.gauges }
      for (const need of NEEDS) {
        const lost = (Math.min(home, MISSED_MS) / 1000) * drainPerSecond(need, demand)
        gauges[need] = Math.max(0, gauges[need] - lost)
      }
      const after = { ...c, gauges }
      if (home >= MISSED_MS && requests(after).length) {
        after.ignoredSeconds = Math.max(after.ignoredSeconds, SULK_AFTER)
      }
      return after
    })
  }
  if (!next.visitAt) next.visitAt = now - VISIT_EVERY_MS + FIRST_VISIT_MS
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
