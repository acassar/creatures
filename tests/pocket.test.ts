import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { newCreature, newGame, setPocket, setShown, walk } from '../src/core/game'
import { DAILY_STEP_XP } from '../src/core/rules'
import { parseSave } from '../src/core/save'

const day = '2026-12-28'
const start = () => ({
  ...newGame(day),
  creatures: [1, 2].map((id) => ({ ...newCreature(id, 'cat', () => 0), xp: 100 })),
})
const pockets = (s: ReturnType<typeof start>) => s.creatures.map((c) => c.pocket)

describe('créature de poche', () => {
  it("n'en emporte qu'une, affichée", () => {
    const first = setPocket(start(), 1, true, 5)
    expect(pockets(first)).toEqual([true, false])
    expect(first.pocketSince).toBe(5)
    expect(pockets(setPocket(first, 2, true))).toEqual([false, true])
    expect(pockets(setPocket(setShown(start(), 2, false), 2, true))).toEqual([false, false])
    expect(pockets(setShown(first, 1, false))).toEqual([false, false])
  })
  it("gagne de l'XP en marchant, jusqu'au plafond du jour", () => {
    const out = setPocket(start(), 1, true)
    expect(walk(out, 500, day).creatures.map((c) => c.xp)).toEqual([110, 100])
    const far = walk(walk(out, 100_000, day), 500, day)
    expect(far.creatures[0]!.xp).toBe(100 + DAILY_STEP_XP)
    expect(far.playerXp).toBe(DAILY_STEP_XP)
    expect(walk(far, 500, '2026-12-29').creatures[0]!.xp).toBe(110 + DAILY_STEP_XP)
  })
  it('ignore les pas quand aucune ne sort', () => {
    const home = start()
    expect(walk(home, 500, day)).toBe(home)
  })
  it('se transmet et se relit', () => {
    const action = parseAction({ kind: 'pocket', id: 2, pocket: true })!
    const out = applyAction(start(), action, day)
    expect(pockets(parseSave(JSON.stringify({ state: out }), day)!.state)).toEqual([false, true])
    expect(parseAction({ kind: 'steps', steps: -3 })).toBeNull()
  })
})
