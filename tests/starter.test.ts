import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { profileOf, visitorCreature } from '../src/core/friends'
import { newGame, startGame } from '../src/core/game'
import { parseSave } from '../src/core/save'

const today = '2026-12-29'

describe('accueil de première connexion', () => {
  it('garde le pseudo et l’œuf choisi', () => {
    const state = startGame(newGame(today), () => 0, { name: '  Alix  ', shell: 2 })
    expect(state.name).toBe('Alix')
    expect(state.creatures).toHaveLength(1)
    expect(state.creatures[0]!.shell).toBe(2)
    expect(parseSave(JSON.stringify({ state }), today)!.state.creatures[0]!.shell).toBe(2)
    expect(visitorCreature(1, profileOf(state).creatures[0]!)!.shell).toBe(2)
  })

  it('ne change rien à une partie commencée', () => {
    const state = startGame(newGame(today), () => 0, { name: 'Alix', shell: 1 })
    expect(applyAction(state, { kind: 'starter', name: 'Autre', shell: 3 }, today)).toBe(state)
  })

  it('transmet le choix d’un appareil à l’autre', () => {
    const action = { kind: 'starter', name: 'Alix', shell: 3 } as const
    expect(parseAction(action)).toEqual(action)
    expect(parseAction({ kind: 'starter', shell: 9 })).toEqual({ kind: 'starter' })
  })
})
