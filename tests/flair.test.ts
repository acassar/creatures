import { describe, expect, it } from 'vitest'
import { HATCH_SHOW, awaiting, flairOf } from '../src/core/flair'
import { STAGE_XP } from '../src/core/rules'

const total = (tier: keyof typeof HATCH_SHOW) => HATCH_SHOW[tier].shake + HATCH_SHOW[tier].burst

describe('animations de rareté', () => {
  it('[RARE-05] prend la plus haute rareté de l’espèce et de la couleur', () => {
    expect(flairOf('cat', 'common')).toBe('common')
    expect(flairOf('cat', 'legendary')).toBe('legendary')
    expect(flairOf('dragon', 'common')).toBe('legendary')
    expect(flairOf('fox', 'epic')).toBe('epic')
  })

  it('[RARE-05] dure plus longtemps d’un cran à l’autre, aux durées annoncées', () => {
    const tiers = ['common', 'rare', 'epic', 'legendary', 'unique'] as const
    expect(tiers.map(total)).toEqual([2800, 4000, 5600, 7400, 11500])
  })

  it('[RARE-05] attend de montrer tout œuf vu en coquille, même éclos depuis', () => {
    const egg = { id: 1, xp: 0 }
    const born = { id: 2, xp: STAGE_XP.baby }
    expect(awaiting([], [egg, born])).toEqual([1])
    expect(awaiting([1], [{ ...egg, xp: STAGE_XP.baby }, born])).toEqual([1])
    expect(awaiting([1, 9], [born])).toEqual([])
  })

  it('[MYS-06] met la créature mystère au-dessus de la légendaire, quelle que soit la couleur', () => {
    expect(flairOf('dog', 'common')).toBe('unique')
    expect(flairOf('dog', 'legendary')).toBe('unique')
    expect(total('unique')).toBeGreaterThan(total('legendary'))
  })
})
