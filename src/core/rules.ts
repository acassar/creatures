import type { Demand, Stage, Variant } from './types'

export const XP_PER_ACTIVE_SECOND = 1 / 60
export const DAILY_ACTIVITY_XP = 240
export const CARE_BONUS_XP = 10
export const DAILY_CARE_BONUSES = 3
export const IDLE_AFTER_SECONDS = 300
export const REQUEST_BELOW = 30
export const CELEBRATE_SECONDS = 8

export const STAGE_XP: Record<Stage, number> = { egg: 0, baby: 60, child: 1500 }

/** Chances à l'éclosion, en pourcentage. */
export const VARIANT_ODDS: [Variant, number][] = [
  ['common', 60],
  ['rare', 25],
  ['epic', 12],
  ['legendary', 3],
]

/** Durées d'ignorance (secondes actives) à partir desquelles l'humeur change. */
export const BORED_AFTER = 15 * 60
export const SULK_AFTER = 30 * 60
export const ANGRY_AFTER = 60 * 60

/**
 * Minutes actives pour qu'une jauge pleine passe sous le seuil de demande.
 * En « normal », une journée de 8 h donne 480/360 + 480/288 = 3 demandes.
 */
const NORMAL_MINUTES = { hunger: 360, play: 288 }
const DEMAND_FACTOR: Record<Demand, number> = { calm: 3, normal: 1, demanding: 0.5 }

export function drainPerSecond(need: 'hunger' | 'play', demand: Demand): number {
  const seconds = NORMAL_MINUTES[need] * DEMAND_FACTOR[demand] * 60
  return (100 - REQUEST_BELOW) / seconds
}

export function stageFor(xp: number): Stage {
  if (xp >= STAGE_XP.child) return 'child'
  if (xp >= STAGE_XP.baby) return 'baby'
  return 'egg'
}

/** `roll` est un nombre dans [0, 1[. */
export function drawVariant(roll: number): Variant {
  let left = roll * 100
  for (const [variant, odds] of VARIANT_ODDS) {
    if (left < odds) return variant
    left -= odds
  }
  return 'common'
}
