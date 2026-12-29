import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { profileOf, visitorCreature } from '../src/core/friends'
import { care, meet, newGame, setFriend, startGame, tick, update } from '../src/core/game'
import { addItem, wear } from '../src/core/items'
import { PLACES, comeBack, leave, recall } from '../src/core/outings'
import { live, nextRequest } from '../src/core/solo'
import { summarize } from '../server/src/summary'
import { STAGE_XP } from '../src/core/rules'
import { DEFAULT_SETTINGS, parseSave } from '../src/core/save'

const TODAY = '2026-12-29'
const HOUR = 3_600_000
const hatched = () =>
  update(startGame(newGame(TODAY), () => 0), 1, (c) => ({ ...c, xp: STAGE_XP.child }))
const only = (s: ReturnType<typeof hatched>) => s.creatures[0]!

describe('sorties', () => {
  it("revient à l'heure avec un objet, pas avant", () => {
    const out = leave(hatched(), 1, 'forest', 0)
    expect(only(out).outing).toEqual({ place: 'forest', until: 3 * HOUR })
    expect(comeBack(out, 3 * HOUR - 1)).toBe(out)
    const back = comeBack(out, 3 * HOUR, () => 0)
    expect(only(back).outing).toBeNull()
    expect(back.items).toEqual({ flower: 1 })
    expect(back.found).toEqual({ id: 1, item: 'flower', at: 3 * HOUR })
  })

  it('rapporte un souvenir quand les accessoires sont déjà là', () => {
    let state = hatched()
    for (const a of PLACES.garden.accessories) state = addItem(state, a)
    const back = comeBack(leave(state, 1, 'garden', 0), HOUR, () => 0)
    expect(back.items.clover).toBe(1)
  })

  it("un œuf ne part pas, et rappelée elle n'a rien", () => {
    const egg = startGame(newGame(TODAY), () => 0)
    expect(leave(egg, 1, 'garden', 0)).toBe(egg)
    const back = recall(leave(hatched(), 1, 'garden', 0), 1)
    expect(only(back).outing).toBeNull()
    expect(back.items).toEqual({})
  })

  it('dehors, ses jauges ne bougent pas et on ne la soigne pas', () => {
    const out = leave(hatched(), 1, 'beach', 0)
    const later = tick(out, { idleSeconds: 0, category: 'code', music: false }, {
      seconds: 3600,
      today: TODAY,
      demand: 'demanding',
    })
    expect(only(later).gauges).toEqual(only(out).gauges)
    expect(only(later).xp).toBeGreaterThan(only(out).xp)
    expect(care(out, 1, 'hunger', TODAY)).toBe(out)
    expect(profileOf(out).creatures).toEqual([])
  })
})

describe('sorties sans PC', () => {
  const start = 1_000_000_000_000
  const solo = () => ({ ...leave(hatched(), 1, 'garden', start), seenAt: start, visitAt: start })

  it('les jauges baissent à partir du retour', () => {
    const during = live(solo(), start + HOUR, TODAY, 'normal')
    expect(only(during).gauges).toEqual({ hunger: 100, play: 100 })
    const after = live(solo(), start + 25 * HOUR, TODAY, 'normal')
    expect(only(after).gauges.hunger).toBeLessThan(30)
  })

  it('la prochaine demande se compte après le retour', () => {
    const next = nextRequest(solo(), 'normal', start)!
    expect(next.at).toBeGreaterThan(start + 5 * HOUR)
    const data = JSON.stringify({ state: { ...solo(), nextRequest: next } })
    expect(summarize(data, start)!.need).toBeNull()
    expect(summarize(data, next.at)!.need).toBe(next.need)
  })

  it('toutes dehors, la rencontre du jour reste à faire', () => {
    const out = setFriend(solo(), 'abcdefabcdef', true)
    expect(meet(out, 'abcdefabcdef', TODAY)).toBe(out)
  })
})

describe('accessoires', () => {
  it("passe de l'inventaire à la créature et retour", () => {
    const state = addItem(addItem(hatched(), 'cap'), 'bow')
    const capped = wear(state, 1, 'cap')
    expect(capped.items).toEqual({ bow: 1 })
    const bowed = wear(capped, 1, 'bow')
    expect(only(bowed).wearing).toBe('bow')
    expect(bowed.items).toEqual({ cap: 1 })
    expect(wear(bowed, 1, 'crown')).toBe(bowed)
    expect(wear(bowed, 1, null).items).toEqual({ cap: 1, bow: 1 })
  })

  it('se sauvegarde, se voit chez les amis et se transmet', () => {
    let state = wear(addItem(addItem(hatched(), 'cap'), 'shell'), 1, 'cap')
    state = leave(state, 1, 'garden', 0)
    const save = parseSave(JSON.stringify({ state, settings: DEFAULT_SETTINGS }), TODAY)!
    expect(save.state.items).toEqual({ shell: 1 })
    expect(only(save.state).wearing).toBe('cap')
    expect(only(save.state).outing).toEqual({ place: 'garden', until: HOUR })
    const [visitor] = profileOf(recall(state, 1)).creatures
    expect(visitorCreature(-1, visitor!)!.wearing).toBe('cap')
    const action = parseAction({ kind: 'wear', id: 1, accessory: null })!
    expect(only(applyAction(state, action, TODAY)).wearing).toBeNull()
    expect(parseAction({ kind: 'outing', id: 1, place: 'lune' })).toBeNull()
  })
})
