/** Les chances affichées par le guide, calculées depuis les règles du tirage. */
import { EGG_ODDS, RARITY_ODDS, UNIQUE_ODDS } from './rules'
import type { Variant } from './types'

const chance = (table: (typeof EGG_ODDS), v: Variant) => table.find(([r]) => r === v)![1] / 100

/** Chance d'une rareté, tous œufs confondus, en pourcentage. */
export const overall = (v: Variant) =>
  100 * EGG_ODDS.reduce((sum, [egg, p]) => sum + (p / 100) * chance(RARITY_ODDS[egg], v), 0)

/** Part des communes tant que la créature mystère n'est pas sortie. */
export const commonBeforeUnique = () => overall('common') - UNIQUE_ODDS

/** « Une chance sur… » d'obtenir à la fois cette rareté d'espèce et ces couleurs. */
export const oneIn = (species: Variant, color: Variant) =>
  Math.round(
    1 /
      EGG_ODDS.reduce(
        (sum, [egg, p]) =>
          sum + (p / 100) * chance(RARITY_ODDS[egg], species) * chance(RARITY_ODDS[egg], color),
        0,
      ),
  )
