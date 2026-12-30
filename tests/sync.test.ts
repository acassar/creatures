import { describe, expect, it } from 'vitest'
import { packState, parseAction } from '../src/core/actions'
import { newGame, startGame } from '../src/core/game'
import type { GameState } from '../src/core/types'
import { createOutbox } from '../src/gifting'
import { createSync, type GiftReply, type SyncStatus } from '../src/sync'

const today = '2026-12-28'
const withXp = (playerXp: number): GameState => ({
  ...startGame(newGame(today), () => 0),
  playerXp,
})

/** Un faux serveur : on déclenche ses messages et on relit ce qui est envoyé. */
function setup(initial: GameState) {
  const handlers: Record<string, (m: any) => void> = {}
  const sent: [string, any][] = []
  const emit = (event: string, body: unknown) => sent.push([event, body])
  const socket = {
    on: (event: string, handler: (m: any) => void) => (handlers[event] = handler),
    emit,
    volatile: { emit },
    disconnect: () => {},
  }
  let state = initial
  let status: SyncStatus = 'off'
  const sync = createSync(
    {
      state: () => state,
      replace: (next) => (state = next),
      today: () => today,
      status: (s) => (status = s),
      world: () => {},
    },
    (() => socket) as any,
  )
  sync.connect('https://exemple.test', 'code', 'desktop')
  return {
    sync,
    sent,
    receive: (event: string, message: unknown) => handlers[event]!(message),
    get state() {
      return state
    },
    get status() {
      return status
    },
  }
}

describe('un œuf offert', () => {
  it('[CAD-06] ne revient pas avec une copie plus avancée qui l’avait encore', () => {
    const egg = (id: number) => ({ ...withXp(0).creatures[0]!, id })
    const stale = { ...withXp(500), creatures: [egg(1), egg(2)] }
    const fake = setup(stale)
    const remote = { ...withXp(100), creatures: [egg(1)], given: [2], trades: 1 }
    fake.receive('space', { data: packState(remote), leader: true })
    expect(fake.state.creatures.map((c) => c.id)).toEqual([1])
  })
  it('[MYS-02] garde le souvenir d’une espèce unique obtenue sur l’autre copie', () => {
    const fake = setup(withXp(500))
    fake.receive('space', { data: packState({ ...withXp(100), uniques: ['dog'] }), leader: true })
    expect(fake.state.uniques).toEqual(['dog'])
  })
})

describe('synchro', () => {
  it('[SYNC-03] adopte la partie du serveur si elle est au moins aussi avancée', () => {
    const t = setup(withXp(10))
    t.receive('space', { data: packState(withXp(500)), leader: true })
    expect(t.state.playerXp).toBe(500)
    expect(t.status).toBe('leader')
  })
  it('[SYNC-03] garde et envoie la sienne si elle est plus avancée', () => {
    const t = setup(withXp(900))
    t.receive('space', { data: packState(withXp(500)), leader: true })
    expect(t.state.playerXp).toBe(900)
    expect(t.sent[0]).toEqual(['push', { data: packState(withXp(900)) }])
  })
  it('[SYNC-03] rejoint par un lien : la partie désignée l’emporte, même moins avancée', () => {
    const t = setup(withXp(900))
    t.sync.connect('https://exemple.test', 'autre-code', 'phone', undefined, true)
    t.receive('space', { data: packState(withXp(500)), leader: true })
    expect(t.state.playerXp).toBe(500)
  })
  it('[SYNC-03] suiveur plus avancé : il propose sa partie au meneur', () => {
    const t = setup(withXp(900))
    t.receive('space', { data: packState(withXp(500)), leader: false })
    expect(t.sent[0]).toEqual(['relay', { kind: 'offer', data: packState(withXp(900)) }])
    // Ensuite il suit ce que dit le meneur, même après une remise à zéro.
    t.receive('space', { data: packState(newGame(today)), leader: false })
    expect(t.state.creatures).toEqual([])
  })
  it('[SYNC-01] meneur, il applique les gestes et l’activité des autres', () => {
    const t = setup(withXp(10))
    t.receive('space', { data: null, leader: true })
    t.receive('relay', { from: 'a', body: { kind: 'name', name: 'Léa' } })
    expect(t.state.name).toBe('Léa')
    t.receive('relay', {
      from: 'a',
      body: { kind: 'activity', activity: { idleSeconds: 1, category: 'code', music: false } },
    })
    const idle = { idleSeconds: 900, category: 'other' as const, music: false }
    expect(t.sync.merged(idle).category).toBe('code')
  })
  it('ignore un geste mal formé', () => {
    expect(parseAction({ kind: 'care', id: '1', need: 'hunger' })).toBeNull()
    // L'espèce envoyée par une ancienne version est ignorée.
    expect(parseAction({ kind: 'starter', species: 'licorne' })).toEqual({ kind: 'starter' })
    expect(parseAction(null)).toBeNull()
  })
  it("ne remplace pas une partie commencée par une vide, et suit l'absence du meneur", () => {
    const t = setup(withXp(0))
    t.receive('space', { data: packState(newGame(today)), leader: true })
    expect(t.state.creatures).toHaveLength(1)
    t.receive('space', { data: packState({ ...withXp(5), away: true }), leader: false })
    expect(t.state.away).toBe(true)
  })
})

