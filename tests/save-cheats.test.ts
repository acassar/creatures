import { describe, expect, it } from 'vitest'
import { cheatsEnabled, forceMood, restart, setStage } from '../src/core/cheats'
import { mood, newCreature, newGame, startGame } from '../src/core/game'
import { DEFAULT_SETTINGS, parseSave } from '../src/core/save'
import type { Mood } from '../src/core/types'

const today = '2026-12-28'
const started = () => startGame(newGame(today), () => 0)

describe('sauvegarde sans le champ computer', () => {
  it('reconnaît une partie venue d’un PC à ses aptitudes', () => {
    const old = (code: number) => {
      const egg = newCreature(1, 'cat', () => 0)
      const state = { ...newGame('2026-12-29'), creatures: [{ ...egg, aptitudes: { ...egg.aptitudes, code } }] }
      return parseSave(JSON.stringify({ state: { ...state, computer: undefined } }), '2026-12-29')!.state
    }
    expect(old(3).computer).toBe(true)
    expect(old(0).computer).toBe(false)
  })
})

describe('mode triche', () => {
  it('disparaît à la version 1.0', () => {
    expect(cheatsEnabled('0.3.0')).toBe(true)
    expect(cheatsEnabled('1.0.0')).toBe(false)
  })
  it('repart de zéro en gardant le pseudo et les amis', () => {
    const played = { ...setStage(started(), 1, 'adult'), playerXp: 5000, name: 'Sam', friends: ['a'] }
    expect(restart(played, today)).toEqual({ ...newGame(today), name: 'Sam', friends: ['a'] })
  })
  it.each<Mood>(['happy', 'curious', 'dance', 'grumpy', 'request', 'bored', 'sulk', 'angry', 'sleep', 'celebrate'])(
    'force l’humeur %s',
    (target) => {
      const s = forceMood(setStage(started(), 1, 'baby'), 1, target)
      expect(mood(s.creatures[0]!, s.away)).toBe(target)
    },
  )
})

describe('sauvegarde', () => {
  it('relit ce qui a été écrit', () => {
    const save = { state: setStage(started(), 1, 'adult'), settings: DEFAULT_SETTINGS }
    expect(parseSave(JSON.stringify(save), today)).toEqual(save)
  })
  it("reprend l'éléphant de la V1", () => {
    const save = parseSave(
      '{"state":{"version":1,"xp":900,"variant":"epic","gauges":{"hunger":40,"play":50},"aptitudes":{"code":500}}}',
      today,
    )
    expect(save?.state.playerXp).toBe(900)
    expect(save?.state.creatures).toMatchObject([
      { species: 'elephant', variant: 'epic', xp: 900, shown: true, aptitudes: { code: 500 } },
    ])
  })
  it('remplace les compteurs abîmés au lieu de les propager', () => {
    const save = parseSave(
      '{"state":{"version":2,"creatures":[{"species":"licorne","aptitudes":{"code":null}}],"day":{"activityXp":"abc"}}}',
      today,
    )
    expect(save?.state.day).toEqual({ date: today, activityXp: 0, careBonuses: 0, successes: 0, met: [], treated: [] })
    expect(save?.state.creatures[0]).toMatchObject({ species: 'elephant', aptitudes: { code: 0 } })
  })
  it('refuse un fichier abîmé', () => {
    expect(parseSave('{oups', today)).toBeNull()
    expect(parseSave('{}', today)).toBeNull()
  })
})
