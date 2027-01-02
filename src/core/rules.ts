import { ALL_SPECIES, SPECIES, isUnique } from './species'
import type { Aptitude, Creature, Demand, Species, Stage, Variant } from './types'

/**
 * L'XP est la même sur PC et sur téléphone, comptée une fois pour la partie : une
 * part arrive toute seule, application fermée comprise, le reste se gagne.
 */
export const AUTO_XP_PER_DAY = 100
/** Ce qu'on peut gagner en plus par jour, source par source. */
export const DAILY_CAPS = { care: 60, outings: 40, friends: 40 }
export const DAILY_BONUS_XP = DAILY_CAPS.care + DAILY_CAPS.outings + DAILY_CAPS.friends
export type XpSource = keyof typeof DAILY_CAPS
/** Nourrir ou jouer : une XP pour tant de points de jauge remplis, sans seuil. */
export const CARE_POINTS_PER_XP = 3
/** Amusement rendu par un lancer à chaque créature qui touche l'objet. */
export const TOY_POINTS = 10
/** Relancer le même objet rapporte d'autant moins à chaque fois… */
export const TOY_POINTS_STEP = 2
/** …sans descendre sous ce minimum. */
export const TOY_POINTS_MIN = 2
/** Un objet laissé tranquille aussi longtemps redevient neuf. */
export const TOY_FRESH_MS = 30 * 60_000
/** Au retour d'une sortie, selon sa longueur. */
export const OUTING_XP = { garden: 10, forest: 20, beach: 30 }
/** Chance qu'une sortie rapporte aussi un œuf, en plus de ceux de l'XP. */
export const OUTING_EGG_ODDS = { garden: 0.005, forest: 0.015, beach: 0.03 }
/** Un œuf de sortie au plus sur cette durée. */
export const OUTING_EGG_EVERY_MS = 7 * 24 * 3_600_000
/** Rencontre avec les créatures d'un ami : une fois par jour et par ami. */
export const MEETING_XP = 20
export const DAILY_MEETINGS = 3
/** Manger la friandise d'un ami ; le plafond des amis atteint, elle nourrit seulement. */
export const TREAT_XP = 10
/** Un œuf éclot tout seul ; le tout premier sans attendre. */
export const HATCH_MS = 60 * 60_000
export const FIRST_HATCH_MS = 60_000
/** Secondes d'activité au PC à partir desquelles la journée a été longue. */
export const LONG_DAY_SECONDS = 4 * 3600
export const MAX_NAME = 20
/** Une lettre à un ami : sa longueur, et combien la boîte en garde. */
export const LETTER_MAX = 200
export const MAX_LETTERS = 20
/** Notifications d'un sujet par jour, au plus. */
export const ALERT_MAX = 20
export const MAX_FRIENDS = 20
export const IDLE_AFTER_SECONDS = 300
export const REQUEST_BELOW = 30
/** La nuit, à l'heure du joueur, elles dorment et les jauges baissent moins vite. */
export const NIGHT_FROM = 22
export const NIGHT_TO = 8
export const NIGHT_DRAIN = 0.5
/** Réveillée par un soin, elle se rendort au bout de ce temps. */
export const AWAKE_SECONDS = 300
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

/** Un œuf tous les 5 jours en gagnant tout, tous les 12 sans rien faire. */
export const EGG_EVERY_XP = 1200
export const MAX_SHOWN = 3

type Odds = [Variant, number][]
const odds = (common: number, rare: number, epic: number, legendary: number): Odds => [
  ['common', common],
  ['rare', rare],
  ['epic', epic],
  ['legendary', legendary],
]
/** Chances de la rareté d'un œuf, en pourcentage. */
export const EGG_ODDS = odds(65, 24, 9, 2)
/** Selon la rareté de l'œuf : chances pour l'espèce comme pour la variante de couleurs. */
export const RARITY_ODDS: Record<Variant, Odds> = {
  common: odds(70, 22, 7, 1),
  rare: odds(50, 35, 12, 3),
  epic: odds(30, 40, 24, 6),
  legendary: odds(10, 35, 40, 15),
}

/**
 * Chances d'une espèce unique pas encore obtenue, en pourcentage. Elles sont prises
 * sur les communes.
 */
export const UNIQUE_ODDS = 0.5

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
 * En « normal », avec la nuit à moitié et sans répondre avant le matin : environ
 * 6 demandes par jour.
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
export function drawRarity(roll: number, table: Odds = EGG_ODDS): Variant {
  let left = roll * 100
  for (const [rarity, chance] of table) {
    if (left < chance) return rarity
    left -= chance
  }
  return 'common'
}

export const drawVariant = (roll: number, egg: Variant = 'common'): Variant =>
  drawRarity(roll, RARITY_ODDS[egg])

/**
 * Tire la rareté selon l'œuf, puis une espèce de cette rareté ; les doublons sont
 * possibles, sauf pour les uniques : celles de `obtained` ne sortent plus.
 */
export function drawSpecies(
  rarityRoll: number,
  speciesRoll: number,
  obtained: Species[] = [],
  egg: Variant = 'common',
): Species {
  const uniques = ALL_SPECIES.filter((s) => isUnique(s) && !obtained.includes(s))
  // La fin de la tranche commune.
  const end = RARITY_ODDS[egg][0]![1]
  const percent = rarityRoll * 100
  if (uniques.length && percent >= end - UNIQUE_ODDS && percent < end) {
    return uniques[Math.floor(speciesRoll * uniques.length)]!
  }
  const rarity = drawRarity(rarityRoll, RARITY_ODDS[egg])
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

/** Fusion : trois objets identiques en donnent un. */
export const FUSION_COUNT = 3
/** Part des fusions qui donnent un cosmétique plutôt qu'un objet. */
export const FUSION_COSMETIC_ODDS = 0.6
/** Chance qu'une fusion d'objets rares rende le cosmétique d'un trio débloqué. */
export const TRIO_FUSION_ODDS = 0.05
/** Chance que le souvenir rapporté soit le rare du lieu ; les deux communs se partagent le reste. */
export const RARE_SOUVENIR_ODDS = 0.1
/** Rareté obtenue, en % : selon le lieu d'un souvenir commun, sinon selon la rareté fusionnée. */
export const FUSION_ODDS: Record<'garden' | 'forest' | 'beach' | 'rare' | 'epic', Odds> = {
  garden: [['rare', 90], ['epic', 9], ['legendary', 1]],
  forest: [['rare', 85], ['epic', 13], ['legendary', 2]],
  beach: [['rare', 78], ['epic', 18], ['legendary', 4]],
  rare: [['epic', 85], ['legendary', 15]],
  epic: [['epic', 65], ['legendary', 35]],
}
