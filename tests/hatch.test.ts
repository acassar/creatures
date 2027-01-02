import { describe, expect, it } from 'vitest'
import { applyAction, packState, parseAction, unpackState } from '../src/core/actions'
import { hatchDue } from '../src/core/flair'
import { drain, newCreature, newGame } from '../src/core/game'
import { raise } from '../src/core/merge'
import { HATCH_MS, STAGE_XP } from '../src/core/rules'
import type { GameState } from '../src/core/types'

const TODAY = '2027-01-02'
const egg = (): GameState => ({
  ...newGame(TODAY),
  creatures: [newCreature(1, 'cat', () => 0)],
  drainedAt: 1,
})
const born = () => drain(egg(), 1 + HATCH_MS, 'normal')
const due = (s: GameState) => hatchDue(s.creatures[0]!)
const watched = (s: GameState) => applyAction(s, { kind: 'hatched', id: 1 }, TODAY)

describe('éclosion à voir', () => {
  it('[RARE-05] reste à montrer sur tous les appareils après l’éclosion', () => {
    expect(due(egg())).toBe(false)
    expect(due(born())).toBe(true)
    expect(due(unpackState(packState(born()), TODAY)!)).toBe(true)
  })

  it('[RARE-05] montrée sur un appareil, ne reste un œuf sur aucun', () => {
    const action = parseAction({ kind: 'hatched', id: 1 })!
    const shown = applyAction(born(), action, TODAY)
    expect(due(shown)).toBe(false)
    expect(due(unpackState(packState(shown), TODAY)!)).toBe(false)
  })

  it('[SYNC-05] réunir deux copies ne la fait pas rejouer', () => {
    expect(due(raise(born(), watched(born())))).toBe(false)
    expect(due(raise(watched(born()), born()))).toBe(false)
    // La copie restée à l'œuf n'a rien montré : l'éclosion reste à voir.
    expect(due(raise(born(), egg()))).toBe(true)
    expect(due(raise(egg(), born()))).toBe(true)
  })

  it('[RARE-05] une créature d’avant ce champ se montre éclose', () => {
    const old = born()
    delete old.creatures[0]!.unseen
    expect(old.creatures[0]!.xp).toBeGreaterThanOrEqual(STAGE_XP.baby)
    expect(due(unpackState(packState(old), TODAY)!)).toBe(false)
  })
})
