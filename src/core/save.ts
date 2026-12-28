import { newGame } from './game'
import type { GameState, Settings } from './types'

export const DEFAULT_SETTINGS: Settings = { demand: 'normal', games: [], paused: false }

export interface Save {
  state: GameState
  settings: Settings
}

const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback

/** Lit une sauvegarde en complétant ce qui manque ; `null` si elle est illisible. */
export function parseSave(json: string, today: string): Save | null {
  let raw: any
  try {
    raw = JSON.parse(json)
  } catch {
    return null
  }
  const s = raw?.state
  if (!s || s.version !== 1 || typeof s.xp !== 'number') return null
  const state: GameState = {
    ...newGame(today),
    xp: num(s.xp, 0),
    variant: ['common', 'rare', 'epic', 'legendary'].includes(s.variant) ? s.variant : null,
    gauges: { hunger: num(s.gauges?.hunger, 100), play: num(s.gauges?.play, 100) },
    ignoredSeconds: num(s.ignoredSeconds, 0),
    aptitudes: {
      code: num(s.aptitudes?.code, 0),
      game: num(s.aptitudes?.game, 0),
      creative: num(s.aptitudes?.creative, 0),
      music: num(s.aptitudes?.music, 0),
    },
    day: {
      date: typeof s.day?.date === 'string' ? s.day.date : today,
      activityXp: num(s.day?.activityXp, 0),
      careBonuses: num(s.day?.careBonuses, 0),
    },
    // Au lancement on repart éveillé : pas de fête à chaque démarrage.
    away: false,
    celebrateSeconds: 0,
  }
  const c = raw.settings ?? {}
  const settings: Settings = {
    demand: ['calm', 'normal', 'demanding'].includes(c.demand) ? c.demand : 'normal',
    games: Array.isArray(c.games) ? c.games.filter((g: unknown) => typeof g === 'string') : [],
    paused: c.paused === true,
  }
  return { state, settings }
}
