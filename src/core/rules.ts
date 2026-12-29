import { ALL_SPECIES, SPECIES, isUnique } from './species'
import type { Aptitude, Creature, Demand, Species, Stage, Variant } from './types'

export const XP_PER_ACTIVE_SECOND = 1 / 60
export const DAILY_ACTIVITY_XP = 240
export const CARE_BONUS_XP = 10
export const DAILY_CARE_BONUSES = 3
/** Une réussite : un commit ou une tâche qui aboutit. */
export const SUCCESS_XP = 15
export const SUCCESS_CODE_MINUTES = 15
export const DAILY_SUCCESSES = 5
/**
 * Sans PC, le téléphone fait grandir : une visite récompensée toutes les deux
 * heures, sous le même plafond quotidien que l'activité au PC.
 */
export const VISIT_XP = 60
export const VISIT_EVERY_MS = 2 * 60 * 60_000
/** La toute première visite arrive vite, pour voir l'œuf éclore. */
export const FIRST_VISIT_MS = 60_000
/** Rencontre avec les créatures d'un ami : une fois par jour et par ami. */
export const MEETING_XP = 20
export const DAILY_MEETINGS = 3
/** Manger la friandise d'un ami ; au-delà, elle nourrit seulement. */
export const TREAT_XP = 10
export const DAILY_TREATS = 3
export const MAX_NAME = 20
export const MAX_FRIENDS = 20
export const IDLE_AFTER_SECONDS = 300
export const REQUEST_BELOW = 30
export const CELEBRATE_SECONDS = 8

export const STAGES: Stage[] = ['egg', 'baby', 'child', 'teen', 'adult', 'senior']
export const STAGE_XP: Record<Stage, number> = {
  egg: 0,
  baby: 60,
  child: 1500,
  teen: 4000,
  adult: 9000,
  senior: 18000,
}

/** Un œuf environ toutes les deux semaines d'activité. */
export const EGG_EVERY_XP = 2400
export const MAX_CREATURES = 10
export const MAX_SHOWN = 3

/** Chances d'une rareté, en pourcentage : pour l'espèce comme pour la variante. */
export const RARITY_ODDS: [Variant, number][] = [
  ['common', 60],
  ['rare', 25],
  ['epic', 12],
  ['legendary', 3],
]

/**
 * Chances d'une espèce unique pas encore obtenue, en pourcentage. Elles sont prises
 * sur les communes.
 */
export const UNIQUE_ODDS = 3

/** Minutes à partir desquelles une aptitude se voit… */
export const APTITUDE_MINUTES = 300
/** … si elle pèse au moins cette part de toutes les aptitudes. */
export const APTITUDE_SHARE = 0.2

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
  return STAGES.findLast((s) => xp >= STAGE_XP[s]) ?? 'egg'
}

/** Nombre de paliers d'œufs franchis ; la tolérance évite d'en rater un par arrondi. */
export const eggTier = (playerXp: number) => Math.floor((playerXp + 1e-6) / EGG_EVERY_XP)
export const xpToNextEgg = (playerXp: number) =>
  Math.ceil((eggTier(playerXp) + 1) * EGG_EVERY_XP - playerXp - 1e-6)

/** `roll` est un nombre dans [0, 1[. */
export function drawRarity(roll: number): Variant {
  let left = roll * 100
  for (const [rarity, odds] of RARITY_ODDS) {
    if (left < odds) return rarity
    left -= odds
  }
  return 'common'
}

export const drawVariant: (roll: number) => Variant = drawRarity

/**
 * Tire la rareté puis une espèce de cette rareté ; les doublons sont possibles,
 * sauf pour les uniques : celles de `obtained` ne sortent plus.
 */
export function drawSpecies(
  rarityRoll: number,
  speciesRoll: number,
  obtained: Species[] = [],
): Species {
  const uniques = ALL_SPECIES.filter((s) => isUnique(s) && !obtained.includes(s))
  // La fin de la tranche commune (les premiers 60 %).
  const end = RARITY_ODDS[0]![1]
  const percent = rarityRoll * 100
  if (uniques.length && percent >= end - UNIQUE_ODDS && percent < end) {
    return uniques[Math.floor(speciesRoll * uniques.length)]!
  }
  const rarity = drawRarity(rarityRoll)
  const pool = ALL_SPECIES.filter((s) => SPECIES[s].rarity === rarity)
  return pool[Math.floor(speciesRoll * pool.length)]!
}

/** Aptitudes visibles sur une créature ; elles se mélangent. */
export function visibleAptitudes(c: Creature): Aptitude[] {
  const entries = Object.entries(c.aptitudes) as [Aptitude, number][]
  const total = entries.reduce((sum, [, m]) => sum + m, 0)
  return entries
    .filter(([, m]) => m >= APTITUDE_MINUTES && m >= total * APTITUDE_SHARE)
    .map(([a]) => a)
}
