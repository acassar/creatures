import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { itemBook } from '../src/core/book'
import { visitorCreature, visitorOf } from '../src/core/friends'
import { fusable, fuse } from '../src/core/fusion'
import { newGame, startGame, update } from '../src/core/game'
import { give } from '../src/core/gifts'
import {
  ACCESSORIES,
  OBJECTS,
  addItem,
  isSpecial,
  itemRarity,
  precious,
  wear,
  worn,
  type ItemId,
} from '../src/core/items'
import { raise } from '../src/core/merge'
import { PLACES, comeBack, leave } from '../src/core/outings'
import { STAGE_XP } from '../src/core/rules'
import { DEFAULT_SETTINGS, parseSave } from '../src/core/save'
import type { GameState } from '../src/core/types'

const TODAY = '2026-12-29'
const HOUR = 3_600_000
const hatched = () =>
  update(startGame(newGame(TODAY), () => 0), 1, (c) => ({ ...c, xp: STAGE_XP.child }))
const first = (s: GameState) => s.creatures[0]!
const have = (id: ItemId, n = 1, state = hatched()) => addItem(state, id, n)
const rolls = (...values: number[]) => () => values.shift() ?? 0
const reload = (state: object) =>
  parseSave(JSON.stringify({ state, settings: DEFAULT_SETTINGS }), TODAY)!.state

describe('objets et cosmétiques', () => {
  it('[OBJ-04] compte 27 cosmétiques et 21 objets, chacun avec sa rareté', () => {
    expect(Object.keys(ACCESSORIES)).toHaveLength(27)
    expect(Object.keys(OBJECTS)).toHaveLength(21)
    expect(Object.values(PLACES).map((p) => p.souvenirs.map(itemRarity))).toEqual(
      Array(3).fill(['common', 'common', 'rare']),
    )
    expect(Object.values(PLACES).map((p) => [itemRarity(p.reward), isSpecial(p.reward)])).toEqual(
      Array(3).fill(['epic', true]),
    )
  })

  it('[OBJ-02] porte un cosmétique par emplacement', () => {
    let state = hatched()
    for (const id of ['crown', 'glasses', 'scarf', 'wings'] as const) state = wear(addItem(state, id), 1, id)
    expect(worn(first(state).outfit)).toEqual(['crown', 'glasses', 'scarf', 'wings'])
    expect(state.items).toEqual({})
    expect(worn(visitorCreature(-1, visitorOf(first(state)))!.outfit)).toHaveLength(4)
    expect(worn(first(reload(state)).outfit)).toHaveLength(4)
  })

  it("[OBJ-02] [OBJ-06] reprend l'accessoire et les carnets d'une sauvegarde d'avant", () => {
    const old: any = hatched()
    delete old.creatures[0].outfit
    delete old.seen
    old.creatures[0].wearing = 'cap'
    old.items = { shell: 1 }
    const state = reload(old)
    expect(first(state).outfit).toEqual({ head: 'cap' })
    expect(state.seen).toEqual(['shell', 'cap'])
  })

  it('[OBJ-01] rapporte le souvenir rare du lieu une fois sur dix', () => {
    const found = (roll: number) => comeBack(leave(hatched(), 1, 'garden', 0), HOUR, rolls(0.9, roll)).found!.item
    expect([found(0), found(0.5), found(0.95)]).toEqual(['clover', 'feather', 'marble'])
  })

  it('[OBJ-05] le trio réuni, la sortie suivante rapporte aussi le cosmétique, une seule fois', () => {
    let state = have('clover', 1, have('feather', 1, have('marble')))
    // Donnés ou fusionnés depuis, ils comptent toujours.
    state = addItem(state, 'marble', -1)
    const back = comeBack(leave(state, 1, 'garden', 0), HOUR, () => 0.99)
    expect(back.items.straw).toBe(1)
    expect(back.found).toMatchObject({ also: 'straw' })
    expect(back.trios).toEqual(['garden'])
    const again = comeBack(leave(back, 1, 'garden', HOUR), 2 * HOUR, () => 0.99)
    expect(again.items.straw).toBe(1)
    expect(again.found).not.toHaveProperty('also')
    expect(reload(again).trios).toEqual(['garden'])
  })

  it("[OBJ-05] pas de trio au retour qui apporte le troisième souvenir", () => {
    const state = have('clover', 1, have('feather'))
    const back = comeBack(leave(state, 1, 'garden', 0), HOUR, () => 0.99)
    expect(back.items).toMatchObject({ marble: 1 })
    expect(back.items.straw).toBeUndefined()
  })

  it('[OBJ-06] un carnet garde ce qui a été donné ou fusionné', () => {
    const state = give(have('cap'), { kind: 'item', item: 'cap' })
    const found = itemBook(state, 'cosmetics').flatMap((s) => s.entries).filter((e) => e.found)
    expect(found.map((e) => e.id)).toEqual(['cap'])
    expect(itemBook(state, 'objects').flatMap((s) => s.entries)).toHaveLength(21)
    // Deux copies réunies ne perdent rien des carnets.
    expect(raise(hatched(), state).seen).toContain('cap')
  })
})

