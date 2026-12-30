import { describe, expect, it } from 'vitest'
import { commonBeforeUnique, oneIn, overall } from '../src/core/guide'

describe('guide', () => {
  it('[GUIDE-01] [RARE-02] annonce les chances des règles', () => {
    expect(Math.round(overall('common'))).toBe(60)
    expect(Math.round(commonBeforeUnique())).toBe(60)
    expect(Math.round(overall('legendary'))).toBe(2)
    expect(oneIn('legendary', 'legendary')).toBe(948)
  })
})

it('[GUIDE-01] place les pourcentages sous leur part de la barre', () => {
  const source = Object.values(
    import.meta.glob<string>('../src/ui/Guide.vue', { query: '?raw', import: 'default', eager: true }),
  )[0]!
  expect(source).toContain('gridTemplateColumns: RARITY_ODDS[egg].map(([, q]) => `${q}fr`)')
})

it('[GUIDE-02] le guide ne montre que des silhouettes sans nom', () => {
  const source = Object.values(
    import.meta.glob<string>('../src/ui/Guide.vue', { query: '?raw', import: 'default', eager: true }),
  )[0]!
  expect(source).not.toMatch(/\.name\b|dragon/i)
  const portraits = [...source.matchAll(/<Portrait[^>]*>/g)].map((m) => m[0])
  // Seul l'œuf des raretés se montre tel quel.
  expect(portraits.filter((p) => !p.includes('guide-shadow'))).toEqual([
    expect.stringContaining('stage="egg"'),
  ])
})
