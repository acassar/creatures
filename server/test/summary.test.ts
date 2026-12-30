import { describe, expect, it } from 'vitest'
import * as server from '../src/summary'
import { newCreature, newGame } from '../../src/core/game'
import { REQUEST_BELOW, STAGES, STAGE_XP } from '../../src/core/rules'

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
  it('suit la créature éclose', () => {
    expect(server.summarize(save(cat(1, 0), cat(2, 1600, 10)))).toEqual({
      id: 2,
      stage: 2,
      need: 'hunger',
      count: 2,
    })
  })
  it('tout fermé, réclame à l’heure annoncée par la partie', () => {
    const state = (computer: boolean, drainedAt?: number) =>
      JSON.stringify({
        state: {
          ...newGame('2026-12-28'),
          creatures: [cat(1, 100)],
          computer,
          drainedAt,
          nextRequest: { id: 1, need: 'play', at: 1000 },
        },
      })
    expect(server.summarize(state(false), 999)).toMatchObject({ need: null })
    expect(server.summarize(state(false), 1000)).toMatchObject({ need: 'play' })
    expect(server.summarize(state(true, 1), 1000)).toMatchObject({ need: 'play' })
    expect(server.summarize(state(true), 1000)).toMatchObject({ need: null })
  })
  it('un œuf ne réclame rien, et une sauvegarde illisible ne dit rien', () => {
    expect(server.summarize(save(cat(1, 0, 0)))).toMatchObject({ stage: 0, need: null })
    expect(server.summarize(null)).toBeNull()
    expect(server.summarize('{')).toBeNull()
  })
})
