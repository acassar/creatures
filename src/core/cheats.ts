import { newGame } from './game'
import { ANGRY_AFTER, BORED_AFTER, STAGE_XP, SULK_AFTER, drawVariant, stageFor } from './rules'
import type { Activity, GameState, Mood, Need, Stage, Variant } from './types'

/** Le mode triche disparaît avec la version 1.0, la première stable. */
export function cheatsEnabled(version: string): boolean {
  return version.startsWith('0.')
}

export function withXp(state: GameState, xp: number, random: () => number = Math.random): GameState {
  const next = { ...state, xp: Math.max(0, xp) }
  if (stageFor(next.xp) === 'egg') return { ...next, variant: null, ignoredSeconds: 0 }
  return next.variant ? next : { ...next, variant: drawVariant(random()) }
}

export const addXp = (s: GameState, amount: number) => withXp(s, s.xp + amount)
export const setStage = (s: GameState, stage: Stage) => withXp(s, STAGE_XP[stage])
export const setVariant = (s: GameState, variant: Variant): GameState => ({ ...s, variant })
export const setGauge = (s: GameState, need: Need, value: number): GameState => ({
  ...s,
  gauges: { ...s.gauges, [need]: value },
})
export const resetDay = (s: GameState): GameState => ({
  ...s,
  day: { ...s.day, activityXp: 0, careBonuses: 0 },
})
export const restart = (today: string): GameState => newGame(today)

/** Place l'état de façon à obtenir durablement l'humeur voulue. */
export function forceMood(state: GameState, target: Mood): GameState {
  const base = { ...state, away: false, celebrateSeconds: 0, ignoredSeconds: 0 }
  const hungry = { ...base, gauges: { ...base.gauges, hunger: 0 } }
  switch (target) {
    case 'happy':
      return { ...base, gauges: { hunger: 100, play: 100 } }
    case 'request':
      return hungry
    case 'bored':
      return { ...hungry, ignoredSeconds: BORED_AFTER }
    case 'sulk':
      return { ...hungry, ignoredSeconds: SULK_AFTER }
    case 'angry':
      return { ...hungry, ignoredSeconds: ANGRY_AFTER }
    case 'sleep':
      return { ...base, away: true }
    case 'celebrate':
      return { ...base, celebrateSeconds: 30 }
  }
}

export type Simulation = 'real' | 'code' | 'game' | 'creative' | 'music' | 'away'

export function simulate(real: Activity, sim: Simulation): Activity {
  switch (sim) {
    case 'real':
      return real
    case 'away':
      return { idleSeconds: 3600, category: 'other', music: false }
    case 'music':
      return { idleSeconds: 0, category: 'other', music: true }
    default:
      return { idleSeconds: 0, category: sim, music: false }
  }
}
