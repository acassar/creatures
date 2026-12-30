import { describe, expect, it } from 'vitest'
import { drain, newCreature, newGame, requests } from '../src/core/game'
import { STAGE_XP } from '../src/core/rules'
import { parseSave } from '../src/core/save'
import { nextRequest, phoneStandsBy } from '../src/core/solo'

const day = '2026-12-29'
// De jour quel que soit le fuseau : la nuit, les jauges vont moins vite.
const T = new Date(2026, 11, 29, 9).getTime()
const HOUR = 3_600_000
const hatched = () => ({
  ...newGame(day),
  creatures: [{ ...newCreature(1, 'cat', () => 0), xp: STAGE_XP.baby }],
  drainedAt: T,
})

describe('sans PC', () => {
  it('[HUM-02] elle a faim au retour, et boude après un jour', () => {
    const later = drain(hatched(), T + 7 * HOUR, 'normal')
    expect(requests(later.creatures[0]!)).toEqual(['hunger', 'play'])
    expect(later.creatures[0]!.ignoredSeconds).toBe(0)
    const long = drain(hatched(), T + 48 * HOUR, 'normal')
    expect(long.creatures[0]!.ignoredSeconds).toBeGreaterThan(0)
  })
  it('[SOIN-01] les jauges descendent sans limite, avec ou sans PC', () => {
    for (const computer of [false, true]) {
      const later = drain({ ...hatched(), computer }, T + 30 * 24 * HOUR, 'calm')
      expect(later.creatures[0]!.gauges).toEqual({ hunger: 0, play: 0 })
      expect(later.drainedAt).toBe(T + 30 * 24 * HOUR)
    }
  })
  it('[SAUV-02] une ancienne partie « PC » ne se vide pas à la mise à jour', () => {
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
  it('[NOTIF-01] annonce la prochaine demande, relue avec la sauvegarde', () => {
    const next = nextRequest(hatched(), 'normal', T)!
    expect(next).toMatchObject({ id: 1, need: 'play' })
    expect(next.at - T).toBeCloseTo(288 * 60_000, -2)
    const save = JSON.stringify({ state: { ...hatched(), nextRequest: next, computer: true } })
    expect(parseSave(save, day)!.state).toMatchObject({ nextRequest: next, computer: true, drainedAt: T })
  })
})

describe('téléphone et PC', () => {
  it('[TEL-02] PC éteint, la page regardée réveille les créatures', () => {
    expect(phoneStandsBy(false, false, 'leader')).toBe(false)
    expect(phoneStandsBy(false, false, 'off')).toBe(false)
  })
  it('[TEL-02] il reste en retrait tant que le PC mène, ou sans réponse du serveur', () => {
    for (const status of ['follower', 'connecting', 'refused'] as const) {
      expect(phoneStandsBy(false, false, status)).toBe(true)
    }
  })
  it('[TEL-02] page masquée, le dernier toucher ne compte pas', () => {
    expect(phoneStandsBy(false, true, 'leader')).toBe(true)
    expect(phoneStandsBy(true, true, 'leader')).toBe(false)
  })
})
