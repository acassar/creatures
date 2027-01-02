import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { packState, STATE_LEVEL } from '../src/core/actions'
import { newGame, startGame } from '../src/core/game'
import { joins, parseGameLink, peekGame } from '../src/join'
import { createSync } from '../src/sync'
import StarterPanel from '../src/ui/StarterPanel.vue'

const today = '2027-01-02'
const server = 'https://creatures.nukeapps.fr'
const key = 'a'.repeat(40)
const memory = () => {
  const kept = new Map<string, string>()
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }
}
afterEach(() => vi.unstubAllGlobals())

describe('se connecter', () => {
  it('[SYNC-03] un code donné à la main rejoint sa partie, sur tout appareil, même après relance', () => {
    const storage = memory()
    expect(joins(storage, key, false)).toBe(false)
    expect(joins(storage, key, true)).toBe(true)
    expect(joins(storage, key, false)).toBe(true)
    expect(joins(storage, '', true)).toBe(false)
  })

  it('[CPT-06] reconnaît un lien entier comme un code seul', () => {
    expect(parseGameLink(` ${server}/#code=${key} `, 'https://autre.fr')).toEqual({ url: server, key })
    expect(parseGameLink(`creatures.nukeapps.fr/#code=${key}`, '')).toEqual({ url: server, key })
    expect(parseGameLink(key, `${server}/`)).toEqual({ url: server, key })
  })

  it('[CPT-06] dit ce qui cloche dans un texte collé', () => {
    expect(parseGameLink(server, server)).toBe('incomplete')
    expect(parseGameLink(`${server}/#code=abc`, server)).toBe('incomplete')
    expect(parseGameLink(key.slice(0, 20), server)).toBe('incomplete')
    expect(parseGameLink('bonjour', server)).toBe('not-link')
    expect(parseGameLink('voici mon lien', server)).toBe('not-link')
    expect(parseGameLink('', server)).toBe('not-link')
  })

  it('[CPT-07] montre la partie désignée sans la rejoindre, ou dit pourquoi', async () => {
    const state = startGame(newGame(today), () => 0, { name: 'Sam', shell: 1 })
    const answer = (status: number, body: unknown) =>
      vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }))
    answer(200, { data: packState(state), level: STATE_LEVEL })
    const peek = await peekGame({ url: server, key }, today)
    expect(peek.status === 'found' && peek.state.name).toBe('Sam')
    answer(200, { data: null, level: 0 })
    expect(await peekGame({ url: server, key }, today)).toEqual({ status: 'none' })
    answer(200, { data: packState(state), level: STATE_LEVEL + 1 })
    expect(await peekGame({ url: server, key }, today)).toEqual({ status: 'outdated' })
    answer(404, {})
    expect(await peekGame({ url: server, key }, today)).toEqual({ status: 'unknown' })
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('coupé')))
    expect(await peekGame({ url: server, key }, today)).toEqual({ status: 'offline' })
  })

  it('[OEUF-01] l’accueil propose une nouvelle partie ou de se connecter', async () => {
    const props = { starters: [], name: '', url: '', syncKey: '', state: newGame(today) }
    const html = await renderToString(createSSRApp(StarterPanel, props))
    expect(html).toContain('Nouvelle partie')
    expect(html).toContain('Se connecter')
    expect(html).not.toContain('Adopter cet œuf')
  })
})

describe('la partie rejointe', () => {
  it('[SYNC-03] n’est dite rejointe qu’une fois reprise : c’est elle qu’on enregistre', () => {
    const handlers: Record<string, (m: unknown) => void> = {}
    const socket = { on: (e: string, h: (m: unknown) => void) => (handlers[e] = h), emit: () => {}, disconnect: () => {} }
    let state = startGame(newGame(today), () => 0, { name: 'PC', shell: 1 })
    let seen = ''
    const sync = createSync(
      {
        state: () => state,
        replace: (next) => (state = next),
        today: () => today,
        status: () => {},
        joined: (found) => (seen = `${state.name} ${found}`),
      },
      (() => socket) as never,
    )
    sync.connect(server, key, 'desktop', undefined, true)
    const web = startGame(newGame(today), () => 0, { name: 'Web', shell: 2 })
    handlers.space!({ data: packState(web), leader: false })
    expect(seen).toBe('Web true')
  })
})
