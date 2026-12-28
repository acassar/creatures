import { describe, expect, it } from 'vitest'
import { care, mood, newGame, requests, tick } from '../src/core/game'
import { STAGE_XP, drawVariant, stageFor } from '../src/core/rules'
import type { Activity, Demand, GameState } from '../src/core/types'

const today = '2026-12-28'
const active: Activity = { idleSeconds: 0, category: 'other', music: false }
const idle: Activity = { ...active, idleSeconds: 600 }

function run(
  state: GameState,
  activity: Activity,
  seconds: number,
  demand: Demand = 'normal',
  step = 60,
) {
  for (let t = 0; t < seconds; t += step) {
    state = tick(state, activity, { seconds: step, today, demand, random: () => 0 })
  }
  return state
}
const baby = (): GameState => ({ ...newGame(today), xp: STAGE_XP.baby, variant: 'common' })

describe('XP', () => {
  it('donne 1 XP par minute active et fait éclore après une heure', () => {
    const s = run(newGame(today), active, 3600)
    expect(s.xp).toBeCloseTo(60)
    expect(stageFor(s.xp + 1e-6)).toBe('baby')
  })
  it('plafonne à 240 XP par jour puis repart le lendemain', () => {
    const s = run(newGame(today), active, 8 * 3600)
    expect(s.xp).toBeCloseTo(240)
    const t = tick(s, active, { seconds: 60, today: '2026-12-29', demand: 'normal' })
    expect(t.xp).toBeCloseTo(241)
  })
  it("ne donne rien quand on est absent, sauf avec un jeu au premier plan", () => {
    expect(run(newGame(today), idle, 3600).xp).toBe(0)
    expect(run(newGame(today), { ...idle, category: 'game' }, 3600).xp).toBeCloseTo(60)
  })
})

describe('entretien', () => {
  it.each([
    ['calm', 1],
    ['normal', 3],
    ['demanding', 6],
  ] as const)('%s : environ %i demandes par journée de 8 h', (demand, expected) => {
    let s = baby()
    let count = 0
    // Plusieurs jours pour lisser, en répondant aussitôt.
    for (let minute = 0; minute < 30 * 8 * 60; minute++) {
      s = run(s, active, 60, demand)
      for (const need of requests(s)) {
        s = care(s, need, today)
        count++
      }
    }
    expect(Math.abs(count / 30 - expected)).toBeLessThan(0.2)
  })
  it('ne fait pas baisser les jauges en mon absence', () => {
    expect(run(baby(), idle, 24 * 3600).gauges).toEqual({ hunger: 100, play: 100 })
  })
  it('récompense une demande satisfaite, trois fois par jour au plus', () => {
    let s = baby()
    for (let i = 0; i < 5; i++) {
      s = { ...s, gauges: { ...s.gauges, hunger: 0 } }
      s = care(s, 'hunger', today)
    }
    expect(s.xp).toBe(STAGE_XP.baby + 30)
  })
  it('ne récompense pas un soin non réclamé', () => {
    expect(care(baby(), 'play', today).xp).toBe(STAGE_XP.baby)
  })
})

describe('humeurs', () => {
  it('passe de la demande à la colère si on l’ignore, et se réconcilie', () => {
    let s: GameState = { ...baby(), gauges: { hunger: 10, play: 100 } }
    const seen = []
    for (const minutes of [1, 15, 15, 30]) {
      s = run(s, active, minutes * 60)
      seen.push(mood(s))
    }
    expect(seen).toEqual(['request', 'bored', 'sulk', 'angry'])
    expect(mood(care(s, 'hunger', today))).toBe('happy')
  })
  it('dort quand on s’absente et fait la fête au retour', () => {
    const asleep = run(baby(), idle, 60)
    expect(mood(asleep)).toBe('sleep')
    const back = tick(asleep, active, { seconds: 1, today, demand: 'normal' })
    expect(mood(back)).toBe('celebrate')
  })
})

describe('éclosion et aptitudes', () => {
  it('tire la variante selon les chances annoncées', () => {
    const counts: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) {
      const v = drawVariant(i / 1000)
      counts[v] = (counts[v] ?? 0) + 1
    }
    expect(counts).toEqual({ common: 600, rare: 250, epic: 120, legendary: 30 })
  })
  it('compte les minutes par aptitude, musique comprise', () => {
    const s = run(newGame(today), { idleSeconds: 0, category: 'code', music: true }, 600)
    expect(s.aptitudes).toEqual({ code: 10, game: 0, creative: 0, music: 10 })
  })
})
