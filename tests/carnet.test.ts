import { describe, expect, it } from 'vitest'
import { carnet } from '../src/core/carnet'
import { newCreature } from '../src/core/game'
import { STAGE_XP } from '../src/core/rules'
import { ALL_SPECIES } from '../src/core/species'

const creature = (id: number, xp: number) => ({ ...newCreature(id, 'fox', () => 0), xp })

describe('carnet', () => {
  it('[AFF-04] est vide sans créature', () => {
    const pages = carnet([])
    expect(pages.map((p) => p.species)).toEqual(ALL_SPECIES)
    expect(pages.some((p) => p.found)).toBe(false)
  })

  it('[AFF-04] [OEUF-07] ne révèle pas un œuf', () => {
    expect(carnet([creature(1, 0)]).some((p) => p.found)).toBe(false)
  })

  it("[AFF-04] garde l'âge le plus avancé de chaque variante", () => {
    const rare = { ...creature(3, STAGE_XP.baby), variant: 'rare' as const }
    const pages = carnet([creature(1, STAGE_XP.adult), creature(2, STAGE_XP.child), rare])
    const fox = pages.find((p) => p.species === 'fox')!
    expect(fox.variants.map((v) => v.stage)).toEqual(['adult', 'baby', null, null])
    expect(pages.filter((p) => p.found)).toHaveLength(1)
  })
})

it('[AFF-06] annonce une créature à venir, sans nom ni image', () => {
  const source = Object.values(
    import.meta.glob<string>('../src/ui/Carnet.vue', { query: '?raw', import: 'default', eager: true }),
  )[0]!
  const soon = source.split('<li class="carnet-soon">')[1]!.split('</li>')[0]!
  expect(soon).toContain("t('Bientôt', 'Soon', 'Bald')")
  expect(soon).not.toContain('Portrait')
})
