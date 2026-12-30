import { describe, expect, it } from 'vitest'
import { cuesAt, DURATIONS, GAP, nextScene, SCENES, stageAt } from '../src/core/scenes'

describe('scènes à deux', () => {
  it('réunit les deux autour de la première, sans sortir de l’écran', () => {
    expect(stageAt(500, 900, 0, 1000)).toMatchObject({ left: 500, right: 500 + GAP })
    expect(stageAt(500, 100, 0, 1000)).toMatchObject({ left: 500 - GAP, right: 500 })
    expect(stageAt(990, 995, 0, 1000)).toMatchObject({ left: 1000 - GAP, right: 1000 })
    expect(stageAt(0, 0, 200, 1000)).toMatchObject({ left: 200 })
  })

  it('reste dans les limites à tout instant', () => {
    for (const anchor of [0, 400, 1000]) {
      const stage = stageAt(anchor, 500, 0, 1000)
      for (const kind of SCENES) {
        for (let t = 0; t < DURATIONS[kind]; t += 100) {
          for (const cue of cuesAt(kind, t, stage)) {
            expect(cue.x).toBeGreaterThanOrEqual(0)
            expect(cue.x).toBeLessThanOrEqual(1000)
          }
        }
      }
    }
  })

  it('à saute-mouton, chacune saute puis tout le monde reprend sa place', () => {
    const stage = stageAt(300, 600, 0, 1000)
    const [a1, b1] = cuesAt('saute', 1000, stage)
    expect([a1.leap, b1.leap]).toEqual([1, undefined])
    expect(a1.x).toBeGreaterThan(b1.x)
    const [a2] = cuesAt('saute', 3000, stage)
    expect(a2).toMatchObject({ x: stage.left, leap: 2 })
  })

  it('à la poursuite, partent de leur place et ne s’empilent pas', () => {
    for (const anchor of [0, 100, 300]) {
      const stage = stageAt(anchor, 900, 0, 400)
      expect(cuesAt('poursuite', 0, stage).map((c) => c.x)).toEqual([stage.left, stage.right])
      const [a, b] = cuesAt('poursuite', 2000, stage)
      expect(b.x - a.x).toBe(GAP)
    }
  })

  it('garde la place de sauter par-dessus', () => {
    const stage = stageAt(990, 995, 0, 1000, GAP)
    expect(cuesAt('saute', 1000, stage)[0].x).toBe(stage.right + GAP)
  })

  it('[SCN-01] commence par saluer, puis varie', () => {
    expect(nextScene(null, () => 0)).toBe('salut')
    for (const kind of SCENES) {
      for (const r of [0, 0.5, 0.999]) {
        const next = nextScene(kind, () => r)
        expect(next).not.toBe(kind)
        expect(next).not.toBe('salut')
      }
    }
  })
})
