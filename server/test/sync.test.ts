import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io, type Socket } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { config } from '../src/config'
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
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, MAX_SPACES: '3' },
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
function join_(device: string, key = KEY, level?: number) {
  const socket = io(URL, { auth: { key, device, level }, transports: ['websocket'], reconnection: false })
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

test('[SYNC-01] le meneur écrit, le suiveur reçoit, et le bureau reprend la main', async () => {
  const phone = join_('phone')
  expect(await phone.next()).toMatchObject({ revision: 0, data: null, leader: true })
  expect(await phone.push('a')).toEqual({ ok: true, revision: 1 })

  const desktop = join_('desktop')
  expect(await desktop.next()).toMatchObject({ revision: 1, data: 'a', leader: true })
  expect((await phone.next()).leader).toBe(false)
  expect(await phone.push('b')).toEqual({ ok: false, reason: 'not-leader' })

  await desktop.push('c')
  expect(await phone.next()).toMatchObject({ revision: 2, data: 'c', leader: false })

  const relayed = new Promise((resolve) => desktop.socket.once('relay', resolve))
  phone.socket.emit('relay', { kind: 'name', name: 'Léa' })
  expect(await relayed).toMatchObject({ body: { kind: 'name', name: 'Léa' } })

  desktop.socket.disconnect()
  expect(await phone.next()).toMatchObject({ revision: 2, data: 'c', leader: true })
})

test('[SYNC-01] le téléphone prend la main quand le PC est inactif, et la rend', async () => {
  const desktop = join_('desktop')
  expect((await desktop.next()).leader).toBe(true)
  const phone = join_('phone')
  expect((await phone.next()).leader).toBe(false)
  desktop.socket.emit('idle', true)
  expect((await phone.next()).leader).toBe(true)
  expect((await desktop.next()).leader).toBe(false)
  desktop.socket.emit('idle', false)
  expect((await desktop.next()).leader).toBe(true)
  expect((await phone.next()).leader).toBe(false)
  // Tous deux délaissés : le PC garde la main.
  phone.socket.emit('idle', true)
  desktop.socket.emit('idle', true)
  await new Promise((r) => setTimeout(r, 100))
  expect((desktop.inbox.at(-1)?.leader ?? true)).toBe(true)
})

test('[SYNC-01] les créatures restées sur le PC délaissé rejoignent le téléphone', async () => {
  const key = 'un-code-pour-suivre-le-telephone'
  const pc = screen_('desktop', 'ecran-pc-001', key)
  await pc.until(() => pc.spaces.length > 0)
  const phone = screen_('phone', 'ecran-tel-01', key)
  await phone.world((w) => w.screens.length === 2)
  // Rappelée sur le PC : sa place y est retenue, sans ordre.
  pc.socket.emit('recall', { id: 1 })
  await new Promise((r) => setTimeout(r, 150))
  pc.socket.emit('idle', true)
  await phone.world((w) => w.home === 'ecran-tel-01' && w.places['1'] === undefined)
})

test("[SRV-01] la sauvegarde survit et le code n'est pas écrit sur le disque", async () => {
  const desktop = join_('desktop')
  expect((await desktop.next()).data).toBe('c')
  for (const file of await readdir(dataDir)) {
    expect(file).not.toContain(KEY)
    expect(await readFile(join(dataDir, file), 'utf8')).not.toContain(KEY)
  }
})

test('[AMI-06] un code de rencontre ne se devine pas avec des espaces jetables', async () => {
  const ana = join_('phone')
  await ana.next()
  const { code } = await ana.socket.emitWithAck('meet-open', { gift: 'hello' })
  // Rien d'enregistré sous ce code : même le bon numéro est refusé.
  const stranger = join_('phone', 'un-code-jetable-jamais-enregistre')
  await stranger.next()
  expect(await stranger.socket.emitWithAck('meet-join', { code, gift: 'hello' })).toEqual({
    ok: false,
    reason: 'unknown',
  })
})

test('[SRV-01] refuse un code trop court, un appareil inconnu et les espaces en trop', async () => {
  expect(await refused('desktop', 'court')).toBe('bad-key')
  expect(await refused('grille-pain', KEY)).toBe('bad-device')
  // L'ancienne extension VS Code, restée installée, ne doit plus rien faire vivre.
  expect(await refused('vscode', KEY)).toBe('bad-device')
  const late = join_('desktop', 'un-code-ouvert-avant-le-plein-0')
  await late.next()
  const second = join_('desktop', 'un-deuxieme-code-assez-long-000')
  await second.next()
  // Se connecter sans rien enregistrer ne prend pas de place.
  expect(await second.push('z')).toMatchObject({ ok: true })
  const third = join_('desktop', 'encore-un-code-assez-long-0000')
  await third.next()
  expect(await third.push('z')).toMatchObject({ ok: true })
  expect(await late.push('z')).toEqual({ ok: false, reason: 'full' })
  expect(await refused('desktop', 'un-quatrieme-code-assez-long-00')).toBe('full')
})

test('[SRV-01] sans réglage, le serveur ouvre 50 espaces', () => {
  const set = process.env.MAX_SPACES
  delete process.env.MAX_SPACES
  expect(config().maxSpaces).toBe(50)
  if (set !== undefined) process.env.MAX_SPACES = set
})

test('[SRV-01] une sauvegarde trop grosse est refusée', async () => {
  const desktop = join_('desktop')
  await desktop.next()
  expect(await desktop.push('x'.repeat(1_100_000))).toEqual({ ok: false, reason: 'invalid' })
})

test('un meneur élu pendant une écriture le reste', async () => {
  const phone = join_('phone')
  await phone.next()
  const writing = phone.push('d')
  const desktop = join_('desktop')
  const first = await desktop.next()
  await writing
  await new Promise((r) => setTimeout(r, 100))
  const last = desktop.inbox.at(-1) ?? first
  expect(last.leader).toBe(true)
})

test("[AMI-01] deux amis ne se voient qu'après s'être ajoutés l'un l'autre", async () => {
  const open = async (key: string) => {
    const device = join_('desktop', key)
    const seen: unknown[][] = []
    device.socket.on('visitors', (v: unknown[]) => seen.push(v))
    const { friendCode } = await device.next()
    await device.push('p')
    const publish = async (name: string, friends: string[]) => {
      const creatures = [{ species: 'cat', stage: 'child', variant: 'rare', aptitudes: ['code'], x: 1 }]
      device.socket.emit('profile', { name, friends, creatures })
      await new Promise((r) => setTimeout(r, 150))
    }
    return { device, seen, friendCode, publish }
  }
  const ana = await open(KEY)
  const bob = await open('un-deuxieme-code-assez-long-000')
  await ana.publish('Ana', [bob.friendCode])
  expect(bob.seen.at(-1) ?? []).toEqual([])
  await bob.publish('Bob', [ana.friendCode])
  // Amis, mais personne n'a encore été envoyé.
  // La pause de `publish` ne garantit pas l'arrivée du message sur une machine chargée.
  await expect.poll(() => ana.seen.at(-1)).toEqual([{ code: bob.friendCode, name: 'Bob', creatures: [], online: true }])
  await expect.poll(() => bob.seen.at(-1)).toMatchObject([{ name: 'Ana' }])
})

/** Un écran qui suit la rangée ; `world()` attend le prochain état qui convient. */
function screen_(device: string, screen: string, key: string) {
  const socket = io(URL, { auth: { key, device, screen }, transports: ['websocket'], reconnection: false })
  sockets.push(socket)
  let last: any
  let seen: any[] = []
  socket.on('world', (w) => (last = w))
  socket.on('visitors', (v) => (seen = v))
  const spaces: SpaceMessage[] = []
  socket.on('space', (m: SpaceMessage) => spaces.push(m))
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 150; i++) {
      if (ok()) return
      await new Promise((r) => setTimeout(r, 20))
    }
    throw new Error(`jamais vu : ${JSON.stringify({ last, seen })}`)
  }
  return {
    socket,
    spaces,
    until,
    world: async (ok: (w: any) => boolean) => {
      await until(() => !!last && ok(last))
      return last
    },
    visitors: () => seen,
  }
}

