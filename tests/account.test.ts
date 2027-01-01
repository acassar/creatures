import { describe, expect, it } from 'vitest'
import { giftableEggs, openGift, parseParcel } from '../src/core/gifts'
import { newCreature, newGame } from '../src/core/game'
import { parseSave } from '../src/core/save'

const parcel = parseParcel({ id: 'colis-1', from: 'discord', name: 'Discord', gift: { kind: 'welcome' } })!
const playing = () => ({ ...newGame('2027-01-02'), creatures: [newCreature(1, 'cat')] })

describe('œuf offert', () => {
  it('[CPT-04] est rare, le même sur chaque appareil, et une seule fois', () => {
    const first = openGift(playing(), parcel)
    const egg = first.creatures[1]!
    expect(egg).toMatchObject({ egg: 'rare', xp: 0, bound: true, shown: true })
    expect(openGift(playing(), parcel).creatures[1]).toEqual(egg)
    expect(openGift(first, parcel)).toBe(first)
  })

  it('[CAD-07] ne se donne pas, même après une sauvegarde relue', () => {
    const state = openGift(playing(), parcel)
    const settings = { demand: 'normal', games: [], paused: false, alerts: 'off', sync: { url: '', key: '' } }
    const read = parseSave(JSON.stringify({ state, settings }), '2027-01-02')!.state
    expect(read.creatures[1]!.bound).toBe(true)
    expect(giftableEggs(read).map((c) => c.id)).toEqual([1])
  })
})
