import { describe, expect, it } from 'vitest'
import * as server from '../server/src/summary'
import { newCreature, newGame } from '../src/core/game'
import { REQUEST_BELOW, STAGES, STAGE_XP } from '../src/core/rules'

const cat = (id: number, xp: number, hunger = 100) => ({
  ...newCreature(id, 'cat', () => 0),
  xp,
  gauges: { hunger, play: 100 },
})
const save = (...creatures: ReturnType<typeof cat>[]) =>
  JSON.stringify({ state: { ...newGame('2026-12-28'), creatures } })

describe('résumé pour les notifications', () => {
  it('garde les seuils du jeu', () => {
    expect(server.STAGE_XP).toEqual(STAGES.map((s) => STAGE_XP[s]))
    expect(server.REQUEST_BELOW).toBe(REQUEST_BELOW)
  })
  it('suit la créature éclose, ou celle de poche', () => {
    expect(server.summarize(save(cat(1, 0), cat(2, 1600, 10)))).toEqual({
      id: 2,
      stage: 2,
      need: 'hunger',
      count: 2,
    })
    const pocket = { ...cat(3, 70), pocket: true }
    expect(server.summarize(save(cat(1, 5000), pocket))).toMatchObject({ id: 3, stage: 1 })
  })
  it('un œuf ne réclame rien, et une sauvegarde illisible ne dit rien', () => {
    expect(server.summarize(save(cat(1, 0, 0)))).toMatchObject({ stage: 0, need: null })
    expect(server.summarize(null)).toBeNull()
    expect(server.summarize('{')).toBeNull()
  })
})
