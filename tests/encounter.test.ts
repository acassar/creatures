import { describe, expect, it } from 'vitest'
import { encounter, newCreature, newGame } from '../src/core/game'
import { MEETING_XP } from '../src/core/rules'

const day = '2026-12-28'
const code = 'abcdef012345'
const cat = { ...newCreature(1, 'cat', () => 0), xp: 100, gauges: { hunger: 10, play: 10 } }
const state = { ...newGame(day), away: true, creatures: [cat] }

describe('rencontre en vrai', () => {
  it('[AMI-06] ajoute en ami, fête la rencontre et donne le cadeau, même PC inactif', () => {
    const met = encounter(state, code, 'treat', day)
    expect(met.friends).toEqual([code])
    expect(met.away).toBe(true)
    expect(met.creatures[0]).toMatchObject({ xp: 100 + MEETING_XP, gauges: { hunger: 100, play: 10 } })
  })
  it("[AMI-06] [AMI-05] n'ajoute pas d'XP deux fois le même jour", () => {
    const twice = encounter(encounter(state, code, 'hello', day), code, 'ball', day)
    expect(twice.creatures[0]).toMatchObject({ xp: 100 + MEETING_XP, gauges: { play: 100 } })
  })
})
