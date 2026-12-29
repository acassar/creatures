/** L'humeur du moment change toutes les quelques minutes, selon ce qu'on fait. */
import type { Activity, Creature, Temper } from './types'

export const TEMPERS: Temper[] = [
  'curious',
  'playful',
  'cuddly',
  'dreamy',
  'focused',
  'excited',
  'dance',
  'tired',
  'grumpy',
]
/** Une humeur dure entre ces deux durées (secondes actives). */
export const TEMPER_MIN = 120
export const TEMPER_MAX = 300
/** Jauge sous laquelle elle peut devenir grognon, avant même de réclamer. */
export const GRUMPY_BELOW = 55

export interface Context {
  activity: Activity
  /** Heure locale, de 0 à 23. */
  hour?: number
  /** Grosse journée : le plafond d'XP d'activité est atteint. */
  longDay: boolean
}

/** Poids de chaque humeur ; `null` est la joie. */
function weights(c: Creature, { activity, hour, longDay }: Context): [Temper | null, number][] {
  const night = hour !== undefined && (hour >= 22 || hour < 6)
  const low = Math.min(c.gauges.hunger, c.gauges.play) < GRUMPY_BELOW
  const all: [Temper | null, number][] = [
    [null, 3],
    ['curious', 1],
    ['playful', 1],
    ['cuddly', 1],
    ['dreamy', activity.category === 'creative' ? 5 : 1],
    ['focused', activity.category === 'code' ? 5 : 0],
    ['excited', activity.category === 'game' ? 5 : 0],
    ['dance', activity.music ? 6 : 0],
    ['tired', (night ? 5 : 0) + (longDay ? 3 : 0)],
    ['grumpy', low ? 4 : 0],
  ]
  return all.filter(([, weight]) => weight > 0)
}

/** La musique, le code ou le jeu arrêtés, l'humeur qui allait avec s'arrête aussi. */
export function outdated(c: Creature, { music, category }: Activity): boolean {
  // Forcée par le mode triche, elle tient plus longtemps et reste.
  if (c.temperSeconds > TEMPER_MAX) return false
  if (c.temper === 'dance') return !music
  if (c.temper === 'focused') return category !== 'code'
  return c.temper === 'excited' && category !== 'game'
}

/** Tire la suivante, différente de la précédente. */
export function nextTemper(
  c: Creature,
  context: Context,
  random: () => number,
): Pick<Creature, 'temper' | 'temperSeconds'> {
  const pool = weights(c, context).filter(([temper]) => temper !== c.temper)
  let left = random() * pool.reduce((sum, [, w]) => sum + w, 0)
  const found = pool.find(([, w]) => (left -= w) < 0) ?? pool[0]!
  return { temper: found[0], temperSeconds: TEMPER_MIN + random() * (TEMPER_MAX - TEMPER_MIN) }
}