test('[DEP-02] une créature passe de bord en bord, sous ordre ou non', async () => {
  const key = 'encore-un-code-assez-long-0000'
  const pc = screen_('desktop', 'ecran-pc-1', key)
  await pc.world((w) => w.home === 'ecran-pc-1')
  const phone = screen_('phone', 'ecran-tel-1', key)
  await pc.world((w) => w.screens.length === 2)

  // Seul l'écran qui la porte peut la faire passer.
  phone.socket.emit('cross', { id: 1, to: 'ecran-pc-1' })
  pc.socket.emit('cross', { id: 1, to: 'ecran-tel-1' })
  await phone.world((w) => w.places['1'] === 'ecran-tel-1')

  pc.socket.emit('send', { id: 1, to: 'ecran-pc-1', minutes: 0.005 })
  expect((await phone.world((w) => w.pins['1'])).pins['1'].left).toBeGreaterThan(0)
  phone.socket.emit('cross', { id: 1, to: 'ecran-pc-1' })
  await pc.world((w) => !w.places['1'])
  // L'ordre échu s'efface.
  await pc.world((w) => !w.pins['1'])

  pc.socket.emit('order', { screens: ['ecran-tel-1', 'ecran-pc-1'] })
  await pc.world((w) => w.screens[0].id === 'ecran-tel-1')

  // Page masquée : ce qu'elle portait rentre.
  pc.socket.emit('cross', { id: 2, to: 'ecran-tel-1' })
  await pc.world((w) => w.places['2'] === 'ecran-tel-1')
  phone.socket.emit('present', false)
  await pc.world((w) => w.screens.length === 1 && !w.places['2'])
})

