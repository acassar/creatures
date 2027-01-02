import { describe, expect, it } from 'vitest'
import {
  addEgg,
  care,
  meet,
  mergeActivity,
  mood,
  newGame,
  playToy,
  requests,
  reward,
  cleanCode,
  drain,
  friendRefusal,
  setFriend,
  setShown,
  shownCount,
  startGame,
  tick,
  update,
} from '../src/core/game'
import { parseAction } from '../src/core/actions'
import {
  EGG_EVERY_XP,
  STAGE_XP,
  drawRarity,
  drawSpecies,
  drawVariant,
  stageFor,
  visibleAptitudes,
} from '../src/core/rules'
import { parseSave } from '../src/core/save'
import { asleep } from '../src/core/sleep'
import { nextRequest } from '../src/core/solo'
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
  const DAY = 24 * 3_600_000
  const later = (s: GameState, ms: number) => drain(s, s.drainedAt + ms, 'normal', zero)
  it('[XP-01] arrive toute seule, application fermée : 100 par jour', () => {
    const s = later(baby(), 3 * DAY)
    expect(first(s).xp).toBeCloseTo(STAGE_XP.baby + 300)
    expect(s.playerXp).toBeCloseTo(300)
    expect(s.autoXp).toBeCloseTo(300)
  })
  it("[XP-03] ne dépend pas de l'activité au PC", () => {
    expect(first(run(baby(), active, 3600)).xp).toBeCloseTo(first(run(baby(), idle, 3600)).xp)
    expect(first(tick(baby(), active, { seconds: 3600, today })).xp).toBe(STAGE_XP.baby)
  })
  it('[OEUF-03] donne le premier œuf en une minute, les suivants en une heure', () => {
    expect(stageFor(first(later(started(), 59_000)).xp)).toBe('egg')
    expect(stageFor(first(later(started(), 60_000)).xp)).toBe('baby')
    const two = addEgg(baby(), zero)
    expect(stageFor(later(two, 59 * 60_000).creatures[1]!.xp)).toBe('egg')
    const hatched = later(two, 60 * 60_000)
    expect(stageFor(hatched.creatures[1]!.xp)).toBe('baby')
    // L'éclosion ne compte pas pour l'œuf suivant : seule l'XP automatique avance.
    expect(hatched.playerXp).toBeCloseTo(100 / 24)
  })
  it('[OEUF-02] un œuf tous les 12 jours sans rien faire', () => {
    expect(later(baby(), 11 * DAY).creatures).toHaveLength(1)
    expect(later(baby(), 12 * DAY).creatures).toHaveLength(2)
  })
  it('[XP-01] rien ne grandit avant le premier œuf', () => {
    const s = later({ ...newGame(today), drainedAt: 1 }, 30 * DAY)
    expect(s.playerXp).toBe(0)
    expect(s.drainedAt).toBe(1 + 30 * DAY)
  })
  it('[XP-02] plafonne chaque source, 140 en tout par jour', () => {
    let s = baby()
    for (const source of ['care', 'outings', 'friends'] as const) {
      for (let i = 0; i < 10; i++) s = reward(s, source, 25, today, zero)
    }
    expect(s.day.xp).toEqual({ care: 60, outings: 40, friends: 40 })
    expect(s.playerXp).toBe(140)
    expect(first(s).xp).toBe(STAGE_XP.baby + 140)
    expect(reward(s, 'care', 20, '2026-12-29').playerXp).toBe(160)
  })
})

