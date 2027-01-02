import { packState, unpackState } from '../src/core/actions'
import { raise } from '../src/core/merge'
import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { profileOf, visitorCreature } from '../src/core/friends'
import { addEgg, care, drain, meet, newGame, setFriend, startGame, tick, update } from '../src/core/game'
import { addItem, wear } from '../src/core/items'
import { PLACES, comeBack, leave, recall } from '../src/core/outings'
import { nextRequest } from '../src/core/solo'
import { STAGE_XP } from '../src/core/rules'
import { DEFAULT_SETTINGS, parseSave } from '../src/core/save'

const TODAY = '2026-12-29'
const HOUR = 3_600_000
const hatched = () =>
  update(startGame(newGame(TODAY), () => 0), 1, (c) => ({ ...c, xp: STAGE_XP.child }))
const only = (s: ReturnType<typeof hatched>) => s.creatures[0]!

describe('sorties', () => {
  it("[SORT-01] [SORT-05] revient à l'heure avec un objet, pas avant", () => {
    const out = leave(hatched(), 1, 'forest', 0)
    expect(only(out).outing).toEqual({ place: 'forest', until: 3 * HOUR })
    expect(comeBack(out, 3 * HOUR - 1)).toBe(out)
    const back = comeBack(out, 3 * HOUR, () => 0)
    expect(only(back).outing).toBeNull()
    expect(back.items).toEqual({ flower: 1 })
    expect(back.found).toEqual({ id: 1, item: 'flower', at: 3 * HOUR })
  })

  it("[SORT-05] l'annonce ouverte sur un appareil ne se montre plus sur les autres", () => {
    const back = comeBack(leave(hatched(), 1, 'garden', 0), HOUR, () => 0.99)
    const action = parseAction({ kind: 'found', at: HOUR })!
    const seen = applyAction(back, action, TODAY)
    expect(seen.found).toMatchObject({ seen: true })
    // Gardé à la sauvegarde, et reçu tel quel par les autres appareils.
    expect(unpackState(packState(seen), TODAY)!.found).toMatchObject({ seen: true })
    // Une copie qui ne le sait pas encore ne la fait pas revenir.
    expect(raise(back, seen).found).toMatchObject({ seen: true })
    expect(raise(seen, back).found).toMatchObject({ seen: true })
    // Un retour plus récent s'annonce, lui.
    const next = comeBack(leave(seen, 1, 'garden', HOUR), 2 * HOUR, () => 0.99)
    expect(next.found).not.toHaveProperty('seen')
    expect(applyAction(next, action, TODAY).found).not.toHaveProperty('seen')
  })

  it('[OBJ-01] rapporte un souvenir quand les accessoires sont déjà là', () => {
    let state = hatched()
    for (const a of PLACES.garden.accessories) state = addItem(state, a)
    const back = comeBack(leave(state, 1, 'garden', 0), HOUR, () => 0)
    expect(back.items.clover).toBe(1)
  })

  it("[SORT-02] [SORT-04] un œuf ne part pas, et rappelée elle n'a rien", () => {
    const egg = startGame(newGame(TODAY), () => 0)
    expect(leave(egg, 1, 'garden', 0)).toBe(egg)
    const back = recall(leave(hatched(), 1, 'garden', 0), 1)
    expect(only(back).outing).toBeNull()
    expect(back.items).toEqual({})
  })

  it('[SORT-02] une seule créature dehors à la fois', () => {
    let state = addEgg(hatched(), () => 0, 'common')
    state = update(state, 2, (c) => ({ ...c, xp: STAGE_XP.baby }))
    const out = leave(state, 1, 'garden', 0)
    expect(leave(out, 2, 'beach', 0)).toBe(out)
    const back = comeBack(out, HOUR, () => 0.99)
    expect(leave(back, 2, 'beach', HOUR).creatures[1]!.outing).toBeTruthy()
  })

  it('[SORT-03] [SOIN-04] dehors, ses jauges baissent et on ne la soigne pas', () => {
    const out = leave(hatched(), 1, 'beach', 0)
    const worked = tick(out, { idleSeconds: 0, category: 'code', music: false }, {
      seconds: 3600,
      today: TODAY,
    })
    // Dehors elle grandit quand même, de l'XP automatique.
    const later = drain({ ...worked, drainedAt: 1 }, 1 + HOUR, 'normal')
    // Le temps actif seul ne les touche pas : elles baissent avec le temps réel.
    expect(only(worked).gauges).toEqual(only(out).gauges)
    expect(only(later).gauges.hunger).toBeLessThan(only(out).gauges.hunger)
    expect(only(later).gauges.play).toBeLessThan(only(out).gauges.play)
    expect(only(later).xp).toBeGreaterThan(only(out).xp)
    expect(care(out, 1, 'hunger', TODAY)).toBe(out)
    expect(profileOf(out).creatures).toEqual([])
  })
})

