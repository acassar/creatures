import { t } from '../i18n'
import { stageFor } from './rules'
import { SPECIES } from './species'
import type { Creature } from './types'

/** Le nom affiché d'une créature ; un œuf ne révèle pas son espèce. */
export function title(c: Creature): string {
  if (c.nickname) return c.nickname
  return stageFor(c.xp) === 'egg' ? t('Un œuf mystérieux', 'A mysterious egg', 'Ein geheimnisvolles Ei') : SPECIES[c.species].name
}