describe('âges', () => {
  it('[XP-05] passe par les cinq âges', () => {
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
    ['calm', 2],
    ['normal', 6],
    ['demanding', 11],
  ] as const)('[SOIN-02] [SOIN-08] %s : environ %i demandes par jour', (demand, expected) => {
    // Depuis une vraie date à minuit : les nuits comptent.
    let s = { ...baby(), drainedAt: new Date(2026, 11, 28).getTime() }
    let count = 0
    // Plusieurs jours pour lisser, en répondant dès qu'elle est réveillée.
    for (let minute = 0; minute < 30 * 24 * 60; minute++) {
      s = run(s, active, 60, demand)
      if (asleep(first(s), s.drainedAt)) continue
      for (const need of requests(first(s))) {
        s = care(s, 1, need, today, zero, s.drainedAt)
        count++
      }
    }
    expect(Math.abs(count / 30 - expected)).toBeLessThan(0.4)
  })
  it('[SOIN-01] fait baisser les jauges jusqu’à zéro, même en mon absence', () => {
    expect(first(run(baby(), idle, 24 * 3600)).gauges).toEqual({ hunger: 0, play: 0 })
  })
  it('[SOIN-06] [XP-02] récompense tout soin selon la quantité remplie, 60 XP par jour au plus', () => {
    const fed = (hunger: number, s = baby()) => care(set(s, { gauges: { hunger, play: 100 } }), 1, 'hunger', today)
    expect(fed(0).playerXp).toBe(33)
    // Sans seuil : même une créature qui ne réclame pas rapporte un peu.
    expect(fed(70).playerXp).toBe(10)
    expect(fed(98).playerXp).toBe(0)
    const capped = fed(0, fed(0, fed(0)))
    expect(first(capped).xp).toBe(STAGE_XP.baby + 60)
    expect(capped.playerXp).toBe(60)
  })
})

describe('la nuit', () => {
  const at = (hour: number, minute = 0) => new Date(2026, 11, 28, hour, minute).getTime()
  const full = (hour: number) => ({ ...baby(), drainedAt: at(hour) })
  const lost = (s: GameState, ms: number) => 100 - first(drain(s, s.drainedAt + ms, 'normal', zero)).gauges.hunger
  const HOUR = 3_600_000

  it('[SOIN-08] les jauges baissent deux fois moins vite de 22 h à 8 h', () => {
    expect(lost(full(12), HOUR)).toBeCloseTo(2 * lost(full(23), HOUR))
    // À cheval sur 22 h : une heure de jour, une heure de nuit.
    expect(lost(full(21), 2 * HOUR)).toBeCloseTo(1.5 * lost(full(12), HOUR))
  })

  it('[SOIN-09] dort la nuit, se réveille au soin, puis se rendort', () => {
    const now = at(23)
    expect(mood(first(baby()), false, now)).toBe('sleep')
    expect(mood(first(baby()), false, at(12))).toBe('happy')
    const s = care(full(23), 1, 'hunger', today, zero, now)
    expect(mood(first(s), false, now + 60_000)).toBe('happy')
    expect(mood(first(s), false, now + 301_000)).toBe('sleep')
    // Réveillée, ses jauges baissent au rythme du jour.
    expect(lost(s, 300_000)).toBeCloseTo(lost(full(12), 300_000))
  })

  it('[SOIN-09] endormie, elle ne compte pas la demande comme ignorée', () => {
    const hungry = set(full(23), { gauges: { hunger: 10, play: 100 } })
    const later = tick(hungry, active, { seconds: 3600, today, now: at(23) })
    expect(first(later).ignoredSeconds).toBe(0)
  })

  it('[NOTIF-01] prévoit la prochaine demande au rythme de la nuit', () => {
    const s = full(22)
    const next = nextRequest(s, 'normal', at(22))!
    // 4 h 48 de jour pour l'amusement : 9 h 36 de nuit.
    expect(next.at - at(22)).toBeCloseTo(9.6 * HOUR, -3)
  })
})

