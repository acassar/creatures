import { newGame, update } from './game'
import { TEMPERS } from './temper'
import { ANGRY_AFTER, APTITUDE_MINUTES, BORED_AFTER, STAGE_XP, SULK_AFTER } from './rules'
import type {
  Activity,
  Aptitude,
  Creature,
  GameState,
  Mood,
  Need,
  Species,
  Stage,
  Temper,
  Variant,
} from './types'

/** Le mode triche disparaît avec la version 1.0, la première stable. */
export function cheatsEnabled(version: string): boolean {
  return version.startsWith('0.')
}

// Chaque triche vise une créature : celle que le panneau a choisie.
const on = (change: (c: Creature) => Creature) => (state: GameState, id: number) =>
  update(state, id, change)

const withXp = (c: Creature, xp: number): Creature => ({
  ...c,
  xp: Math.max(0, xp),
  ignoredSeconds: 0,
})

export const addXp = (s: GameState, id: number, amount: number) =>
  on((c) => withXp(c, c.xp + amount))(s, id)
export const setStage = (s: GameState, id: number, stage: Stage) =>
  on((c) => withXp(c, STAGE_XP[stage]))(s, id)
export const setVariant = (s: GameState, id: number, variant: Variant) =>
  on((c) => ({ ...c, variant }))(s, id)
export const setSpecies = (s: GameState, id: number, species: Species) =>
  on((c) => ({ ...c, species }))(s, id)
export const setGauge = (s: GameState, id: number, need: Need, value: number) =>
  on((c) => ({ ...c, gauges: { ...c.gauges, [need]: value } }))(s, id)
export const toggleAptitude = (s: GameState, id: number, aptitude: Aptitude) =>
  on((c) => ({
    ...c,
    aptitudes: {
      ...c.aptitudes,
      [aptitude]: c.aptitudes[aptitude] >= APTITUDE_MINUTES ? 0 : 100 * APTITUDE_MINUTES,
    },
  }))(s, id)
export const resetDay = (s: GameState): GameState => ({
  ...s,
  day: { ...s.day, activityXp: 0, careBonuses: 0, successes: 0, met: [], treated: [] },
})
/** Nouvelle partie : le pseudo et les amis restent. */
export const restart = (state: GameState, today: string): GameState => ({
  ...newGame(today),
  name: state.name,
  friends: state.friends,
})

/** Fait rentrer tout le monde de sortie au prochain battement. */
export const endOutings = (state: GameState): GameState => ({
  ...state,
  creatures: state.creatures.map((c) =>
    c.outing ? { ...c, outing: { ...c.outing, until: 0 } } : c,
  ),
})

/** Une humeur forcée tient assez longtemps pour être regardée. */
const FORCED_SECONDS = 3600

/** Place l'état de façon à obtenir durablement l'humeur voulue. */
export function forceMood(state: GameState, id: number, target: Mood): GameState {
  const next = update({ ...state, away: target === 'sleep' }, id, (c) => {
    const base = {
      ...c,
      celebrateSeconds: 0,
      ignoredSeconds: 0,
      temper: null as Temper | null,
      temperSeconds: FORCED_SECONDS,
    }
    const hungry = { ...base, gauges: { ...base.gauges, hunger: 0 } }
    const temper = TEMPERS.find((t) => t === target)
    if (temper) return { ...base, temper, gauges: { hunger: 100, play: 100 } }
    switch (target as Exclude<Mood, Temper>) {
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
        return base
      case 'celebrate':
        return { ...base, celebrateSeconds: 30 }
    }
  })
  return next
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
