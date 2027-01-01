import { describe, expect, it } from 'vitest'
import { applyAction, parseAction } from '../src/core/actions'
import { parseGift, type Parcel } from '../src/core/gifts'
import { newGame } from '../src/core/game'
import { raise } from '../src/core/merge'
import { mouthOf } from '../src/core/mouths'
import { LETTER_MAX, MAX_LETTERS } from '../src/core/rules'
import { parseSave } from '../src/core/save'
import { ALL_SPECIES } from '../src/core/species'
import type { GameState } from '../src/core/types'

const today = '2027-01-01'
const courier = { id: 1, species: 'cat', stage: 'baby', variant: 'common', aptitudes: [] } as const
const parcel = (id: string, text = 'Coucou'): Parcel => ({
  id,
  from: 'abcdefabcdef',
  name: 'Alex',
  gift: { kind: 'letter', text, stamp: 'star', courier: { ...courier, aptitudes: [] } },
})
const open = (state: GameState, p: Parcel) => applyAction(state, { kind: 'open', parcel: p }, today)

describe('lettres', () => {
  it('[LET-01] borne le mot, et remplace un timbre inconnu', () => {
    const raw = { kind: 'letter', text: '  salut  ', stamp: 'nouveau', courier }
    expect(parseGift(raw)).toEqual({ kind: 'letter', text: 'salut', stamp: 'heart', courier })
    expect(parseGift({ ...raw, text: '   ' })).toBeNull()
    expect(parseGift({ ...raw, text: 'a'.repeat(LETTER_MAX + 1) })).toBeNull()
  })

  it('[LET-03] range la lettre ouverte, une seule fois, sans XP', () => {
    const once = open(newGame(today), parcel('1'))
    expect(once.letters).toMatchObject([{ id: '1', name: 'Alex', text: 'Coucou', stamp: 'star' }])
    expect(once.playerXp).toBe(0)
    expect(open({ ...once, opened: [] }, parcel('1'))).toMatchObject({ letters: once.letters })
    // Le geste d'un suiveur arrive entier chez le meneur.
    expect(parseAction({ kind: 'open', parcel: parcel('2') })).toEqual({ kind: 'open', parcel: parcel('2') })
  })

  it('[LET-04] garde les dernières lettres, qui survivent à la sauvegarde', () => {
    let state = newGame(today)
    for (let i = 0; i <= MAX_LETTERS; i++) state = open(state, parcel(String(i), `n° ${i}`))
    expect(state.letters).toHaveLength(MAX_LETTERS)
    expect(state.letters[0]!.id).toBe('1')
    expect(parseSave(JSON.stringify({ state }), today)!.state.letters).toEqual(state.letters)
  })

  it('[SYNC-05] réunit les lettres lues sur deux copies', () => {
    const base = parseSave(JSON.stringify({ state: { version: 2, creatures: [{ id: 1, species: 'cat' }] } }), today)!.state
    const merged = raise(open(base, parcel('a')), open(base, parcel('b')))
    expect(merged.letters.map((l) => l.id).sort()).toEqual(['a', 'b'])
  })

  it('[LET-02] place une bouche pour chaque créature et chaque âge', () => {
    for (const species of ALL_SPECIES) {
      for (const stage of ['baby', 'child', 'teen', 'adult', 'senior'] as const) {
        for (const v of mouthOf(species, stage)) expect(v).toBeGreaterThan(0)
      }
    }
  })
})

describe('réglage des notifications', () => {
  const alerts = (raw: unknown) =>
    parseSave(JSON.stringify({ state: newGame(today), settings: { alerts: raw } }), today)!.settings.alerts

  it('[NOTIF-02] reprend l’ancien réglage pour les demandes et les nouvelles', () => {
    expect(alerts('often')).toEqual({ letters: 0, attention: 3, friends: 0, news: 3 })
    expect(alerts(undefined)).toEqual({ letters: 0, attention: 0, friends: 0, news: 0 })
  })

  it('[NOTIF-02] borne chaque sujet à 20', () => {
    expect(alerts({ letters: 99, attention: -1, friends: 7.9 })).toEqual({ letters: 20, attention: 0, friends: 7, news: 0 })
  })
})