test('[AMI-03] [DEP-03] on envoie une créature chez un ami, puis on la rappelle', async () => {
  const open = async (key: string, screen: string) => {
    const device = screen_('desktop', screen, key)
    await device.until(() => device.spaces.length > 0)
    await device.socket.emitWithAck('push', { data: 'p' })
    return { ...device, code: device.spaces[0]!.friendCode }
  }
  const ana = await open(KEY, 'ecran-ana-1')
  const bob = await open('un-deuxieme-code-assez-long-000', 'ecran-bob-1')
  const profile = (name: string, friend: string) => ({
    name,
    friends: [friend],
    creatures: [{ id: 7, species: 'cat', stage: 'child', variant: 'rare', aptitudes: [] }],
  })
  ana.socket.emit('profile', profile('Ana', bob.code))
  bob.socket.emit('profile', profile('Bob', ana.code))
  await ana.until(() => ana.visitors().length === 1)

  ana.socket.emit('send', { id: 7, to: `friend:${bob.code}`, minutes: null })
  await ana.world((w) => w.pins['7'])
  // Pas encore arrivée : elle doit d'abord passer le bord.
  expect(bob.visitors()[0]?.creatures ?? []).toEqual([])
  ana.socket.emit('cross', { id: 7, to: `friend:${bob.code}` })
  await bob.until(() => bob.visitors()[0]?.creatures.length === 1)
  await ana.world((w) => w.places['7'] === `friend:${bob.code}`)

  ana.socket.emit('recall', { id: 7 })
  await bob.until(() => bob.visitors()[0]?.creatures.length === 0)
  await ana.world((w) => !w.places['7'] && !w.pins['7'])

  // Bob retire Ana : ce qu'elle avait chez lui rentre tout seul.
  ana.socket.emit('send', { id: 7, to: `friend:${bob.code}`, minutes: null })
  await ana.world((w) => w.pins['7'])
  ana.socket.emit('cross', { id: 7, to: `friend:${bob.code}` })
  await ana.world((w) => w.places['7'] === `friend:${bob.code}`)
  bob.socket.emit('profile', { ...profile('Bob', ana.code), friends: [] })
  await ana.world((w) => !w.places['7'] && !w.pins['7'])

  // L'hôte la renvoie, même si son maître est parti entre-temps.
  bob.socket.emit('profile', profile('Bob', ana.code))
  await ana.until(() => ana.visitors().length === 1)
  ana.socket.emit('send', { id: 7, to: `friend:${bob.code}`, minutes: null })
  await ana.world((w) => w.pins['7'])
  ana.socket.emit('cross', { id: 7, to: `friend:${bob.code}` })
  await bob.until(() => bob.visitors()[0]?.creatures.length === 1)
  ana.socket.disconnect()
  bob.socket.emit('dismiss', { code: ana.code, id: 7 })
  await bob.until(() => bob.visitors()[0]?.creatures.length === 0)
  const back = screen_('desktop', 'ecran-ana-1', KEY)
  await back.world((w) => !w.places['7'] && !w.pins['7'])
})

test('[AMI-06] deux appareils se rencontrent par un code, une seule fois', async () => {
  const open = async (key: string) => {
    const device = join_('phone', key)
    const { friendCode } = await device.next()
    await device.push('p')
    return { ...device, friendCode }
  }
  const ana = await open(KEY)
  const bob = await open('un-deuxieme-code-assez-long-000')
  const { code } = await ana.socket.emitWithAck('meet-open', { gift: 'treat' })
  expect(code).toMatch(/^\d{4}$/)
  // Pas avec soi-même.
  expect(await ana.socket.emitWithAck('meet-join', { code, gift: 'hello' })).toMatchObject({ ok: false })
  const got = new Promise((resolve) => ana.socket.once('met', resolve))
  expect(await bob.socket.emitWithAck('meet-join', { code, gift: 'ball' })).toMatchObject({
    ok: true,
    met: { code: ana.friendCode, gift: 'treat' },
  })
  expect(await got).toMatchObject({ code: bob.friendCode, gift: 'ball' })
  expect(await bob.socket.emitWithAck('meet-join', { code, gift: 'ball' })).toEqual({
    ok: false,
    reason: 'unknown',
  })
})

