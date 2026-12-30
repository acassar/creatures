import { describe, expect, it } from 'vitest'
import {
  addEgg,
  care,
  meet,
  mergeActivity,
  mood,
  newGame,
  requests,
  cleanCode,
  drain,
  friendRefusal,
  setFriend,
  setShown,
  shownCount,
  startGame,
  success,
  tick,
  update,
} from '../src/core/game'
import {
  EGG_EVERY_XP,
  STAGE_XP,
  drawSpecies,
  drawVariant,
  stageFor,
  visibleAptitudes,
} from '../src/core/rules'
import { SPECIES } from '../src/core/species'
import type { Activity, Creature, Demand, GameState } from '../src/core/types'

const today = '2026-12-28'
const active: Activity = { idleSeconds: 0, category: 'other', music: false }
const idle: Activity = { ...active, idleSeconds: 600 }
const zero = () => 0

function run(
  state: GameState,
  activity: Activity,
  seconds: number,
  demand: Demand = 'normal',
  step = 60,
) {
  for (let t = 0; t < seconds; t += step) {
    state = drain(state, state.drainedAt + step * 1000, demand)
    state = tick(state, activity, { seconds: step, today, random: zero })
  }
  return state
}
const started = () => ({ ...startGame(newGame(today), zero), drainedAt: 1 })
const set = (s: GameState, patch: Partial<Creature>) => update(s, 1, (c) => ({ ...c, ...patch }))
const baby = () => set(started(), { xp: STAGE_XP.baby })
const first = (s: GameState) => s.creatures[0]!

describe('XP', () => {
  it('donne 1 XP par minute active et fait éclore après une heure', () => {
    const s = run(started(), active, 3600)
    expect(first(s).xp).toBeCloseTo(60)
    expect(stageFor(first(s).xp + 1e-6)).toBe('baby')
  })
  it('plafonne à 240 XP par jour puis repart le lendemain', () => {
    const s = run(started(), active, 8 * 3600)
    expect(first(s).xp).toBeCloseTo(240)
    const t = tick(s, active, { seconds: 60, today: '2026-12-29' })
    expect(first(t).xp).toBeCloseTo(241)
  })
  it('ne donne rien quand on est absent, sauf avec un jeu au premier plan', () => {
    expect(first(run(started(), idle, 3600)).xp).toBe(0)
    expect(first(run(started(), { ...idle, category: 'game' }, 3600)).xp).toBeCloseTo(60)
  })
  it('passe par les cinq âges', () => {
    expect([0, 60, 1500, 4000, 9000, 18000].map(stageFor)).toEqual([
      'egg',
      'baby',
      'child',
      'teen',
      'adult',
      'senior',
    ])
  })
})

describe('entretien', () => {
  it.each([
    ['calm', 1],
    ['normal', 3],
    ['demanding', 6],
  ] as const)('%s : environ %i demandes par journée de 8 h', (demand, expected) => {
    let s = baby()
    let count = 0
    // Plusieurs jours pour lisser, en répondant aussitôt.
    for (let minute = 0; minute < 30 * 8 * 60; minute++) {
      s = run(s, active, 60, demand)
      for (const need of requests(first(s))) {
        s = care(s, 1, need, today)
        count++
      }
    }
    expect(Math.abs(count / 30 - expected)).toBeLessThan(0.2)
  })
  it('fait baisser les jauges jusqu’à zéro, même en mon absence', () => {
    expect(first(run(baby(), idle, 24 * 3600)).gauges).toEqual({ hunger: 0, play: 0 })
  })
  it('récompense une demande satisfaite, trois fois par jour au plus', () => {
    let s = baby()
    for (let i = 0; i < 5; i++) {
      s = care(set(s, { gauges: { hunger: 0, play: 100 } }), 1, 'hunger', today)
    }
    expect(first(s).xp).toBe(STAGE_XP.baby + 30)
  })
  it('ne récompense pas un soin non réclamé', () => {
    expect(first(care(baby(), 1, 'play', today)).xp).toBe(STAGE_XP.baby)
  })
})

describe('humeurs', () => {
  it('passe de la demande à la colère si on l’ignore, et se réconcilie', () => {
    let s = set(baby(), { gauges: { hunger: 10, play: 100 } })
    const seen = []
    for (const minutes of [1, 15, 15, 30]) {
      s = run(s, active, minutes * 60)
      seen.push(mood(first(s), s.away))
    }
    expect(seen).toEqual(['request', 'bored', 'sulk', 'angry'])
    s = care(s, 1, 'hunger', today)
    expect(mood(first(s), s.away)).toBe('happy')
  })
  it('dort quand on s’absente et fait la fête au retour', () => {
    const asleep = run(baby(), idle, 60)
    expect(mood(first(asleep), asleep.away)).toBe('sleep')
    const back = tick(asleep, active, { seconds: 1, today })
    expect(mood(first(back), back.away)).toBe('celebrate')
  })
})

