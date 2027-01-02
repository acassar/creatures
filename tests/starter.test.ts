import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { profileOf, visitorCreature } from '../src/core/friends'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { newGame, offerStarters, startGame } from '../src/core/game'
import StarterPanel from '../src/ui/StarterPanel.vue'
import { parseSave } from '../src/core/save'

const today = '2026-12-29'

describe('accueil de première connexion', () => {
  it('[OEUF-01] tire les trois œufs une seule fois, et le choix donne le sien', () => {
    const rolls = [0.1, 0.7, 0.999]
    const offered = offerStarters(newGame(today), () => rolls.shift()!)
    expect(offered.starters).toEqual(['common', 'rare', 'legendary'])
    expect(offerStarters(offered, () => 0.9)).toBe(offered)
    const reread = parseSave(JSON.stringify({ state: offered }), today)!.state
    expect(reread.starters).toEqual(offered.starters)
    const state = startGame(reread, () => 0, { name: 'Alix', shell: 3 })
    expect(state.creatures[0]!.egg).toBe('legendary')
    expect(state.starters).toEqual([])
    expect(visitorCreature(1, profileOf(state).creatures[0]!)!.egg).toBe('legendary')
    expect(offerStarters(state)).toBe(state)
  })

  it('[OEUF-01] garde le pseudo et l’œuf choisi', () => {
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

describe('l’accueil', () => {
  it('[AFF-05] présente le serveur Discord et son bouton', async () => {
    const html = await renderToString(createSSRApp(StarterPanel, { starters: [], name: '', url: '', syncKey: '', state: newGame(today) }))
    expect(html).toContain('Rejoindre le Discord')
  })
})
