/**
 * La partie sans PC : le téléphone ne détecte rien, et la page la fait vivre seule.
 */
import { requests, NEEDS } from './game'
import { wornAt } from './sleep'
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
  // Toutes comptent : celle en sortie aussi a ses jauges qui baissent, et réclame au
  // plus tôt à son retour. Celle qui réclame déjà à la maison n'a rien à annoncer.
  const [first] = state.creatures
    .filter((c) => c.shown && stageFor(c.xp) !== 'egg' && (c.outing || !requests(c).length))
    .flatMap((c) =>
      NEEDS.map((need) => ({
        id: c.id,
        need,
        at: Math.max(
          c.outing?.until ?? 0,
          Math.round(
            wornAt(c, now, (Math.max(0, c.gauges[need] - REQUEST_BELOW) / drainPerSecond(need, demand)) * 1000),
          ),
        ),
      })),
    )
    .sort((a, b) => a.at - b.at)
  return first ?? null
}
