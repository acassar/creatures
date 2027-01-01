import { sendingRun } from '../src/useErrands'
import { describe, expect, it } from 'vitest'
import { applyAction, packState, parseAction } from '../src/core/actions'
import { visitorOf } from '../src/core/friends'
import { parseSave } from '../src/core/save'
import { addEgg, newGame, startGame } from '../src/core/game'
import { giftableEggs, parseGift, type Parcel } from '../src/core/gifts'
import { DAILY_CAPS, STAGE_XP, TREAT_XP } from '../src/core/rules'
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
  it('[CAD-01] les friandises sont sans fin : les offrir ne change rien à ma partie', () => {
    const state = hatched()
    expect(applyAction(state, { kind: 'give', code, offer: { kind: 'treat' } }, today)).toBe(state)
  })

  it('[CAD-04] [CAD-06] un objet ou un accessoire mis pendant l’envoi n’est pas gardé en double', () => {
    const state = hatched()
    state.creatures[0]!.outfit = { head: 'crown' }
    const after = applyAction(state, { kind: 'give', code, offer: { kind: 'item', item: 'crown' } }, today)
    expect(after.creatures[0]!.outfit).toEqual({})
    expect(after.items.crown).toBeUndefined()

    const two = addEgg(hatched(), () => 0)
    two.creatures[1]!.outfit = { head: 'cap' }
    const left = applyAction(two, { kind: 'give', code, offer: { kind: 'egg', id: 2 } }, today)
    expect(left.items.cap).toBe(1)
  })

  it('[CAD-06] un œuf offert quitte la maison, jamais la dernière créature', () => {
    const alone = startGame(newGame(today), () => 0)
    expect(giftableEggs(alone)).toEqual([])
    expect(applyAction(alone, { kind: 'give', code, offer: { kind: 'egg', id: 1 } }, today)).toBe(alone)
    const two = addEgg(hatched(), () => 0)
    const after = applyAction(two, { kind: 'give', code, offer: { kind: 'egg', id: 2 } }, today)
    expect(after.creatures.map((c) => c.id)).toEqual([1])
    // Son numéro n'est pas repris : ses ordres de voyage ne suivent pas le suivant.
    expect(addEgg(after, () => 0).creatures[1]!.id).toBe(3)
  })

  it('[CAD-01] une friandise reçue va au carton, puis nourrit qui la mange', () => {
    const open = { kind: 'open', parcel: parcel({ kind: 'treat' }) } as const
    const boxed = applyAction(hatched(), open, today)
    expect(boxed.treats).toEqual([{ id: 'p1', from: 'Diane' }])
    expect(boxed.creatures[0]!.gauges.hunger).toBe(10)
    expect(applyAction(boxed, open, today)).toBe(boxed)
    const eat = { kind: 'snack', id: 1, treat: 'p1' } as const
    const fed = applyAction(boxed, eat, today)
    expect(fed.treats).toEqual([])
    expect(fed.creatures[0]!.gauges.hunger).toBe(100)
    expect(fed.creatures[0]!.xp).toBe(boxed.creatures[0]!.xp + TREAT_XP)
    expect(fed.playerXp).toBe(boxed.playerXp + TREAT_XP)
    expect(applyAction(fed, eat, today)).toBe(fed)
    expect(parseSave(packState(boxed), today)!.state.treats).toEqual(boxed.treats)
  })

  it('[CAD-01] [XP-02] l’XP des friandises a une limite par jour', () => {
    let state = hatched()
    const start = state.creatures[0]!.xp
    const fed = DAILY_CAPS.friends / TREAT_XP
    for (let i = 0; i <= fed; i++) {
      state = applyAction(state, { kind: 'open', parcel: parcel({ kind: 'treat' }, `t${i}`) }, today)
      state = applyAction(state, { kind: 'snack', id: 1, treat: `t${i}` }, today)
    }
    expect(state.treats).toEqual([])
    expect(state.creatures[0]!.xp).toBe(start + DAILY_CAPS.friends)
  })

  it('[CAD-01] le porteur de la friandise arrive jusque chez l’ami, et rien d’autre', () => {
    const courier = visitorOf(hatched().creatures[0]!)
    expect(parseGift({ kind: 'treat', courier })).toEqual({ kind: 'treat', courier })
    expect(parseGift({ kind: 'treat', courier: { species: 'licorne' } })).toEqual({ kind: 'treat' })
  })

  it('[CAD-06] un œuf reçu garde son espèce', () => {
    const gift = { kind: 'egg', species: 'dragon', variant: 'epic' } as const
    const after = applyAction(hatched(), { kind: 'open', parcel: parcel(gift) }, today)
    expect(after.creatures[1]).toMatchObject({ species: 'dragon', variant: 'epic', xp: 0 })
  })

  it('[CAD-04] une créature va prendre l’objet au carton avant de l’emporter', () => {
    const [box, edge] = [() => 10, () => -144]
    const steps = sendingRun(box, edge, 'objet.png')
    expect(steps.map((s) => [s.to, s.carry])).toEqual([
      [box, undefined],
      [edge, 'objet.png'],
      [box, undefined],
    ])
  })

  it('[CAD-04] un objet change de maison', () => {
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
