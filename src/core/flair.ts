/** Les animations propres à une rareté : rien n'en est enregistré dans la partie. */
import { STAGE_XP } from './rules'
import { SPECIES, colorOf } from './species'
import type { Rarity, Species, Variant } from './types'

const ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'unique']

/** La rareté qui se voit : la plus haute de l'espèce et de la couleur. */
export function flairOf(species: Species, variant: Variant): Rarity {
  const kind = SPECIES[species].rarity
  const color = colorOf(species, variant)
  return ORDER.indexOf(kind) >= ORDER.indexOf(color) ? kind : color
}

/** Durées d'une éclosion, en millisecondes : l'œuf tremble, puis éclate. */
export const HATCH_SHOW: Record<Rarity, { shake: number; burst: number }> = {
  common: { shake: 1200, burst: 1600 },
  rare: { shake: 1800, burst: 2200 },
  epic: { shake: 2600, burst: 3000 },
  legendary: { shake: 3400, burst: 4000 },
  unique: { shake: 5000, burst: 6500 },
}

/** Durée d'un tour que fait de lui-même un compagnon peu commun, et son attente. */
export const TRICK_MS = 1600
export const TRICK_EVERY_MS = { min: 15_000, max: 35_000 }

/**
 * Les œufs dont cet appareil n'a pas encore montré l'éclosion : ceux qu'il a vus
 * en coquille, tant qu'ils existent. Une créature déjà éclose n'y entre jamais.
 */
export function awaiting(seen: number[], creatures: { id: number; xp: number }[]): number[] {
  return creatures.filter((c) => c.xp < STAGE_XP.baby || seen.includes(c.id)).map((c) => c.id)
}
