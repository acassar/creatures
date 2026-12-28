import { describe, expect, it } from 'vitest'
import { cheatsEnabled, forceMood, setStage } from '../src/core/cheats'
import { mood, newGame } from '../src/core/game'
import { DEFAULT_SETTINGS, parseSave } from '../src/core/save'
import type { Mood } from '../src/core/types'

const today = '2026-12-28'

describe('mode triche', () => {
  it('disparaît à la version 1.0', () => {
    expect(cheatsEnabled('0.3.0')).toBe(true)
    expect(cheatsEnabled('1.0.0')).toBe(false)
  })
  it('change de stade dans les deux sens', () => {
    const child = setStage(newGame(today), 'child')
    expect(child.variant).not.toBeNull()
    expect(setStage(child, 'egg').variant).toBeNull()
  })
  it.each<Mood>(['happy', 'request', 'bored', 'sulk', 'angry', 'sleep', 'celebrate'])(
    'force l’humeur %s',
    (target) => {
      expect(mood(forceMood(setStage(newGame(today), 'baby'), target))).toBe(target)
    },
  )
})

describe('sauvegarde', () => {
  it('relit ce qui a été écrit', () => {
    const save = { state: setStage(newGame(today), 'child'), settings: DEFAULT_SETTINGS }
    expect(parseSave(JSON.stringify(save), today)).toEqual(save)
  })
  it('remplace les compteurs abîmés au lieu de les propager', () => {
    const save = parseSave(
      '{"state":{"version":1,"xp":90,"day":{"activityXp":"abc"},"aptitudes":{"code":null}}}',
      today,
    )
    expect(save?.state.day).toEqual({ date: today, activityXp: 0, careBonuses: 0 })
    expect(save?.state.aptitudes.code).toBe(0)
  })
  it('refuse un fichier abîmé', () => {
    expect(parseSave('{oups', today)).toBeNull()
    expect(parseSave('{}', today)).toBeNull()
  })
})
