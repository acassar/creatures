import { describe, expect, it } from 'vitest'
import { applyAction, packState, parseAction, unpackState } from '../src/core/actions'
import { profileOf } from '../src/core/friends'
import { newGame, startGame } from '../src/core/game'
import { title } from '../src/core/title'

const today = '2026-12-28'
const started = () => startGame(newGame(today), () => 0)
const named = (nickname: string) =>
  applyAction(started(), { kind: 'rename', id: 1, nickname }, today)

describe('nom des créatures', () => {
  it('[AFF-03] est nettoyé, limité à 20 caractères et effaçable', () => {
    expect(named('  Pistache  ').creatures[0]!.nickname).toBe('Pistache')
    expect(named('x'.repeat(30)).creatures[0]!.nickname).toHaveLength(20)
    expect(title(named('  ').creatures[0]!)).toBe(title(started().creatures[0]!))
    expect(title(named('Pistache').creatures[0]!)).toBe('Pistache')
  })
  it('[AFF-03] [AMI-02] suit la synchro mais n’est pas montré aux amis', () => {
    const state = named('Pistache')
    expect(unpackState(packState(state), today)?.creatures[0]!.nickname).toBe('Pistache')
    expect(JSON.stringify(profileOf(state))).not.toContain('Pistache')
  })
  it('est refusé d’un autre appareil s’il est mal formé', () => {
    expect(parseAction({ kind: 'rename', id: 1, nickname: 3 })).toBeNull()
    expect(parseAction({ kind: 'rename', nickname: 'a' })).toBeNull()
  })
})
