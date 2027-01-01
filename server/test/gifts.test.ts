import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io, type Socket } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import type { PushReply, SpaceMessage } from '../src/protocol'

const PORT = 3918
const URL = `http://127.0.0.1:${PORT}`
const KEY = 'code-de-synchro-pour-les-cadeaux-1'
let server: ChildProcess
let dataDir: string
const sockets: Socket[] = []

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'creatures-'))
  server = spawn('node', ['dist/main.js'], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, MAX_SPACES: '10' },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${URL}/health`)).ok) return
    } catch {
      await new Promise((r) => setTimeout(r, 100))
    }
  }
  throw new Error('serveur non démarré')
})
afterEach(async () => {
  sockets.splice(0).forEach((s) => s.disconnect())
  await new Promise((r) => setTimeout(r, 100))
})
afterAll(async () => {
  server.kill()
  await rm(dataDir, { recursive: true, force: true })
})

/** Se connecte et empile les messages reçus. */
function join_(device: string, key = KEY) {
  const socket = io(URL, { auth: { key, device }, transports: ['websocket'], reconnection: false })
  sockets.push(socket)
  const inbox: SpaceMessage[] = []
  socket.on('space', (m: SpaceMessage) => inbox.push(m))
  const next = async () => {
    for (let i = 0; i < 100; i++) {
      const m = inbox.shift()
      if (m) return m
      await new Promise((r) => setTimeout(r, 20))
    }
    throw new Error(`rien reçu (${device})`)
  }
  const push = (data: string) => socket.emitWithAck('push', { data }) as Promise<PushReply>
  return { socket, inbox, next, push }
}

test('[CAD-03] un cadeau attend l’ami absent, entre amis seulement', async () => {
  const [keyA, keyB] = ['cadeau-a-code-de-synchro-12345', 'cadeau-b-code-de-synchro-12345']
  const open = async (key: string) => {
    const device = join_('desktop', key)
    const parcels: any[][] = []
    device.socket.on('parcels', (p: any[]) => parcels.push(p))
    const { friendCode } = await device.next()
    await device.push('x')
    return { ...device, parcels, friendCode }
  }
  const profile = (name: string, friends: string[]) => ({ name, friends, creatures: [] })
  const wait = () => new Promise((r) => setTimeout(r, 150))
  const b = await open(keyB)
  const a = await open(keyA)
  const courier = { species: 'dog', stage: 'baby', variant: 'common', aptitudes: [] }
  // Le porteur arrive avec la friandise, sans rien de plus que sa mine.
  const gift = { to: b.friendCode, gift: { kind: 'treat', courier: { ...courier, nickname: 'x' } } }
  expect(await a.socket.emitWithAck('gift', gift)).toEqual({ ok: false, reason: 'not-friend' })
  a.socket.emit('profile', profile('Alix', [b.friendCode]))
  b.socket.emit('profile', profile('Bo', [a.friendCode]))
  await wait()
  b.socket.disconnect()
  expect(await a.socket.emitWithAck('gift', gift)).toEqual({ ok: true })

  const back = await open(keyB)
  await wait()
  expect(back.parcels[0]).toMatchObject([{ from: a.friendCode, name: 'Alix', gift: { kind: 'treat', courier } }])
  back.socket.emit('gift-done', { id: back.parcels[0]![0].id })
  await wait()
  expect(back.parcels.at(-1)).toEqual([])
  // Renvoyé faute de réponse : une seule livraison, même après ouverture.
  const item = { to: b.friendCode, gift: { kind: 'item', item: 'bow' }, id: 'essai-1' }
  const replies = await Promise.all([1, 2].map(() => a.socket.emitWithAck('gift', item)))
  expect(replies).toEqual([{ ok: true }, { ok: true }])
  await wait()
  expect(back.parcels.at(-1)).toHaveLength(1)
  back.socket.emit('gift-done', { id: back.parcels.at(-1)![0].id })
  await wait()
  expect(await a.socket.emitWithAck('gift', item)).toEqual({ ok: true })
  await wait()
  expect(back.parcels.at(-1)).toEqual([])
  // Simple question sur un envoi jamais reçu : rien ne part.
  const asked = { ...item, id: 'essai-2', check: true }
  expect(await a.socket.emitWithAck('gift', asked)).toEqual({ ok: false, reason: 'invalid' })
  await wait()
  expect(back.parcels.at(-1)).toEqual([])
})

test('[AMI-03] en ligne ou absent : rien ne part chez un ami absent', async () => {
  const [keyA, keyB] = ['presence-a-code-de-synchro-1234', 'presence-b-code-de-synchro-1234']
  const open = async (key: string, device = 'desktop') => {
    const client = join_(device, key)
    const visitors: any[][] = []
    const worlds: any[] = []
    client.socket.on('visitors', (v: any[]) => visitors.push(v))
    client.socket.on('world', (w: any) => worlds.push(w))
    const { friendCode } = await client.next()
    return { ...client, visitors, worlds, friendCode }
  }
  const profile = (name: string, friends: string[]) => ({ name, friends, creatures: [] })
  const wait = () => new Promise((r) => setTimeout(r, 200))
  const a = await open(keyA)
  const b = await open(keyB, 'phone')
  await a.push('x')
  await b.push('x')
  a.socket.emit('profile', profile('Alix', [b.friendCode]))
  b.socket.emit('profile', profile('Bo', [a.friendCode]))
  await wait()
  const seen = () => a.visitors.at(-1)?.[0]?.online
  const send = async () => {
    a.socket.emit('send', { id: 1, to: `friend:${b.friendCode}`, minutes: null })
    await wait()
    return a.worlds.at(-1).pins['1']
  }
  expect(seen()).toBe(true)

  // Page du téléphone masquée, puis fermée.
  b.socket.emit('present', false)
  await expect.poll(seen).toBe(false)
  expect(await send()).toBeUndefined()
  b.socket.emit('present', true)
  await expect.poll(seen).toBe(true)
  b.socket.disconnect()
  await expect.poll(seen).toBe(false)
  expect(await send()).toBeUndefined()

  await open(keyB)
  await expect.poll(seen).toBe(true)
  expect(await send()).toMatchObject({ to: `friend:${b.friendCode}` })

  // Parti avant qu'elle n'arrive : l'ordre est annulé au bord de l'écran.
  const screen = io(URL, { auth: { key: keyA, device: 'desktop', screen: 'ecran-pc-1' }, transports: ['websocket'] })
  sockets.push(screen)
  await wait()
  sockets.filter((s) => (s.auth as any).key === keyB).forEach((s) => s.disconnect())
  await expect.poll(seen).toBe(false)
  screen.emit('cross', { id: 1, to: `friend:${b.friendCode}` })
  await expect.poll(() => a.worlds.at(-1).pins['1']).toBeUndefined()
})

test('[LET-01] une lettre part avec sa porteuse, entre amis seulement, sans doublon', async () => {
  const [keyA, keyB] = ['lettre-a-code-de-synchro-123456', 'lettre-b-code-de-synchro-123456']
  const open = async (key: string) => {
    const device = join_('desktop', key)
    const parcels: any[][] = []
    device.socket.on('parcels', (p: any[]) => parcels.push(p))
    const { friendCode } = await device.next()
    await device.push('x')
    return { ...device, parcels, friendCode }
  }
  const profile = (name: string, friends: string[]) => ({ name, friends, creatures: [] })
  const b = await open(keyB)
  const a = await open(keyA)
  a.socket.emit('profile', profile('Alix', [b.friendCode]))
  b.socket.emit('profile', profile('Bo', [a.friendCode]))
  await new Promise((r) => setTimeout(r, 150))
  const courier = { species: 'cat', stage: 'baby', variant: 'common', aptitudes: [] }
  const send = (gift: object) => a.socket.emitWithAck('gift', { to: b.friendCode, gift, id: 'lettre-1' })
  const letter = { kind: 'letter', text: 'Coucou', stamp: 'paw', courier }
  expect(await send({ ...letter, courier: undefined })).toEqual({ ok: false, reason: 'invalid' })
  expect(await send({ ...letter, text: 'a'.repeat(201) })).toEqual({ ok: false, reason: 'invalid' })
  expect(await send(letter)).toEqual({ ok: true })
  expect(await send(letter)).toEqual({ ok: true })
  await new Promise((r) => setTimeout(r, 150))
  expect(b.parcels.at(-1)!.map((p) => p.gift)).toEqual([letter])
})
