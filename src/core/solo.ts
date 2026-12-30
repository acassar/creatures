/**
 * La partie sans PC : le téléphone ne détecte rien, et la page la fait vivre seule.
 */
import { requests, NEEDS } from './game'
import { REQUEST_BELOW, drainPerSecond, stageFor } from './rules'
import type { SyncStatus } from '../sync'
import type { Demand, GameState } from './types'

/**
 * La page du téléphone n'est pas regardée, ou un PC fait vivre la partie (ou on ne
 * le sait pas encore) : son dernier toucher ne compte pas. Sans PC, elle mène.
 */
export function phoneStandsBy(solo: boolean, hidden: boolean, status: SyncStatus): boolean {
  return !solo && (hidden || (status !== 'off' && status !== 'leader'))
}

/** Quand la première créature éclose réclamera, si personne ne revient. */
export function nextRequest(state: GameState, demand: Demand, now: number): GameState['nextRequest'] {
  const hatched = state.creatures.filter((x) => x.shown && stageFor(x.xp) !== 'egg')
  // Toutes en sortie : la demande attend le retour, les jauges baissant entre-temps.
  const c = hatched.find((x) => !x.outing) ?? hatched[0]
  if (!c || (!c.outing && requests(c).length)) return null
  const [first] = NEEDS.map((need) => ({
    id: c.id,
    need,
    at: Math.max(
      c.outing?.until ?? 0,
      now + Math.round((Math.max(0, c.gauges[need] - REQUEST_BELOW) / drainPerSecond(need, demand)) * 1000),
    ),
  })).sort((a, b) => a.at - b.at)
  return first ?? null
}
