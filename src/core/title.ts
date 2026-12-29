import { t } from '../i18n'
import { stageFor } from './rules'
import { SPECIES } from './species'
import type { Creature } from './types'

/** Le nom imposé à son espèce ; dans l'œuf, il la trahirait. */
export const fixedName = (c: Creature): string | undefined =>
  stageFor(c.xp) === 'egg' ? undefined : SPECIES[c.species].fixedName

/** Le nom qu'elle porte ; vide : celui de son espèce. */
export const givenName = (c: Creature): string => fixedName(c) ?? c.nickname

/** Le nom affiché d'une créature ; un œuf ne révèle pas son espèce. */
export function title(c: Creature): string {
  if (givenName(c)) return givenName(c)
  return stageFor(c.xp) === 'egg' ? t('Un œuf mystérieux', 'A mysterious egg', 'Ein geheimnisvolles Ei') : SPECIES[c.species].name
}
