import { describe, expect, it } from 'vitest'
import { drain, newCreature, newGame, requests, startGame } from '../src/core/game'
import { DAILY_ACTIVITY_XP, FIRST_VISIT_MS, STAGE_XP, VISIT_EVERY_MS, VISIT_XP, stageFor } from '../src/core/rules'
import { parseSave } from '../src/core/save'
import { live, nextRequest, phoneStandsBy } from '../src/core/solo'

const day = '2026-12-29'
const T = 1_000_000_000
const HOUR = 3_600_000
const hatched = () => ({
  ...newGame(day),
  creatures: [{ ...newCreature(1, 'cat', () => 0), xp: STAGE_XP.baby }],
  drainedAt: T,
  visitAt: T,
})

describe('sans PC', () => {
  it('le premier œuf éclot après une minute', () => {
    const start = live(startGame(newGame(day), () => 0), T, day)
    expect(stageFor(start.creatures[0]!.xp)).toBe('egg')
    const after = live(start, T + FIRST_VISIT_MS, day)
    expect(stageFor(after.creatures[0]!.xp)).toBe('baby')
  })
  it("récompense une visite toutes les deux heures, jusqu'au plafond du jour", () => {
    let state = hatched()
    expect(live(state, T + HOUR, day).creatures[0]!.xp).toBe(STAGE_XP.baby)
    for (let i = 1; i <= 6; i++) state = live(state, T + i * VISIT_EVERY_MS, day)
    expect(state.creatures[0]!.xp).toBe(STAGE_XP.baby + DAILY_ACTIVITY_XP)
    expect(state.playerXp).toBe(DAILY_ACTIVITY_XP)
    expect(VISIT_XP * 4).toBe(DAILY_ACTIVITY_XP)
  })
  it('elle a faim au retour, et boude après un jour', () => {
    const later = drain(hatched(), T + 7 * HOUR, 'normal')
    expect(requests(later.creatures[0]!)).toEqual(['hunger', 'play'])
    expect(later.creatures[0]!.ignoredSeconds).toBe(0)
    const long = drain(hatched(), T + 48 * HOUR, 'normal')
    expect(long.creatures[0]!.ignoredSeconds).toBeGreaterThan(0)
  })
  it('les jauges descendent sans limite, avec ou sans PC', () => {
    for (const computer of [false, true]) {
      const later = drain({ ...hatched(), computer }, T + 30 * 24 * HOUR, 'calm')
      expect(later.creatures[0]!.gauges).toEqual({ hunger: 0, play: 0 })
      expect(later.drainedAt).toBe(T + 30 * 24 * HOUR)
    }
  })
  it('une ancienne partie « PC » ne se vide pas à la mise à jour', () => {
    const old = (computer: boolean) => {
      const { drainedAt, ...state } = hatched()
      return parseSave(JSON.stringify({ state: { ...state, computer, seenAt: T } }), day)!.state
    }
    expect(old(true).drainedAt).toBe(0)
    expect(old(false).drainedAt).toBe(T)
  })
  it('une horloge en retard ne remplit rien', () => {
    expect(drain(hatched(), T - HOUR, 'normal').creatures[0]!.gauges).toEqual({ hunger: 100, play: 100 })
  })
  it('annonce la prochaine demande, relue avec la sauvegarde', () => {
    const next = nextRequest(hatched(), 'normal', T)!
    expect(next).toMatchObject({ id: 1, need: 'play' })
    expect(next.at - T).toBeCloseTo(288 * 60_000, -2)
    const save = JSON.stringify({ state: { ...hatched(), nextRequest: next, computer: true } })
    expect(parseSave(save, day)!.state).toMatchObject({ nextRequest: next, computer: true, drainedAt: T })
  })
})

describe('téléphone et PC', () => {
  it('PC éteint, la page regardée réveille les créatures', () => {
    expect(phoneStandsBy(false, false, 'leader')).toBe(false)
    expect(phoneStandsBy(false, false, 'off')).toBe(false)
  })
  it('il reste en retrait tant que le PC mène, ou sans réponse du serveur', () => {
    for (const status of ['follower', 'connecting', 'refused'] as const) {
      expect(phoneStandsBy(false, false, status)).toBe(true)
    }
  })
  it('page masquée, le dernier toucher ne compte pas', () => {
    expect(phoneStandsBy(false, true, 'leader')).toBe(true)
    expect(phoneStandsBy(true, true, 'leader')).toBe(false)
  })
})
