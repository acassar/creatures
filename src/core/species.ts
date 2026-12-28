import type { Rarity, Species } from './types'

export const SPECIES: Record<Species, { name: string; rarity: Rarity }> = {
  elephant: { name: 'Éléphant', rarity: 'common' },
  cat: { name: 'Chat', rarity: 'common' },
  frog: { name: 'Grenouille', rarity: 'common' },
  duck: { name: 'Canard', rarity: 'common' },
  fox: { name: 'Renard', rarity: 'rare' },
  axolotl: { name: 'Axolotl', rarity: 'rare' },
  owl: { name: 'Hibou', rarity: 'rare' },
  redpanda: { name: 'Panda roux', rarity: 'epic' },
  octopus: { name: 'Pieuvre', rarity: 'epic' },
  dragon: { name: 'Dragon', rarity: 'legendary' },
}

export const ALL_SPECIES = Object.keys(SPECIES) as Species[]

/** Parmi elles se choisit le premier œuf. */
export const STARTERS = ALL_SPECIES.filter((s) => SPECIES[s].rarity === 'common')
