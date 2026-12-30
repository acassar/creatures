/** Le carnet de collection : ce que la partie a déjà vu éclore. */
import { STAGE_XP, stageFor } from './rules'
import { ALL_SPECIES, SPECIES, isUnique } from './species'
import type { Creature, Rarity, Species, Stage, Variant } from './types'

export const ALL_VARIANTS: Variant[] = ['common', 'rare', 'epic', 'legendary']

export interface Page {
  species: Species
  rarity: Rarity
  /** Par couleur, l'âge le plus avancé obtenu ; `null` : jamais obtenue. */
  variants: { variant: Variant; stage: Stage | null }[]
  found: boolean
}

/**
 * Tiré des créatures elles-mêmes : elles ne partent jamais, rien de plus à
 * enregistrer. Un œuf ne compte pas, il reste une surprise.
 */
export function carnet(creatures: Creature[]): Page[] {
  return ALL_SPECIES.map((species) => {
    // Une espèce unique n'a qu'une case.
    const colors: Variant[] = isUnique(species) ? ['common'] : ALL_VARIANTS
    const variants = colors.map((variant) => {
      const xp = Math.max(
        -1,
        ...creatures
          .filter((c) => c.species === species && c.variant === variant && c.xp >= STAGE_XP.baby)
          .map((c) => c.xp),
      )
      return { variant, stage: xp < 0 ? null : stageFor(xp) }
    })
    return {
      species,
      rarity: SPECIES[species].rarity,
      variants,
      found: variants.some((v) => v.stage),
    }
  })
}