describe('XP automatique', () => {
  it('[SYNC-03] ne fait pas passer devant une copie restée hors ligne', () => {
    // Elle n'a fait que vieillir : 300 XP arrivées seules, rien de joué.
    const stale = { ...withXp(400), autoXp: 300 }
    const t = setup(stale)
    t.receive('space', { data: packState({ ...withXp(160), autoXp: 40 }), leader: true })
    expect(t.state.playerXp).toBe(160)
  })
})

describe('œuf arrivé hors ligne', () => {
  it('[SYNC-03] n’est pas perdu au retour du serveur', () => {
    const base = { ...withXp(1200), autoXp: 1200 }
    const egg = { ...base.creatures[0]!, id: 2 }
    const t = setup({ ...base, creatures: [...base.creatures, egg] })
    t.receive('space', { data: packState(base), leader: true })
    expect(t.state.creatures).toHaveLength(2)
  })
})

describe('un envoi sans réponse', () => {
  const memory = () => {
    const kept = new Map<string, string>()
    return {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    }
  }
  const offer = { kind: 'item', item: 'bow' } as const

  it('[CAD-03] attend, repart sous le même numéro, et ne quitte la maison qu’une fois', async () => {
    const storage = memory()
    const ids: string[] = []
    let answer: GiftReply = { ok: false, reason: 'unconfirmed' }
    let given = 0
    const deps = {
      me: () => 'moi',
      send: async (_to: string, _gift: unknown, id: string) => (ids.push(id), answer),
      given: () => void given++,
      available: () => true,
      settled: () => {},
    }
    expect(await createOutbox(storage, deps).give('ami', offer, offer)).toEqual(answer)
    // Appli relancée : l'envoi attend toujours, et rien d'autre ne part.
    const outbox = createOutbox(storage, deps)
    expect(await outbox.give('autre', offer, offer)).toEqual({ ok: false, reason: 'pending' })
    answer = { ok: false, reason: 'offline' }
    await outbox.resend()
    expect(given).toBe(0)
    answer = { ok: true }
    await outbox.resend()
    await outbox.resend()
    expect(given).toBe(1)
    expect(ids).toHaveLength(3)
    expect(new Set(ids).size).toBe(1)
  })

  it('[CAD-03] un refus clair ne laisse rien en attente', async () => {
    let calls = 0
    const outbox = createOutbox(memory(), {
      me: () => 'moi',
      send: async () => (calls++, { ok: false, reason: 'full' } as const),
      given: () => expect.unreachable(),
      available: () => true,
      settled: () => {},
    })
    await outbox.give('ami', offer, offer)
    await outbox.resend()
    expect(calls).toBe(1)
  })

  it('[CAD-06] un œuf éclos pendant l’attente ne part plus : on demande seulement s’il est arrivé', async () => {
    const checks: boolean[] = []
    const results: GiftReply[] = []
    let answer: GiftReply = { ok: false, reason: 'unconfirmed' }
    let hatched = false
    const outbox = createOutbox(memory(), {
      me: () => 'moi',
      send: async (_to, _gift, _id, check) => (checks.push(check), answer),
      given: () => expect.unreachable(),
      available: () => !hatched,
      settled: (reply) => void results.push(reply),
    })
    await outbox.give('ami', { kind: 'egg', id: 2 }, { kind: 'item', item: 'bow' })
    hatched = true
    answer = { ok: false, reason: 'invalid' }
    await outbox.resend()
    expect(checks).toEqual([false, true])
    expect(results).toEqual([answer])
  })
})
