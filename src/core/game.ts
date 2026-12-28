import {
  ANGRY_AFTER,
  BORED_AFTER,
  CARE_BONUS_XP,
  CELEBRATE_SECONDS,
  DAILY_ACTIVITY_XP,
  DAILY_CARE_BONUSES,
  IDLE_AFTER_SECONDS,
  REQUEST_BELOW,
  SULK_AFTER,
  XP_PER_ACTIVE_SECOND,
  drainPerSecond,
  drawVariant,
  stageFor,
} from './rules'
import type { Activity, Demand, GameState, Mood, Need } from './types'

export const NEEDS: Need[] = ['hunger', 'play']

export function newGame(today: string): GameState {
  return {
    version: 1,
    xp: 0,
    variant: null,
    gauges: { hunger: 100, play: 100 },
    ignoredSeconds: 0,
    aptitudes: { code: 0, game: 0, creative: 0, music: 0 },
    day: { date: today, activityXp: 0, careBonuses: 0 },
    away: false,
    celebrateSeconds: 0,
  }
}

/** Date locale au format AAAA-MM-JJ. */
export function localDate(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/** Un jeu au premier plan compte même sans clavier ni souris (manette). */
export function isActive(a: Activity): boolean {
  return a.category === 'game' || a.idleSeconds < IDLE_AFTER_SECONDS
}

export function requests(state: GameState): Need[] {
  if (stageFor(state.xp) === 'egg') return []
  return NEEDS.filter((n) => state.gauges[n] < REQUEST_BELOW)
}

/** Tire la variante au moment où l'œuf éclot. */
function hatchIfReady(state: GameState, random: () => number): GameState {
  if (state.variant !== null || stageFor(state.xp) === 'egg') return state
  return { ...state, variant: drawVariant(random()) }
}

export interface TickOptions {
  seconds: number
  today: string
  demand: Demand
  random?: () => number
  ignoreDailyCap?: boolean
}

export function tick(state: GameState, activity: Activity, opts: TickOptions): GameState {
  const { seconds, today, demand } = opts
  const day =
    state.day.date === today ? { ...state.day } : { date: today, activityXp: 0, careBonuses: 0 }
  const next: GameState = {
    ...state,
    day,
    gauges: { ...state.gauges },
    aptitudes: { ...state.aptitudes },
    celebrateSeconds: Math.max(0, state.celebrateSeconds - seconds),
  }

  if (!isActive(activity)) {
    next.away = true
    next.celebrateSeconds = 0
    return next
  }
  if (next.away) {
    next.away = false
    if (stageFor(next.xp) !== 'egg') next.celebrateSeconds = CELEBRATE_SECONDS
  }

  const room = opts.ignoreDailyCap ? Infinity : Math.max(0, DAILY_ACTIVITY_XP - day.activityXp)
  const gained = Math.min(room, seconds * XP_PER_ACTIVE_SECOND)
  day.activityXp += gained
  next.xp += gained

  const minutes = seconds / 60
  if (activity.category !== 'other') next.aptitudes[activity.category] += minutes
  if (activity.music) next.aptitudes.music += minutes

  if (stageFor(state.xp) !== 'egg') {
    for (const need of NEEDS) {
      next.gauges[need] = Math.max(0, next.gauges[need] - seconds * drainPerSecond(need, demand))
    }
  }
  next.ignoredSeconds = requests(next).length ? next.ignoredSeconds + seconds : 0

  return hatchIfReady(next, opts.random ?? Math.random)
}

/** Nourrir ou jouer. Répondre à une demande rapporte un bonus, 3 fois par jour. */
export function care(state: GameState, need: Need, today: string): GameState {
  if (stageFor(state.xp) === 'egg') return state
  const day =
    state.day.date === today ? { ...state.day } : { date: today, activityXp: 0, careBonuses: 0 }
  const answered = state.gauges[need] < REQUEST_BELOW
  const bonus = answered && day.careBonuses < DAILY_CARE_BONUSES
  if (bonus) day.careBonuses += 1
  return {
    ...state,
    day,
    xp: state.xp + (bonus ? CARE_BONUS_XP : 0),
    gauges: { ...state.gauges, [need]: 100 },
    // Un soin suffit à la réconcilier.
    ignoredSeconds: 0,
  }
}

export function mood(state: GameState): Mood {
  if (state.away) return 'sleep'
  if (state.celebrateSeconds > 0) return 'celebrate'
  if (requests(state).length === 0) return 'happy'
  if (state.ignoredSeconds >= ANGRY_AFTER) return 'angry'
  if (state.ignoredSeconds >= SULK_AFTER) return 'sulk'
  if (state.ignoredSeconds >= BORED_AFTER) return 'bored'
  return 'request'
}