test('les notifications demandent un espace enregistré et un service de push connu', async () => {
  const body = (endpoint: string) => ({
    subscription: { endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } },
    max: 1,
    zone: 'Europe/Paris',
  })
  const call = (method: string, json: unknown, key = KEY) =>
    fetch(`${URL}/alertes`, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(json),
    }).then((r) => r.status)
  const { key: publicKey } = await (await fetch(`${URL}/alertes/cle`)).json()
  expect(publicKey).toHaveLength(87)

  const good = 'https://fcm.googleapis.com/fcm/send/essai'
  expect(await call('PUT', body('https://127.0.0.1/x'))).toBe(400)
  expect(await call('PUT', body(good), 'un-code-jamais-enregistre-123456')).toBe(404)
  const device = join_('desktop')
  await device.next()
  await device.push('{}')
  expect(await call('PUT', body(good))).toBe(200)
  const saved = async () =>
    (await Promise.all((await readdir(dataDir)).filter((f) => f.endsWith('.json')).map((f) => readFile(join(dataDir, f), 'utf8')))).join()
  expect(await saved()).toContain(good)
  expect(await call('DELETE', { endpoint: good })).toBe(200)
  expect(await saved()).not.toContain(good)
})

test('[SYNC-01] à rang égal, la page visible mène plutôt que la page masquée', async () => {
  const key = KEY
  const hidden = join_('phone', key)
  expect((await hidden.next()).leader).toBe(true)
  const seen = join_('phone', key)
  expect((await seen.next()).leader).toBe(false)
  hidden.socket.emit('present', false)
  expect((await seen.next()).leader).toBe(true)
})

test('[SYNC-01] le plus à jour mène : un PC en retard ne reprend pas la main', async () => {
  const connect = (device: string, level?: number) => {
    const socket = io(URL, { auth: { key: KEY, device, level }, transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    return new Promise<SpaceMessage>((resolve) => socket.once('space', resolve))
  }
  // La version d'avant n'annonce aucun niveau.
  expect((await connect('desktop')).leader).toBe(true)
  expect((await connect('phone', 1)).leader).toBe(true)
  expect((await connect('desktop')).leader).toBe(false)
})

/** Une partie à une créature, telle qu'un appareil l'envoie. */
const party = (playerXp: number, ...xps: number[]) =>
  JSON.stringify({
    state: {
      playerXp,
      creatures: xps.map((xp, i) => ({ id: i + 1, species: 'cat', variant: 'common', egg: 'common', shell: 1, xp })),
    },
  })

test('[SYNC-06] une version plus ancienne que la dernière écriture est refusée', async () => {
  // L'espace des premiers tests : le serveur d'essai n'en ouvre que trois.
  const key = KEY
  const recent = join_('desktop', key, 8)
  expect((await recent.next()).leader).toBe(true)
  expect(await recent.push(party(500, 500))).toMatchObject({ ok: true })
  recent.socket.disconnect()
  await new Promise((r) => setTimeout(r, 100))

  const old = join_('desktop', key, 7)
  expect(await old.next()).toMatchObject({ leader: true, outdated: true })
  expect(await old.push(party(900, 900))).toEqual({ ok: false, reason: 'outdated' })
  old.socket.disconnect()
  await new Promise((r) => setTimeout(r, 100))

  const updated = join_('desktop', key, 8)
  const message = await updated.next()
  expect(message).toMatchObject({ data: party(500, 500) })
  expect(message.outdated).toBeUndefined()
})

test('[SYNC-07] un envoi où l’XP baisse est refusé, pas une créature partie', async () => {
  const device = join_('desktop', KEY, 8)
  await device.next()
  expect(await device.push(party(600, 500, 10))).toMatchObject({ ok: true })
  const behind = { ok: false, reason: 'behind', data: party(600, 500, 10) }
  expect(await device.push(party(599, 500, 10))).toEqual(behind)
  expect(await device.push(party(600, 499, 10))).toEqual(behind)
  // L'œuf offert n'est plus là : rien à redire.
  expect(await device.push(party(600, 500))).toMatchObject({ ok: true })
})

test('[CPT-07] montre une partie enregistrée à qui a son code, sans rien créer', async () => {
  const peek = async (key: string) =>
    (await fetch(`${URL}/partie`, { headers: { Authorization: `Bearer ${key}` } })).json()
  expect(await peek('code-jamais-vu-'.repeat(3))).toEqual({ data: null, level: 0 })
  expect(await peek('court')).toEqual({ data: null, level: 0 })
  expect(typeof (await peek(KEY)).data).toBe('string')
})
