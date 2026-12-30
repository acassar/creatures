/** La nuit, elles dorment et leurs jauges baissent moins vite ; un soin les réveille. */
import { NIGHT_DRAIN, NIGHT_FROM, NIGHT_TO, stageFor } from './rules'
import type { Creature } from './types'

/** À l'heure locale de l'appareil. */
export function isNight(ms: number): boolean {
  const hour = new Date(ms).getHours()
  return hour >= NIGHT_FROM || hour < NIGHT_TO
}

export const asleep = (c: Creature, now: number) =>
  stageFor(c.xp) !== 'egg' && !c.outing && isNight(now) && now >= c.awakeUntil

/** Le rythme de baisse à partir de `from`, et jusqu'à quand il tient. */
function phase(c: Creature, from: number): { rate: number; until: number } {
  const change = new Date(from)
  const hour = change.getHours()
  if (hour >= NIGHT_FROM) change.setDate(change.getDate() + 1)
  change.setHours(hour >= NIGHT_TO && hour < NIGHT_FROM ? NIGHT_FROM : NIGHT_TO, 0, 0, 0)
  const night = isNight(from)
  const awake = from < c.awakeUntil
  // Un changement d'heure ne doit pas faire du sur-place.
  const until = change.getTime() > from ? change.getTime() : from + 3_600_000
  return {
    rate: night && !awake ? NIGHT_DRAIN : 1,
    until: awake ? Math.min(until, c.awakeUntil) : until,
  }
}

/** Ce que la durée de `from` à `to` pèse sur les jauges, en millisecondes de jour. */
export function drainTime(c: Creature, from: number, to: number): number {
  let total = 0
  for (let at = from; at < to; ) {
    const { rate, until } = phase(c, at)
    total += (Math.min(to, until) - at) * rate
    at = until
  }
  return total
}

/** L'inverse : quand les jauges auront pris `amount` millisecondes de jour. */
export function wornAt(c: Creature, from: number, amount: number): number {
  let at = from
  for (let left = amount; ; ) {
    const { rate, until } = phase(c, at)
    const span = (until - at) * rate
    if (left <= span) return at + left / rate
    left -= span
    at = until
  }
}
