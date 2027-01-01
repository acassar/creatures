import { describe, expect, it } from 'vitest'
import { fly, flick, kick, TOY_SIZE, type Toy } from '../src/core/toy'

const run = (toy: Toy, seconds: number, width = 800, ceiling = 400) => {
  const path = [toy]
  for (let i = 0; i < seconds / 0.05; i++) path.push(fly(path[path.length - 1]!, 0.05, width, ceiling))
  return path
}

describe("l'objet lancé", () => {
  it("[JEU-01] l'élan vient de la fin du geste ; retenu, il tombe tout droit", () => {
    const samples = [
      { x: 100, y: 300, at: 1000 },
      { x: 150, y: 250, at: 1050 },
    ]
    expect(flick(samples, 1060)).toEqual({ vx: 1000, vy: 1000 })
    expect(flick(samples, 1500)).toEqual({ vx: 0, vy: 0 })
    expect(flick([], 0)).toEqual({ vx: 0, vy: 0 })
  })

  it('[JEU-01] il rebondit sans sortir de la fenêtre, puis se pose', () => {
    const path = run({ x: 400, h: 100, vx: 1800, vy: 1800 }, 8)
    for (const { x, h } of path) {
      expect(x).toBeGreaterThanOrEqual(TOY_SIZE / 2)
      expect(x).toBeLessThanOrEqual(800 - TOY_SIZE / 2)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThanOrEqual(400)
    }
    expect(path[path.length - 1]).toMatchObject({ h: 0, vx: 0, vy: 0 })
  })

  it("[JEU-02] poussé, il s'éloigne de la créature, ou revient du bord", () => {
    const toy = { x: 400, h: 0, vx: 0, vy: 0 }
    expect(kick(toy, 370, 800, () => 0.5).vx).toBeGreaterThan(0)
    expect(kick(toy, 430, 800, () => 0.5).vx).toBeLessThan(0)
    expect(kick({ ...toy, x: 40 }, 70, 800, () => 0.5).vx).toBeGreaterThan(0)
    expect(kick({ ...toy, x: 760 }, 730, 800, () => 0.5).vx).toBeLessThan(0)
    expect(kick(toy, 370, 800, () => 0.5).vy).toBeGreaterThan(0)
  })
})