describe('œufs et compagnons', () => {
  it('commence par un seul œuf tiré au sort, toutes raretés comprises', () => {
    const rare = startGame(newGame(today), () => 0.99)
    expect(rare.creatures).toMatchObject([{ species: 'dragon', variant: 'legendary', xp: 0, shown: true }])
    expect(first(startGame(newGame(today), zero)).species).toBe('elephant')
    expect(startGame(rare, zero)).toBe(rare)
  })
  it('donne un œuf à chaque palier, dix créatures au plus', () => {
    let s = set({ ...started(), playerXp: EGG_EVERY_XP - 1 }, { xp: 100 })
    s = run(s, active, 60)
    expect(s.creatures).toHaveLength(2)
    for (let i = 0; i < 20; i++) s = addEgg(s)
    expect(s.creatures).toHaveLength(10)
    expect(shownCount(s)).toBe(3)
    expect(new Set(s.creatures.map((c) => c.id)).size).toBe(10)
  })
  it('fige celles qui se reposent et en garde au moins une', () => {
    let s = addEgg(started(), zero)
    s = setShown(s, 2, false)
    expect(run(s, active, 600).creatures[1]!.xp).toBe(0)
    expect(setShown(s, 1, false)).toBe(s)
  })
  it('tire les raretés selon les chances annoncées', () => {
    const variants: Record<string, number> = {}
    const species: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) {
      const v = drawVariant(i / 1000)
      variants[v] = (variants[v] ?? 0) + 1
      // Le chien déjà obtenu : l'espèce suit les mêmes chances que la couleur.
      const r = SPECIES[drawSpecies(i / 1000, 0.99, ['dog'])].rarity
      species[r] = (species[r] ?? 0) + 1
    }
    const odds = { common: 600, rare: 250, epic: 120, legendary: 30 }
    expect(variants).toEqual(odds)
    expect(species).toEqual(odds)
  })
})

describe('aptitudes et réussites', () => {
  it('compte les minutes par aptitude, musique comprise', () => {
    const s = run(started(), { idleSeconds: 0, category: 'code', music: true }, 600)
    expect(first(s).aptitudes).toEqual({ code: 10, game: 0, creative: 0, music: 10 })
  })
  it('montre les aptitudes qui pèsent assez, mélangées', () => {
    const aptitudes = { code: 2000, game: 900, creative: 310, music: 100 }
    expect(visibleAptitudes(first(set(started(), { aptitudes })))).toEqual(['code', 'game'])
  })
  it('récompense une réussite, cinq fois par jour au plus', () => {
    let s = baby()
    for (let i = 0; i < 8; i++) s = success(s, today)
    expect(first(s).xp).toBe(STAGE_XP.baby + 75)
    expect(first(s).aptitudes.code).toBe(75)
  })
  it("retient l'appareil actif quand l'autre est inactif", () => {
    const code: Activity = { idleSeconds: 3, category: 'code', music: false }
    expect(mergeActivity(idle, [code])).toEqual(code)
    expect(mergeActivity(active, [code])).toEqual(code)
    expect(mergeActivity(idle, [idle])).toEqual(idle)
  })
})

describe('amis', () => {
  const code = '0123456789ab'
  it('une rencontre par jour et par ami, seulement avec un ami ajouté', () => {
    expect(meet(baby(), code, today)).toEqual(baby())
    const once = meet(setFriend(baby(), code, true), code, today)
    expect(first(once).xp).toBe(STAGE_XP.baby + 20)
    expect(meet(once, code, today)).toBe(once)
    expect(first(meet(once, code, '2026-12-29')).xp).toBe(STAGE_XP.baby + 40)
  })
  it('une rencontre compte une fois pour le prochain œuf', () => {
    const near = { ...setFriend(baby(), code, true), playerXp: EGG_EVERY_XP - 1 }
    const once = meet(near, code, today)
    expect(once.playerXp).toBe(EGG_EVERY_XP + 19)
    expect(once.creatures).toHaveLength(2)
    expect(meet(once, code, today).playerXp).toBe(once.playerXp)
  })
  it('refuse un code mal formé', () => {
    expect(setFriend(baby(), 'bonjour', true).friends).toEqual([])
  })
})

describe('ajout d’un ami', () => {
  const own = '0123456789ab'
  const code = 'abcdefabcdef'
  const refusal = (input: string, friends: string[] = []) => friendRefusal(friends, own, cleanCode(input))

  it('nettoie les espaces et les majuscules', () => {
    for (const input of [` ${code}`, `${code} `, `  ${code}\n`, 'abcd efab cdef', code.toUpperCase()]) {
      expect(cleanCode(input)).toBe(code)
      expect(refusal(input)).toBeNull()
    }
  })

  it('explique chaque refus', () => {
    expect(refusal(code.slice(1))).toBe('invalid')
    expect(refusal(`${code}a`)).toBe('invalid')
    expect(refusal('abcdefabcdeg')).toBe('invalid')
    expect(refusal(` ${own.toUpperCase()}`)).toBe('own')
    expect(refusal(code.toUpperCase(), [code])).toBe('duplicate')
  })

  it('refuse le 21e ami', () => {
    const friends = Array.from({ length: 20 }, (_, i) => i.toString(16).padStart(12, '0'))
    expect(refusal(code, friends.slice(1))).toBeNull()
    expect(refusal(code, friends)).toBe('full')
    expect(refusal(friends[3]!, friends)).toBe('duplicate')
  })
})