describe('humeurs', () => {
  it('[HUM-01] [SOIN-05] passe de la demande à la colère si on l’ignore, et se réconcilie', () => {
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
  it('[HUM-03] dort quand on s’absente et fait la fête au retour', () => {
    const asleep = run(baby(), idle, 60)
    expect(mood(first(asleep), asleep.away)).toBe('sleep')
    const back = tick(asleep, active, { seconds: 1, today })
    expect(mood(first(back), back.away)).toBe('celebrate')
  })
})

describe('œufs et compagnons', () => {
  it('[OEUF-01] commence par un seul œuf tiré au sort, toutes raretés comprises', () => {
    const rare = startGame(newGame(today), () => 0.999)
    expect(rare.creatures).toMatchObject([
      { egg: 'legendary', species: 'dragon', variant: 'legendary', xp: 0, shown: true },
    ])
    expect(first(startGame(newGame(today), zero)).species).toBe('elephant')
    expect(startGame(rare, zero)).toBe(rare)
  })
  it('[OEUF-02] [OEUF-06] donne un œuf à chaque palier, sans limite de créatures', () => {
    let s = set({ ...started(), playerXp: EGG_EVERY_XP - 1 }, { xp: 100 })
    s = reward(s, 'care', 20, today)
    expect(s.creatures).toHaveLength(2)
    for (let i = 0; i < 20; i++) s = addEgg(s)
    expect(s.creatures).toHaveLength(22)
    expect(shownCount(s)).toBe(3)
    expect(new Set(s.creatures.map((c) => c.id)).size).toBe(22)
    expect(parseSave(JSON.stringify({ state: s }), today)!.state.creatures).toHaveLength(22)
  })
  it('[AFF-01] fige celles qui se reposent et en garde au moins une', () => {
    let s = addEgg(started(), zero)
    s = setShown(s, 2, false)
    expect(run(s, active, 600).creatures[1]!.xp).toBe(0)
    expect(setShown(s, 1, false)).toBe(s)
  })
  it.each([
    ['common', [700, 220, 70, 10]],
    ['rare', [500, 350, 120, 30]],
    ['epic', [300, 400, 240, 60]],
    ['legendary', [100, 350, 400, 150]],
  ] as const)('un œuf %s tire espèce et couleurs selon ses chances', (egg, chances) => {
    const variants: Record<string, number> = {}
    const species: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) {
      const v = drawVariant(i / 1000, egg)
      variants[v] = (variants[v] ?? 0) + 1
      // Le chien déjà obtenu : l'espèce suit les mêmes chances que la couleur.
      const r = SPECIES[drawSpecies(i / 1000, 0.99, ['dog'], egg)].rarity
      species[r] = (species[r] ?? 0) + 1
    }
    const [common, rare, epic, legendary] = chances
    expect(variants).toEqual({ common, rare, epic, legendary })
    expect(species).toEqual({ common, rare, epic, legendary })
  })
  it('[OEUF-04] tire la rareté des œufs : 65, 24, 9 et 2 %', () => {
    const eggs: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) {
      const r = drawRarity(i / 1000)
      eggs[r] = (eggs[r] ?? 0) + 1
    }
    expect(eggs).toEqual({ common: 650, rare: 240, epic: 90, legendary: 20 })
  })
})

describe('aptitudes', () => {
  it('[APT-01] compte les minutes par aptitude, musique comprise', () => {
    const s = run(started(), { idleSeconds: 0, category: 'code', music: true }, 600)
    expect(first(s).aptitudes).toEqual({ code: 10, game: 0, creative: 0, music: 10 })
  })
  it('[APT-02] montre les aptitudes qui pèsent assez, mélangées', () => {
    const aptitudes = { code: 2000, game: 900, creative: 310, music: 100 }
    expect(visibleAptitudes(first(set(started(), { aptitudes })))).toEqual(['code', 'game'])
  })
  it("[ACT-04] retient l'appareil actif quand l'autre est inactif", () => {
    const code: Activity = { idleSeconds: 3, category: 'code', music: false }
    expect(mergeActivity(idle, [code])).toEqual(code)
    expect(mergeActivity(active, [code])).toEqual(code)
    expect(mergeActivity(idle, [idle])).toEqual(idle)
  })
})

