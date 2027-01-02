import { describe, expect, it } from 'vitest'
import {
  abandoned,
  fly,
  flick,
  kick,
  playedOut,
  plays,
  pulls,
  throwHabit,
  TOY_SIZE,
  within,
  type Habit,
  type Toy,
  type ToyId,
} from '../src/core/toy'
import { TOY_FRESH_MS } from '../src/core/rules'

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

  it('[JEU-01] au doigt, de haut en bas la liste défile ; de côté, on tire l’objet', () => {
    expect(pulls(2, -10, 'touch')).toBe(false)
    expect(pulls(-3, 12, 'pen')).toBe(false)
    expect(pulls(-9, 4, 'touch')).toBe(true)
    expect(pulls(0, -10, 'mouse')).toBe(true)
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

  it('[JEU-02] toute créature éclose joue, un œuf non', () => {
    expect(plays('egg')).toBe(false)
    expect(plays('baby')).toBe(true)
  })

  it('[JEU-05] changer d’objet garde le plein ; le même rapporte de moins en moins', () => {
    let habit: Habit | null = null
    const throwIt = (item: ToyId, at: number) => {
      const next = throwHabit(habit, item, at)
      habit = next.habit
      return next.points
    }
    expect(['ball', 'shell', 'ball', 'acorn'].map((i) => throwIt(i as ToyId, 0))).toEqual([10, 10, 10, 10])
    expect([1, 2, 3, 4, 5].map(() => throwIt('acorn', 0))).toEqual([8, 6, 4, 2, 2])
    expect(throwIt('acorn', TOY_FRESH_MS)).toBe(10)
  })

  it('[JEU-03] rapporté après 6 touches ou 20 s ; seul, après 4 s', () => {
    expect([playedOut(5, 20_000), playedOut(6, 0), playedOut(0, 20_001)]).toEqual([false, true, true])
    expect([abandoned(0, 4000), abandoned(0, 4001)]).toEqual([false, true])
    // Une créature gardée sur un moniteur ne va pas le chercher ailleurs.
    expect(within({ left: 0, width: 800 }, 900)).toBe(false)
    expect(within(null, 900)).toBe(true)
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
