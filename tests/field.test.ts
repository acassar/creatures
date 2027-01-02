import { describe, expect, it } from 'vitest'
import { FLAT, fieldOf, flies, layerAt, scaleAt } from '../src/core/field'
import { behind, TAP_AGAIN_MS, type Pile } from '../src/core/tap'
import { ALL_SPECIES } from '../src/core/species'

describe('le pré du téléphone', () => {
  it('[TEL-04] monte vers le milieu de l’écran, plus petit au fond', () => {
    const field = fieldOf(412, 860)
    expect(field.meadow).toBeGreaterThan(860 * 0.35)
    expect(field.meadow).toBeLessThan(860 * 0.55)
    expect(scaleAt(0, field)).toBe(1)
    expect(scaleAt(field.meadow, field)).toBeCloseTo(0.66)
    expect(layerAt(0, field)).toBeGreaterThan(layerAt(field.meadow, field))
    expect(scaleAt(300, FLAT)).toBe(1)
  })

  it('[TEL-05] le hibou et le dragon volent, au-dessus du pré, sans sortir de l’écran', () => {
    expect(ALL_SPECIES.filter(flies)).toEqual(['owl', 'dragon'])
    for (const [w, h] of [[412, 860], [360, 640], [430, 930]] as const) {
      const { meadow, sky } = fieldOf(w, h)
      expect(sky!.min).toBeGreaterThan(meadow)
      expect(h * 0.08 + sky!.max + 144).toBeLessThan(h)
    }
    // Écran couché, trop bas : elles restent au pré.
    expect(fieldOf(860, 412).sky).toBeNull()
  })
})

describe('toucher plusieurs fois', () => {
  const pile: Pile = { keys: ['a', 'b', 'c'], index: 0, x: 100, y: 100, at: 0 }

  it('[AFF-08] passe à ce qui est derrière, puis reboucle', () => {
    const second = behind(pile, 105, 98, 400)!
    expect(second.index).toBe(1)
    const third = behind(second, 100, 100, 900)!
    expect(third.index).toBe(2)
    expect(behind(third, 100, 100, 1500)!.index).toBe(0)
  })

  it('[AFF-08] reste un toucher ordinaire ailleurs, plus tard, ou sans rien derrière', () => {
    expect(behind(pile, 200, 100, 100)).toBeNull()
    expect(behind(pile, 100, 100, TAP_AGAIN_MS + 1)).toBeNull()
    expect(behind({ ...pile, keys: ['a'] }, 100, 100, 100)).toBeNull()
    expect(behind(null, 100, 100, 100)).toBeNull()
  })
})
