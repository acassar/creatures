import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io, type Socket } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import type { PushReply, SpaceMessage } from '../src/protocol'

const PORT = 3917
const URL = `http://127.0.0.1:${PORT}`
const KEY = 'code-de-synchro-pour-les-tests-123'
let server: ChildProcess
let dataDir: string
const sockets: Socket[] = []

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'creatures-'))
  server = spawn('node', ['dist/main.js'], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, MAX_SPACES: '2' },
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

const refused = (device: string, key: string) =>
  new Promise<string>((resolve) => {
    join_(device, key).socket.on('connect_error', (e) => resolve(e.message))
  })

test('le meneur écrit, le suiveur reçoit, et le bureau reprend la main', async () => {
  const code = join_('vscode')
  expect(await code.next()).toEqual({ revision: 0, data: null, leader: true })
  expect(await code.push('a')).toEqual({ ok: true, revision: 1 })

  const desktop = join_('desktop')
  expect(await desktop.next()).toEqual({ revision: 1, data: 'a', leader: true })
  expect((await code.next()).leader).toBe(false)
  expect(await code.push('b')).toEqual({ ok: false, reason: 'not-leader' })

  await desktop.push('c')
  expect(await code.next()).toEqual({ revision: 2, data: 'c', leader: false })

  const relayed = new Promise((resolve) => desktop.socket.once('relay', resolve))
  code.socket.emit('relay', { kind: 'success' })
  expect(await relayed).toMatchObject({ body: { kind: 'success' } })

  desktop.socket.disconnect()
  expect(await code.next()).toEqual({ revision: 2, data: 'c', leader: true })
})

test("la sauvegarde survit et le code n'est pas écrit sur le disque", async () => {
  const desktop = join_('desktop')
  expect((await desktop.next()).data).toBe('c')
  for (const file of await readdir(dataDir)) {
    expect(file).not.toContain(KEY)
    expect(await readFile(join(dataDir, file), 'utf8')).not.toContain(KEY)
  }
})

test('refuse un code trop court, un appareil inconnu et les espaces en trop', async () => {
  expect(await refused('desktop', 'court')).toBe('bad-key')
  expect(await refused('grille-pain', KEY)).toBe('bad-device')
  const late = join_('desktop', 'un-code-ouvert-avant-le-plein-0')
  await late.next()
  const second = join_('desktop', 'un-deuxieme-code-assez-long-000')
  await second.next()
  // Se connecter sans rien enregistrer ne prend pas de place.
  expect(await second.push('z')).toMatchObject({ ok: true })
  expect(await late.push('z')).toEqual({ ok: false, reason: 'full' })
  expect(await refused('desktop', 'un-troisieme-code-assez-long-00')).toBe('full')
})

test('une sauvegarde trop grosse est refusée', async () => {
  const desktop = join_('desktop')
  await desktop.next()
  expect(await desktop.push('x'.repeat(70_000))).toEqual({ ok: false, reason: 'invalid' })
})

test('un meneur élu pendant une écriture le reste', async () => {
  const code = join_('vscode')
  await code.next()
  const writing = code.push('d')
  const desktop = join_('desktop')
  const first = await desktop.next()
  await writing
  await new Promise((r) => setTimeout(r, 100))
  const last = desktop.inbox.at(-1) ?? first
  expect(last.leader).toBe(true)
})
