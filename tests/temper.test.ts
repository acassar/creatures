import { describe, expect, it } from 'vitest'
import { care, mood, newGame, startGame, tick, update } from '../src/core/game'
import { STAGE_XP } from '../src/core/rules'
import { parseSave, DEFAULT_SETTINGS } from '../src/core/save'
import { TEMPER_MAX } from '../src/core/temper'
import type { Activity, GameState, Mood } from '../src/core/types'

const today = '2026-12-29'
const active: Activity = { idleSeconds: 0, category: 'other', music: false }
const baby = () =>
  update(startGame(newGame(today), () => 0), 1, (c) => ({ ...c, xp: STAGE_XP.baby }))

/** Humeurs vues en deux heures, jauges pleines. */
function seen(activity: Activity, hour = 14) {
  let s: GameState = baby()
  let n = 0
  const random = () => ((n += 0.618034) % 1)
  const moods: Mood[] = []
  for (let t = 0; t < 120; t++) {
    s = update(s, 1, (c) => ({ ...c, gauges: { hunger: 100, play: 100 } }))
    s = tick(s, activity, { seconds: 60, today, hour, random })
    moods.push(mood(s.creatures[0]!, s.away))
  }
  return moods
}

describe('humeurs du moment', () => {
  it('[HUM-04] varie au lieu de rester joyeuse', () => {
    const moods = seen(active)
    expect(new Set(moods).size).toBeGreaterThanOrEqual(4)
    expect(moods.filter((m) => m === 'happy').length).toBeLessThan(moods.length / 2)
  })
  it('[HUM-04] suit ce qu’on fait', () => {
    expect(seen({ ...active, music: true })).toContain('dance')
    expect(seen({ ...active, category: 'code' })).toContain('focused')
    expect(seen({ ...active, category: 'game' })).toContain('excited')
    expect(seen(active, 23)).toContain('tired')
    expect(seen(active)).not.toContain('dance')
  })
  it('[HUM-04] dure quelques minutes puis change', () => {
    const moods = seen({ ...active, category: 'code' })
    let longest = 0
    let run = 0
    moods.forEach((m, i) => {
      run = m === moods[i - 1] ? run + 1 : 1
      longest = Math.max(longest, run)
    })
    expect(longest).toBeLessThanOrEqual(TEMPER_MAX / 60)
  })
  it('[HUM-04] cesse de danser dès que la musique s’arrête', () => {
    const s = update(baby(), 1, (c) => ({ ...c, temper: 'dance', temperSeconds: 200 }))
    const next = tick(s, active, { seconds: 1, today, random: () => 0 })
    expect(mood(next.creatures[0]!, false)).not.toBe('dance')
  })
  it('[SOIN-05] redevient joyeuse après un soin et survit à la sauvegarde', () => {
    const s = update(baby(), 1, (c) => ({ ...c, temper: 'curious', temperSeconds: 100 }))
    const save = parseSave(JSON.stringify({ state: s, settings: DEFAULT_SETTINGS }), today)!
    expect(mood(save.state.creatures[0]!, false)).toBe('curious')
    expect(mood(care(s, 1, 'play', today).creatures[0]!, false)).toBe('happy')
  })
})
