import { stageFor } from './rules'
import { SPECIES } from './species'
import type { Creature } from './types'

/** Le nom affiché d'une créature ; un œuf ne révèle pas son espèce. */
export function title(c: Creature): string {
  if (c.nickname) return c.nickname
  return stageFor(c.xp) === 'egg' ? 'Un œuf mystérieux' : SPECIES[c.species].name
}
