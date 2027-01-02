import { describe, expect, it } from 'vitest'
import { applyAction, packState, parseAction, unpackState } from '../src/core/actions'
import { profileOf, visitorCreature } from '../src/core/friends'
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
  it('[AFF-03] suit la synchro', () => {
    const state = named('Pistache')
    expect(unpackState(packState(state), today)?.creatures[0]!.nickname).toBe('Pistache')
  })
  it('[AFF-03] [AMI-02] est montré aux amis', () => {
    const [sent] = profileOf(named('Pistache')).creatures
    const seen = visitorCreature(-1, sent!)
    expect(title(seen!)).toBe('Pistache')
  })
  it('[AFF-03] un visiteur sans nom, ou au nom trop long, reste correct', () => {
    const [sent] = profileOf(started()).creatures
    expect(sent).not.toHaveProperty('nickname')
    expect(visitorCreature(-1, sent!)!.nickname).toBe('')
    expect(visitorCreature(-1, { ...sent!, nickname: 'x'.repeat(30) })!.nickname).toHaveLength(20)
  })
  it('est refusé d’un autre appareil s’il est mal formé', () => {
    expect(parseAction({ kind: 'rename', id: 1, nickname: 3 })).toBeNull()
    expect(parseAction({ kind: 'rename', nickname: 'a' })).toBeNull()
  })
})
