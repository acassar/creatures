import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { addEgg, newGame, startGame } from '../src/core/game'
import { canOpen, giftableEggs, type Parcel } from '../src/core/gifts'
import { MAX_CREATURES, STAGE_XP } from '../src/core/rules'
import type { GameState } from '../src/core/types'

const today = '2026-12-29'
const code = 'abcdefabcdef'
const hatched = (): GameState => {
  const state = startGame(newGame(today), () => 0)
  state.creatures[0]!.xp = STAGE_XP.baby
  state.creatures[0]!.gauges.hunger = 10
  return state
}
const parcel = (gift: Parcel['gift'], id = 'p1'): Parcel => ({ id, from: code, name: 'Diane', gift })

describe('cadeaux', () => {
  it('une friandise par ami et par jour', () => {
    const once = applyAction(hatched(), { kind: 'give', code, offer: { kind: 'treat' } }, today)
    expect(once.day.treated).toEqual([code])
    expect(applyAction(once, { kind: 'give', code, offer: { kind: 'treat' } }, today)).toBe(once)
  })

  it('un œuf offert quitte la maison, jamais la dernière créature', () => {
    const alone = startGame(newGame(today), () => 0)
    expect(giftableEggs(alone)).toEqual([])
    expect(applyAction(alone, { kind: 'give', code, offer: { kind: 'egg', id: 1 } }, today)).toBe(alone)
    const two = addEgg(hatched(), () => 0)
    const after = applyAction(two, { kind: 'give', code, offer: { kind: 'egg', id: 2 } }, today)
    expect(after.creatures.map((c) => c.id)).toEqual([1])
    // Son numéro n'est pas repris : ses ordres de voyage ne suivent pas le suivant.
    expect(addEgg(after, () => 0).creatures[1]!.id).toBe(3)
  })

  it('la friandise nourrit, une seule fois par cadeau', () => {
    const open = { kind: 'open', parcel: parcel({ kind: 'treat' }) } as const
    const fed = applyAction(hatched(), open, today)
    expect(fed.creatures[0]!.gauges.hunger).toBe(100)
    expect(applyAction(fed, open, today)).toBe(fed)
  })

  it('un œuf reçu garde son espèce et attend une place', () => {
    const gift = { kind: 'egg', species: 'dragon', variant: 'epic' } as const
    const after = applyAction(hatched(), { kind: 'open', parcel: parcel(gift) }, today)
    expect(after.creatures[1]).toMatchObject({ species: 'dragon', variant: 'epic', xp: 0 })
    let full = hatched()
    while (full.creatures.length < MAX_CREATURES) full = addEgg(full, () => 0)
    expect(canOpen(full, gift)).toBe(false)
  })

  it('un objet change de maison', () => {
    const owner = { ...hatched(), items: { bow: 1 } }
    const item = { kind: 'item', item: 'bow' } as const
    const after = applyAction(owner, { kind: 'give', code, offer: item }, today)
    expect(after.items).toEqual({})
    expect(applyAction(after, { kind: 'open', parcel: parcel(item) }, today).items).toEqual({ bow: 1 })
  })

  it('refuse un cadeau inconnu transmis par un autre appareil', () => {
    expect(parseAction({ kind: 'open', parcel: parcel({ kind: 'treat' }) })).not.toBeNull()
    expect(parseAction({ kind: 'open', parcel: { id: 'x', from: code, gift: { kind: 'or' } } })).toBeNull()
  })
})
