import { describe, expect, it } from 'vitest'
import { ALERT_MAX, decide, parseWatcher, type Watcher } from '../src/alerts'
import { LETTER_MAX } from '../src/gifts'
import * as rules from '../../src/core/rules'

const subscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
}
const raw = { subscription, max: 1, zone: 'Europe/Paris' }
const calm = { id: 1, stage: 1, need: null, count: 1 }
const hungry = { ...calm, need: 'hunger' as const }
const watcher: Watcher = { ...parseWatcher(raw)!, seen: calm }
const noon = new Date('2026-12-29T11:00:00Z')

describe('notifications de la page', () => {
  it("n'accepte que les services de push des navigateurs", () => {
    expect(parseWatcher(raw)).not.toBeNull()
    for (const endpoint of [
      'http://fcm.googleapis.com/x',
      'https://127.0.0.1/x',
      'https://fcm.googleapis.com.exemple.fr/x',
      'https://fcm.googleapis.com:8443/x',
    ]) {
      expect(parseWatcher({ ...raw, subscription: { ...subscription, endpoint } })).toBeNull()
    }
    expect(parseWatcher({ ...raw, zone: 'Nulle/Part' })).toBeNull()
    expect(parseWatcher({ ...raw, max: 50 })).toBeNull()
  })
  it('[NOTIF-01] annonce une demande, dans la limite du jour', () => {
    const first = decide(watcher, hungry, noon, false)
    expect(first.message).toBe('Ta créature a faim.')
    const fed = decide(first.watcher, calm, noon, false).watcher
    expect(decide(fed, hungry, noon, false)).toEqual({ watcher: fed })
    expect(decide(fed, hungry, new Date('2026-12-30T11:00:00Z'), false).message).toBeDefined()
  })
  it('[LANG-01] écrit dans la langue de la page', () => {
    const de: Watcher = { ...parseWatcher({ ...raw, lang: 'de' })!, seen: calm }
    expect(decide(de, hungry, noon, false).message).toBe('Deine Kreatur hat Hunger.')
    expect(parseWatcher({ ...raw, lang: 'xx' })!.lang).toBe('fr')
  })
  it('[NOTIF-01] attend le matin', () => {
    const night = decide(watcher, hungry, new Date('2026-12-29T22:00:00Z'), false)
    expect(night).toEqual({ watcher })
    expect(decide(night.watcher, hungry, noon, false).message).toBeDefined()
  })
  it("[NOTIF-01] n'annonce rien sous les yeux, ni au premier regard", () => {
    expect(decide(watcher, hungry, noon, true)).toEqual({ watcher: { ...watcher, seen: hungry } })
    expect(decide({ ...watcher, seen: undefined }, hungry, noon, false).message).toBeUndefined()
    expect(decide(watcher, calm, noon, false).watcher).toBe(watcher)
  })
})

describe('notifications par sujet', () => {
  const limits = { letters: 2, attention: 1, friends: 0, news: 0 }
  const chosen: Watcher = { ...parseWatcher({ ...raw, max: undefined, limits })!, seen: calm }
  const letter = (id: string) => ({ id, gift: { kind: 'letter' } })
  const treat = { id: 't', gift: { kind: 'treat' } }

  it('[NOTIF-02] n’accepte que des nombres de 0 à 20, dont un au moins', () => {
    expect(parseWatcher({ ...raw, limits: { ...limits, letters: 21 } })).toBeNull()
    expect(parseWatcher({ ...raw, limits: { letters: 0, attention: 0, friends: 0, news: 0 } })).toBeNull()
  })
  it('[NOTIF-02] compte chaque sujet à part, sans répéter une lettre', () => {
    const first = decide(chosen, calm, noon, false, [letter('a'), treat])
    expect(first.message).toBe('Tu as une lettre.')
    expect(decide(first.watcher, calm, noon, false, [letter('a'), treat]).message).toBeUndefined()
    const second = decide(first.watcher, calm, noon, false, [letter('a'), letter('b')])
    expect(second.message).toBe('Tu as une lettre.')
    const third = decide(second.watcher, hungry, noon, false, [letter('c')])
    // Le quota des lettres est atteint, pas celui des demandes.
    expect(third.message).toBe('Ta créature a faim.')
  })
  it('[NOTIF-02] attend le matin, et se tait sous les yeux', () => {
    const night = new Date('2026-12-29T22:00:00Z')
    const waited = decide(chosen, calm, night, false, [letter('a')])
    expect(waited.message).toBeUndefined()
    expect(decide(waited.watcher, calm, noon, false, [letter('a')]).message).toBeDefined()
    const seen = decide(chosen, calm, noon, true, [letter('a')])
    expect(decide(seen.watcher, calm, noon, false, [letter('a')]).message).toBeUndefined()
  })
})

it('[NOTIF-02] a les mêmes bornes que le jeu', () => {
  expect([ALERT_MAX, LETTER_MAX]).toEqual([rules.ALERT_MAX, rules.LETTER_MAX])
})

it('[NOTIF-02] un sujet éteint ou au quota ne retient pas l’autre', () => {
  const grownHungry = { ...hungry, stage: 2 }
  const only = (limits: object): Watcher => ({ ...parseWatcher({ ...raw, limits })!, seen: calm })
  const muted = decide(only({ letters: 0, attention: 3, friends: 0, news: 0 }), grownHungry, noon, false)
  expect(muted.message).toBe('Ta créature a faim.')
  const full = decide(only({ letters: 0, attention: 3, friends: 0, news: 1 }), { ...calm, count: 2 }, noon, false)
  const next = decide(full.watcher, { ...hungry, count: 3 }, noon, false)
  expect(next.message).toBe('Ta créature a faim.')
})
