import { describe, expect, it } from 'vitest'
import { FUSION_SHOW, HATCH_SHOW, TRICK_EVERY_MS, awaiting, eggKey, flairOf, sealed, showsOff } from '../src/core/flair'
import { STAGE_XP, stageFor } from '../src/core/rules'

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
    const egg = { id: 1, species: 'cat', variant: 'common', egg: 'common', shell: 0, xp: 0 } as const
    const born = { ...egg, id: 2, xp: STAGE_XP.baby }
    const hatched = { ...egg, xp: STAGE_XP.baby }
    expect(awaiting([], [egg, born])).toEqual([eggKey(egg)])
    expect(awaiting([eggKey(egg)], [hatched, born])).toEqual([eggKey(egg)])
    expect(awaiting([eggKey(egg), '9:cat:common:common:0'], [born])).toEqual([])
  })

  it('[RARE-05] ne rejoue rien quand une autre partie réutilise le même numéro', () => {
    const egg = { id: 1, species: 'cat', variant: 'common', egg: 'common', shell: 1 } as const
    const other = { ...egg, species: 'fox', shell: 0, xp: STAGE_XP.adult } as const
    expect(awaiting([eggKey(egg)], [other])).toEqual([])
  })

  it('[RARE-05] la montre encore en œuf tant que l’éclosion n’est pas vue', () => {
    const born = { id: 1, xp: STAGE_XP.adult }
    const other = { id: 2, xp: STAGE_XP.adult }
    const [held, free] = sealed([born, other], (c) => c.id === 1)
    expect(stageFor(held!.xp)).toBe('egg')
    expect(free).toBe(other)
    expect(born.xp).toBe(STAGE_XP.adult)
  })

  it('[RARE-06] réserve tours, traînée et gerbes aux raretés au-dessus de la commune', () => {
    const tiers = ['common', 'rare', 'epic', 'legendary', 'unique'] as const
    expect(tiers.map(showsOff)).toEqual([false, true, true, true, true])
    expect(TRICK_EVERY_MS).toEqual({ min: 15_000, max: 35_000 })
  })

  it('[MYS-06] met la créature mystère au-dessus de la légendaire, quelle que soit la couleur', () => {
    expect(flairOf('dog', 'common')).toBe('unique')
    expect(flairOf('dog', 'legendary')).toBe('unique')
    expect(total('unique')).toBeGreaterThan(total('legendary'))
  })

  it('[FUS-04] fait durer le tourbillon plus longtemps quand la trouvaille est rare', () => {
    expect([FUSION_SHOW.rare, FUSION_SHOW.epic, FUSION_SHOW.legendary]).toEqual([1500, 2000, 2800])
  })
})
