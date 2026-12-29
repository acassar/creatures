import { describe, expect, it } from 'vitest'
import { newCreature, newGame, requests, startGame } from '../src/core/game'
import { DAILY_ACTIVITY_XP, FIRST_VISIT_MS, STAGE_XP, VISIT_EVERY_MS, VISIT_XP, stageFor } from '../src/core/rules'
import { parseSave } from '../src/core/save'
import { live, nextRequest } from '../src/core/solo'

const day = '2026-12-29'
const T = 1_000_000_000
const HOUR = 3_600_000
const hatched = () => ({
  ...newGame(day),
  creatures: [{ ...newCreature(1, 'cat', () => 0), xp: STAGE_XP.baby }],
  seenAt: T,
  visitAt: T,
})

describe('sans PC', () => {
  it('le premier œuf éclot après une minute', () => {
    const start = live(startGame(newGame(day), () => 0), T, day, 'normal')
    expect(stageFor(start.creatures[0]!.xp)).toBe('egg')
    const after = live(start, T + FIRST_VISIT_MS, day, 'normal')
    expect(stageFor(after.creatures[0]!.xp)).toBe('baby')
  })
  it("récompense une visite toutes les deux heures, jusqu'au plafond du jour", () => {
    let state = hatched()
    expect(live(state, T + HOUR, day, 'normal').creatures[0]!.xp).toBe(STAGE_XP.baby)
    for (let i = 1; i <= 6; i++) state = live(state, T + i * VISIT_EVERY_MS, day, 'normal')
    expect(state.creatures[0]!.xp).toBe(STAGE_XP.baby + DAILY_ACTIVITY_XP)
    expect(state.playerXp).toBe(DAILY_ACTIVITY_XP)
    expect(VISIT_XP * 4).toBe(DAILY_ACTIVITY_XP)
  })
  it('elle a faim au retour, et boude après un jour', () => {
    const later = live(hatched(), T + 7 * HOUR, day, 'normal')
    expect(requests(later.creatures[0]!)).toEqual(['hunger', 'play'])
    expect(later.creatures[0]!.ignoredSeconds).toBe(0)
    const long = live(hatched(), T + 48 * HOUR, day, 'normal')
    expect(long.creatures[0]!.ignoredSeconds).toBeGreaterThan(0)
  })
  it('annonce la prochaine demande, relue avec la sauvegarde', () => {
    const next = nextRequest(hatched(), 'normal', T)!
    expect(next).toMatchObject({ id: 1, need: 'play' })
    expect(next.at - T).toBeCloseTo(288 * 60_000, -2)
    const save = JSON.stringify({ state: { ...hatched(), nextRequest: next, computer: true } })
    expect(parseSave(save, day)!.state).toMatchObject({ nextRequest: next, computer: true, seenAt: T })
  })
})