describe('sorties sans PC', () => {
  const start = 1_000_000_000_000
  const solo = () => ({ ...leave(hatched(), 1, 'garden', start), drainedAt: start })

  it('[SOIN-04] les jauges baissent dehors, pas au repos', () => {
    let state = addEgg(solo(), () => 0, 'common')
    state = update(state, 2, (c) => ({ ...c, xp: STAGE_XP.baby, shown: false }))
    const during = drain(state, start + HOUR, 'normal')
    expect(only(during).gauges.hunger).toBeLessThan(100)
    expect(during.creatures[1]!.gauges).toEqual({ hunger: 100, play: 100 })
  })

  it('[SOIN-04] dehors, elle ne boude pas', () => {
    const hungry = update(solo(), 1, (c) => ({ ...c, gauges: { hunger: 5, play: 5 } }))
    const worked = tick(hungry, { idleSeconds: 0, category: 'code', music: false }, {
      seconds: 7200,
      today: TODAY,
    })
    expect(only(worked).ignoredSeconds).toBe(0)
  })

  it('[SOIN-04] rentrée affamée, elle est annoncée même si une autre est restée', () => {
    let state = addEgg(solo(), () => 0, 'common')
    state = update(state, 2, (c) => ({ ...c, xp: STAGE_XP.baby, shown: true }))
    state = update(state, 1, (c) => ({ ...c, gauges: { hunger: 32, play: 100 } }))
    expect(nextRequest(state, 'normal', start)).toEqual({ id: 1, need: 'hunger', at: start + HOUR })
  })

  it('[SOIN-04] la prochaine demande se compte après le retour', () => {
    const next = nextRequest(solo(), 'normal', start)!
    expect(next.at).toBeGreaterThan(start + 4 * HOUR)
    // Passée sous le seuil dehors, elle réclame dès son retour.
    const hungry = update(solo(), 1, (c) => ({ ...c, gauges: { hunger: 5, play: 100 } }))
    expect(nextRequest(hungry, 'normal', start)!.at).toBe(start + HOUR)
  })

  it('toutes dehors, la rencontre du jour reste à faire', () => {
    const out = setFriend(solo(), 'abcdefabcdef', true)
    expect(meet(out, 'abcdefabcdef', TODAY)).toBe(out)
  })
})

describe('accessoires', () => {
  it("[OBJ-02] passe de l'inventaire à la créature et retour", () => {
    const state = addItem(addItem(hatched(), 'cap'), 'bow')
    const capped = wear(state, 1, 'cap')
    expect(capped.items).toEqual({ bow: 1 })
    const bowed = wear(capped, 1, 'bow')
    expect(only(bowed).outfit).toEqual({ head: 'bow' })
    expect(bowed.items).toEqual({ cap: 1 })
    expect(wear(bowed, 1, 'crown')).toBe(bowed)
    expect(wear(bowed, 1, null, 'head').items).toEqual({ cap: 1, bow: 1 })
  })

  it('se sauvegarde, se voit chez les amis et se transmet', () => {
    let state = wear(addItem(addItem(hatched(), 'cap'), 'shell'), 1, 'cap')
    state = leave(state, 1, 'garden', 0)
    const save = parseSave(JSON.stringify({ state, settings: DEFAULT_SETTINGS }), TODAY)!
    expect(save.state.items).toEqual({ shell: 1 })
    expect(only(save.state).outfit).toEqual({ head: 'cap' })
    expect(only(save.state).outing).toEqual({ place: 'garden', until: HOUR })
    const [visitor] = profileOf(recall(state, 1)).creatures
    expect(visitorCreature(-1, visitor!)!.outfit).toEqual({ head: 'cap' })
    const action = parseAction({ kind: 'wear', id: 1, accessory: null, slot: 'head' })!
    expect(only(applyAction(state, action, TODAY)).outfit).toEqual({})
    expect(parseAction({ kind: 'outing', id: 1, place: 'lune' })).toBeNull()
  })
})

describe('XP et œufs des sorties', () => {
  const now = 1_000_000_000_000
  const out = (place: 'garden' | 'forest' | 'beach') => leave(hatched(), 1, place, 0)

  it('[SORT-01] [XP-02] rapporte de l’XP au retour, selon la longueur, jusqu’à 40 par jour', () => {
    let state = comeBack(out('forest'), now, () => 0.9)
    expect(state.playerXp).toBe(20)
    state = comeBack(leave(state, 1, 'beach', 0), now, () => 0.9)
    expect(state.playerXp).toBe(40)
  })

  it('[OEUF-05] rapporte rarement un œuf, un par semaine au plus', () => {
    expect(comeBack(out('garden'), now, () => 0.006).creatures).toHaveLength(1)
    const lucky = comeBack(out('beach'), now, () => 0.006)
    expect(lucky.creatures).toHaveLength(2)
    expect(lucky.found).toMatchObject({ egg: true })
    const again = comeBack(leave(lucky, 1, 'beach', 0), now + 6 * 86_400_000, () => 0.006)
    expect(again.creatures).toHaveLength(2)
    const nextWeek = comeBack(leave(again, 1, 'beach', 0), now + 7 * 86_400_000, () => 0.006)
    expect(nextWeek.creatures).toHaveLength(3)
    expect(parseSave(JSON.stringify({ state: nextWeek }), TODAY)!.state.outingEggAt).toBe(now + 7 * 86_400_000)
  })
})

it('[SORT-06] une case « ? » annonce un lieu à venir, sans se toucher', () => {
  const source = Object.values(
    import.meta.glob<string>('../src/ui/OutingSection.vue', { query: '?raw', import: 'default', eager: true }),
  )[0]!
  expect(source).toContain("<button disabled>?<small>{{ t('Bientôt', 'Soon', 'Bald') }}</small></button>")
})
