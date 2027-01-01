import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io, type Socket } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'

const PORT = 3921
const URL_ = `http://127.0.0.1:${PORT}`
let server: ChildProcess
let discord: Server
let dataDir: string
const sockets: Socket[] = []
/** Les comptes du faux Discord : le code d'autorisation les nomme. */
const members = new Set(['alice', 'bob', 'dora'])

beforeAll(async () => {
  discord = createServer((req, res) => {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      const send = (status: number, value: unknown) => res.writeHead(status).end(JSON.stringify(value))
      const who = req.headers.authorization?.replace('Bearer ', '') ?? ''
      if (req.url === '/api/oauth2/token') return send(200, { access_token: new URLSearchParams(body).get('code') })
      if (req.url === '/api/users/@me') return send(200, { id: who })
      if (req.url === '/api/users/@me/guilds/guilde/member') return send(members.has(who) ? 200 : 404, {})
      send(404, {})
    })
  })
  await new Promise<void>((done) => discord.listen(0, '127.0.0.1', done))
  dataDir = await mkdtemp(join(tmpdir(), 'creatures-'))
  server = spawn('node', ['dist/main.js'], {
    env: {
      ...process.env,
      PORT: String(PORT),
      DATA_DIR: dataDir,
      MAX_SPACES: '10',
      DISCORD_CLIENT_ID: 'client',
      DISCORD_CLIENT_SECRET: 'secret',
      DISCORD_GUILD_ID: 'guilde',
      PUBLIC_URL: URL_,
      ACCOUNT_SECRET: 'un-secret-de-test-assez-long-pour-passer',
      DISCORD_API: `http://127.0.0.1:${(discord.address() as { port: number }).port}`,
    },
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
afterEach(async () => {
  sockets.splice(0).forEach((s) => s.disconnect())
  await new Promise((r) => setTimeout(r, 100))
})
afterAll(async () => {
  server.kill()
  discord.close()
  await rm(dataDir, { recursive: true, force: true })
})

/** Une partie enregistrée ; rend les colis qui l'attendent. */
async function game(key: string) {
  const socket = io(URL_, { auth: { key, device: 'desktop' }, transports: ['websocket'], reconnection: false })
  sockets.push(socket)
  const parcels: any[] = []
  socket.on('parcels', (list: any[]) => parcels.splice(0, parcels.length, ...list))
  await new Promise((done) => socket.once('space', done))
  await socket.emitWithAck('push', { data: 'x' })
  return parcels
}

const request = (path: string, key = '', method = 'GET', body?: unknown) =>
  fetch(`${URL_}/discord${path}`, {
    method,
    redirect: 'manual',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Accept-Language': 'fr' },
    body: body ? JSON.stringify(body) : undefined,
  })

/** Tout le parcours : demande, accord dans le navigateur, code recopié. */
async function signIn(who: string, key: string) {
  const { ticket, url } = await (await request('/start', '', 'POST')).json()
  const to = new URL((await fetch(url, { redirect: 'manual' })).headers.get('location')!)
  expect(to.origin).toBe('https://discord.com')
  expect(to.searchParams.get('scope')).toBe('identify guilds.members.read')
  const page = await (await request(`/retour?state=${to.searchParams.get('state')}&code=${who}`)).text()
  const code = /class="code">(\d{6})</.exec(page)![1]!
  return (await request('/finish', key, 'POST', { ticket, code })).json()
}

const settle = () => new Promise((r) => setTimeout(r, 150))
const ALICE = 'compte-partie-d-alice-123456789'
const OTHER = 'compte-autre-partie-123456789012'

test('[CPT-01] sans le code affiché dans le navigateur, le billet ne donne rien', async () => {
  await game(ALICE)
  const { ticket, url } = await (await request('/start', '', 'POST')).json()
  // Personne n'a encore accepté.
  expect(await (await request('/finish', ALICE, 'POST', { ticket, code: '000000' })).json()).toEqual({ result: 'wrong' })
  const to = new URL((await fetch(url, { redirect: 'manual' })).headers.get('location')!)
  const page = await (await request(`/retour?state=${to.searchParams.get('state')}&code=alice`)).text()
  const code = /class="code">(\d{6})</.exec(page)![1]!
  const wrong = code === '000000' ? '111111' : '000000'
  for (let i = 0; i < 4; i++) {
    expect(await (await request('/finish', ALICE, 'POST', { ticket, code: wrong })).json()).toEqual({ result: 'wrong' })
  }
  // Cinq essais manqués : la demande est abandonnée.
  expect(await (await request('/finish', ALICE, 'POST', { ticket, code })).json()).toEqual({ result: 'expired' })
})

test('[CPT-01] le même retour de Discord reçu deux fois redonne le même code', async () => {
  const { url } = await (await request('/start', '', 'POST')).json()
  const to = new URL((await fetch(url, { redirect: 'manual' })).headers.get('location')!)
  const back = async (who: string) => {
    const page = await (await request(`/retour?state=${to.searchParams.get('state')}&code=${who}`)).text()
    return /class="code">(\d{6})</.exec(page)?.[1]
  }
  // En même temps, puis encore après.
  const [first, second] = await Promise.all([back('alice'), back('alice')])
  expect(first).toMatch(/^\d{6}$/)
  expect(second).toBe(first)
  expect(await back('alice')).toBe(first)
  // Un autre accord sur la même demande ne le montre pas.
  expect(await back('bob')).toBeUndefined()
})

test('[CPT-03] [CPT-04] un membre relie sa partie et reçoit un seul œuf', async () => {
  const parcels = await game(ALICE)
  expect(await signIn('alice', ALICE)).toEqual({ result: 'linked', egg: 'sent' })
  await settle()
  expect(parcels.map((p) => p.gift)).toEqual([{ kind: 'welcome' }])
  expect(await (await request('/me', ALICE)).json()).toEqual({ linked: true, egg: true })
  expect(await signIn('alice', ALICE)).toEqual({ result: 'linked', egg: 'already' })
  await settle()
  expect(parcels).toHaveLength(1)
})

test('[CPT-02] le compte rend sa partie à un appareil qui n’en a pas, ou en a une autre', async () => {
  expect(await signIn('alice', '')).toEqual({ result: 'resume', egg: 'already', key: ALICE })
  await game(OTHER)
  expect(await signIn('alice', OTHER)).toMatchObject({ result: 'resume', key: ALICE })
  expect(await signIn('carl', '')).toEqual({ result: 'no-game' })
})

test('[CPT-03] une partie n’a qu’un compte et qu’un œuf, même après retrait', async () => {
  expect(await signIn('bob', ALICE)).toEqual({ result: 'game-taken' })
  expect((await request('/me', ALICE, 'DELETE')).ok).toBe(true)
  expect(await (await request('/me', ALICE)).json()).toEqual({ linked: false, egg: true })
  // Le même compte sur une autre partie, ou un autre compte sur la même : pas de second œuf.
  expect(await signIn('alice', OTHER)).toEqual({ result: 'linked', egg: 'already' })
  expect(await signIn('bob', ALICE)).toEqual({ result: 'linked', egg: 'already' })
})

test('[CPT-04] hors du Discord, pas d’œuf ; il vient en se reconnectant après', async () => {
  const key = 'compte-partie-d-eve-12345678901'
  await game(key)
  expect(await signIn('eve', key)).toEqual({ result: 'linked', egg: 'not-member' })
  members.add('eve')
  expect(await signIn('eve', key)).toEqual({ result: 'linked', egg: 'sent' })
})

test('[CPT-05] [SRV-01] ni numéro Discord ni code de synchro écrits en clair', async () => {
  const files = [
    ...(await readdir(dataDir)).filter((f) => f.endsWith('.json')),
    ...(await readdir(join(dataDir, 'accounts'))).map((f) => join('accounts', f)),
  ]
  for (const file of files) {
    const text = file + (await readFile(join(dataDir, file), 'utf8'))
    for (const secret of [ALICE, OTHER, 'alice', 'bob']) expect(text).not.toContain(secret)
  }
})