describe('amis', () => {
  const code = '0123456789ab'
  it('[AMI-05] une rencontre par jour et par ami, seulement avec un ami ajouté', () => {
    expect(meet(baby(), code, today)).toEqual(baby())
    const once = meet(setFriend(baby(), code, true), code, today)
    expect(first(once).xp).toBe(STAGE_XP.baby + 20)
    expect(meet(once, code, today)).toBe(once)
    expect(first(meet(once, code, '2026-12-29')).xp).toBe(STAGE_XP.baby + 40)
  })
  it('[AMI-05] [XP-04] une rencontre compte une fois pour le prochain œuf', () => {
    const near = { ...setFriend(baby(), code, true), playerXp: EGG_EVERY_XP - 1 }
    const once = meet(near, code, today)
    expect(once.playerXp).toBe(EGG_EVERY_XP + 19)
    expect(once.creatures).toHaveLength(2)
    expect(meet(once, code, today).playerXp).toBe(once.playerXp)
  })
  it('[AMI-01] refuse un code mal formé', () => {
    expect(setFriend(baby(), 'bonjour', true).friends).toEqual([])
  })
})

describe('ajout d’un ami', () => {
  const own = '0123456789ab'
  const code = 'abcdefabcdef'
  const refusal = (input: string, friends: string[] = []) => friendRefusal(friends, own, cleanCode(input))

  it('[AMI-01] nettoie les espaces et les majuscules', () => {
    for (const input of [` ${code}`, `${code} `, `  ${code}\n`, 'abcd efab cdef', code.toUpperCase()]) {
      expect(cleanCode(input)).toBe(code)
      expect(refusal(input)).toBeNull()
    }
  })

  it('[AMI-01] explique chaque refus', () => {
    expect(refusal(code.slice(1))).toBe('invalid')
    expect(refusal(`${code}a`)).toBe('invalid')
    expect(refusal('abcdefabcdeg')).toBe('invalid')
    expect(refusal(` ${own.toUpperCase()}`)).toBe('own')
    expect(refusal(code.toUpperCase(), [code])).toBe('duplicate')
  })

  it('[AMI-01] dit que les deux doivent coller le code de l’autre', () => {
    const panel = Object.values(
      import.meta.glob<string>('../src/ui/FriendsPanel.vue', { query: '?raw', import: 'default', eager: true }),
    )[0]!
    expect(panel).toContain('Il faut échanger vos codes')
    expect(panel).toContain('You need to swap codes')
    expect(panel).toContain('Ihr müsst eure Codes tauschen')
  })

  it('[AMI-01] refuse le 21e ami', () => {
    const friends = Array.from({ length: 20 }, (_, i) => i.toString(16).padStart(12, '0'))
    expect(refusal(code, friends.slice(1))).toBeNull()
    expect(refusal(code, friends)).toBe('full')
    expect(refusal(friends[3]!, friends)).toBe('duplicate')
  })
})

describe('jouer avec un objet', () => {
  it('[JEU-05] [SOIN-06] remonte l’amusement d’une part, réconcilie et rapporte selon le rempli', () => {
    const base = startGame(newGame(today), zero)
    const id = base.creatures[0]!.id
    const s = update(base, id, (c) => ({
      ...c,
      xp: STAGE_XP.baby,
      gauges: { hunger: 100, play: 40 },
      ignoredSeconds: 4000,
    }))
    const after = playToy(s, id, 10, today)
    expect(after.creatures[0]!.gauges.play).toBe(50)
    expect(after.creatures[0]!.ignoredSeconds).toBe(0)
    expect(after.day.xp.care).toBe(3)
    const full = update(s, id, (c) => ({ ...c, gauges: { ...c.gauges, play: 96 } }))
    expect(playToy(full, id, 10, today).creatures[0]!.gauges.play).toBe(100)
    expect(parseAction({ kind: 'toy', id, points: 10 })).toEqual({ kind: 'toy', id, points: 10 })
    expect(parseAction({ kind: 'toy', id, points: 100 })).toBeNull()
  })
})
