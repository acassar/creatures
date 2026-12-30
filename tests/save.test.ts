import { describe, expect, it } from 'vitest'
import { newCreature, newGame, startGame } from '../src/core/game'
import { STAGE_XP } from '../src/core/rules'
import { DEFAULT_SETTINGS, parseSave } from '../src/core/save'

const today = '2026-12-28'
const adult = () => {
  const s = startGame(newGame(today), () => 0)
  return { ...s, creatures: s.creatures.map((c) => ({ ...c, xp: STAGE_XP.adult })) }
}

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

describe('sauvegarde', () => {
  it('[SAUV-02] relit ce qui a été écrit', () => {
    const save = { state: adult(), settings: DEFAULT_SETTINGS }
    expect(parseSave(JSON.stringify(save), today)).toEqual(save)
  })
  it("[SAUV-02] reprend l'éléphant de la V1", () => {
    const save = parseSave(
      '{"state":{"version":1,"xp":900,"variant":"epic","gauges":{"hunger":40,"play":50},"aptitudes":{"code":500}}}',
      today,
    )
    expect(save?.state.playerXp).toBe(900)
    expect(save?.state.creatures).toMatchObject([
      { species: 'elephant', variant: 'epic', xp: 900, shown: true, aptitudes: { code: 500 } },
    ])
  })
  it('[SAUV-02] remplace les compteurs abîmés au lieu de les propager', () => {
    const save = parseSave(
      '{"state":{"version":2,"creatures":[{"species":"licorne","aptitudes":{"code":null}}],"day":{"activityXp":"abc"}}}',
      today,
    )
    expect(save?.state.day).toEqual({
      date: today,
      xp: { care: 0, outings: 0, friends: 0 },
      activeSeconds: 0,
      met: [],
    })
    expect(save?.state.creatures[0]).toMatchObject({ species: 'elephant', aptitudes: { code: 0 } })
  })
  it('[SAUV-01] refuse un fichier abîmé', () => {
    expect(parseSave('{oups', today)).toBeNull()
    expect(parseSave('{}', today)).toBeNull()
  })
})
