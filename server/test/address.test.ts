import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io } from 'socket.io-client'
import { afterAll, beforeAll, expect, test } from 'vitest'
import type { SpaceMessage } from '../src/protocol'

const PORT = 3922
const URL_ = `http://127.0.0.1:${PORT}`
let server: ChildProcess
let dataDir: string

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'creatures-'))
  server = spawn('node', ['dist/main.js'], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, PUBLIC_URL: 'https://nouveau.example/' },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${URL_}/health`)).ok) return
    } catch {
      await new Promise((r) => setTimeout(r, 100))
    }
  }
  throw new Error('serveur non démarré')
})
afterAll(async () => {
  server.kill()
  await rm(dataDir, { recursive: true, force: true })
})

test('[SYNC-09] le serveur annonce son adresse publique', async () => {
  const socket = io(URL_, {
    auth: { key: 'code-de-synchro-pour-l-adresse', device: 'desktop' },
    transports: ['websocket'],
    reconnection: false,
  })
  const message = await new Promise<SpaceMessage>((done) => socket.once('space', done))
  expect(message.address).toBe('https://nouveau.example')
  expect(await (await fetch(`${URL_}/health`)).json()).toEqual({ ok: true, address: 'https://nouveau.example' })
  socket.disconnect()
})
