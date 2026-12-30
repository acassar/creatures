import { describe, expect, it } from 'vitest'
import { decide, parseWatcher, type Watcher } from '../src/alerts'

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