describe('fusion', () => {
  it('[FUS-01] demande trois objets identiques, ni cosmétique ni légendaire', () => {
    for (const state of [have('clover', 2), have('cap', 3), have('lamp', 3)]) {
      const id = Object.keys(state.items)[0] as ItemId
      expect(fuse(state, id)).toBe(state)
    }
    const action = parseAction({ kind: 'fuse', item: 'clover' })!
    const after = applyAction(have('clover', 4), action, TODAY)
    expect(after.items.clover).toBe(1)
    expect(after.fused).toBeTruthy()
    expect(after.trades).toBe(1)
    expect(parseAction({ kind: 'fuse', item: 'cap' })).toBeNull()
  })

  it('[FUS-02] [FUS-03] tire la rareté selon le lieu, puis cosmétique ou objet', () => {
    const got = (id: ItemId, ...r: number[]) => fuse(have(id, 3), id, 0, rolls(...r)).fused!.item
    expect(itemRarity(got('clover', 0.89, 0))).toBe('rare')
    expect(itemRarity(got('clover', 0.91, 0))).toBe('epic')
    expect(itemRarity(got('shell', 0.97, 0))).toBe('legendary')
    expect(got('clover', 0, 0, 0)).toBe('bobble')
    expect(got('clover', 0, 0.7, 0)).toBe('spintop')
    // Jamais plus bas que l'objet fusionné, ni le même.
    expect(itemRarity(got('marble', 0.5, 0, 0))).toBe('epic')
    expect(got('snowglobe', 0, 0.7, 0)).toBe('musicbox')
  })

  it('[FUS-03] des objets rares rendent parfois le cosmétique d’un trio débloqué', () => {
    const state = { ...have('marble', 3), trios: ['garden' as const] }
    expect(fuse(state, 'marble', 0, rolls(0.04, 0)).fused!.item).toBe('straw')
    expect(isSpecial(fuse(state, 'marble', 0, rolls(0.06, 0, 0, 0)).fused!.item)).toBe(false)
  })
})

describe('dons', () => {
  it('[CAD-08] confirme le dernier exemplaire et les grandes raretés', () => {
    expect(precious(have('cap'), 'cap')).toBe(true)
    expect(precious(have('cap', 2), 'cap')).toBe(false)
    expect(precious(have('wings', 5), 'wings')).toBe(true)
    // Celui qu'on porte compte comme un exemplaire.
    expect(precious(wear(have('cap', 2), 1, 'cap'), 'cap')).toBe(false)
  })
})

describe('fusion et envoi en attente', () => {
  it('[FUS-01] ne compte pas l’exemplaire d’un envoi resté sans réponse', () => {
    const state = have('clover', 3)
    expect(fusable(state, 'clover', null)).toBe(true)
    expect(fusable(state, 'clover', 'clover')).toBe(false)
    expect(fusable(addItem(state, 'clover'), 'clover', 'clover')).toBe(true)
  })
})
