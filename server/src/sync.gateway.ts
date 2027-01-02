import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets'
import type { OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit } from '@nestjs/websockets'
import type { OnModuleDestroy } from '@nestjs/common'
import type { Server, Socket } from 'socket.io'
import { randomUUID } from 'node:crypto'
import { Accounts, type Identity } from './accounts.js'
import { MAX_WATCHERS, decide, parseWatcher, type Watcher } from './alerts.js'
import { config } from './config.js'
import { friendCode, parseProfile, type FriendView, type Profile } from './friends.js'
import { hasRoomFor, MAX_RECEIVED, parseGift, type Parcel } from './gifts.js'
import { lowered } from './guard.js'
import { chooseLeader, type Member } from './leader.js'
import { Meetings, isGift, type Gift } from './meetings.js'
import {
  MAX_DATA_BYTES,
  MAX_RELAY_BYTES,
  MIN_KEY_LENGTH,
  RANK,
  type Device,
  type GiftReply,
  type MeetReply,
  type Met,
  type PushReply,
  type SpaceMessage,
} from './protocol.js'
import { Push } from './push.js'
import { Store, type Stored } from './store.js'
import { summarize } from './summary.js'
import {
  SCREEN_ID,
  creatureId,
  cross,
  describe,
  expire,
  friendOf,
  recall,
  row,
  see,
  send,
  type Screen,
  type World,
} from './world.js'

export interface SignIn {
  result: 'linked' | 'resume' | 'no-game' | 'game-taken'
  egg?: 'sent' | 'already' | 'not-member'
  /** `resume` : le code de la partie que le compte garde. */
  key?: string
}

interface Device_ extends Member {
  /** Absent des anciens clients, qui ne montrent pas de rangée d'écrans. */
  screen?: string
  /** Faux quand sa vue est repliée ou sa page masquée. */
  present: boolean
}

interface Space {
  id: string
  stored: Stored
  members: Map<string, Device_>
  world: World
  leader: string | null
  /** Ce que les amis savent de sa présence. */
  online: boolean
  /** Les écritures d'un même espace se suivent. */
  writing: Promise<unknown>
}

@WebSocketGateway({
  // Les clients (application, extension, téléphone) n'utilisent aucun cookie :
  // le code de synchro est la seule autorisation.
  cors: { origin: true },
  maxHttpBufferSize: MAX_RELAY_BYTES + 1024,
})
export class SyncGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy {
  private readonly store = new Store(config().dataDir, config().maxSpaces)
  private readonly spaces = new Map<string, Promise<Space>>()

  private readonly address = config().address
  /** Absent : les comptes ne sont pas réglés sur ce serveur. */
  readonly accounts = (() => {
    const { discord, dataDir } = config()
    return discord && new Accounts(discord, dataDir)
  })()
  /** Les connexions à un compte passent une par une : un seul œuf, une seule partie. */
  private signing: Promise<unknown> = Promise.resolve()

  private server: Server | undefined
  private readonly meetings = new Meetings()
  private readonly clock = setInterval(() => void this.expireAll(), 1000)
  private readonly pusher = new Push(config().dataDir, config().vapidSubject)
  /** Après un envoi raté, on laisse le service de push souffler. */
  private readonly retryAt = new Map<string, number>()
  /** Pour ce qui attendait le matin, même sans aucun appareil connecté. */
  private readonly reminders = setInterval(() => void this.notifyAll(), 5 * 60_000)

  onModuleDestroy() {
    clearInterval(this.clock)
    clearInterval(this.reminders)
  }

  pushKey(): Promise<string> {
    return this.pusher.publicKey()
  }

  /** La page du téléphone demande à être prévenue. */
  async watch(key: string, body: unknown): Promise<'ok' | 'unknown' | 'invalid'> {
    const watcher = parseWatcher(body)
    if (!watcher) return 'invalid'
    const space = await this.saved(key)
    if (!space) return 'unknown'
    await this.editWatchers(space, (list) => {
      const known = list.find((w) => w.endpoint === watcher.endpoint)
      // Rouvrir l'appli ne remet pas le compte du jour à zéro.
      const next = { ...known, ...watcher }
      const data = summarize(space.stored.data)
      if (data) next.seen = data
      // Ce qui attend déjà n'est pas une nouvelle pour un nouvel abonné.
      if (!known) next.parcels = (space.stored.parcels ?? []).map((p) => p.id)
      return [...list.filter((w) => w !== known), next].slice(-MAX_WATCHERS)
    })
    return 'ok'
  }

  async unwatch(key: string, endpoint: unknown): Promise<void> {
    const space = await this.saved(key)
    if (space) await this.editWatchers(space, (list) => list.filter((w) => w.endpoint !== endpoint))
  }

  /** La sauvegarde d'un code et la version qui l'a écrite ; `null` : aucune partie. */
  async peek(key: string): Promise<{ data: string | null; level: number }> {
    const space = await this.saved(key)
    return { data: space?.stored.data ?? null, level: space?.stored.level ?? 0 }
  }

  /** Un espace déjà enregistré : un code inconnu ne crée rien. */
  private async saved(key: string): Promise<Space | null> {
    if (key.length < MIN_KEY_LENGTH || key.length > 200) return null
    const id = Store.id(key)
    if (!this.spaces.has(id) && !(await this.store.read(id)).revision) return null
    const space = await this.space(id)
    return space.stored.revision ? space : null
  }

  private editWatchers(space: Space, edit: (list: Watcher[]) => Watcher[]): Promise<unknown> {
    const written = space.writing.then(async () => {
      const before = space.stored.watchers ?? []
      const watchers = edit(before)
      if (watchers.length === before.length && watchers.every((w, i) => w === before[i])) return
      const next = { ...space.stored, watchers }
      await this.store.write(space.id, next)
      space.stored = next
    })
    space.writing = written.catch((error) => console.error('Écriture impossible', error))
    return written
  }

  /** Compare la créature à ce que chaque téléphone en savait. */
  private async notify(space: Space): Promise<void> {
    if (!space.stored.watchers?.length) return
    const now = summarize(space.stored.data)
    const parcels = space.stored.parcels ?? []
    if (!now && !parcels.length) return
    const due: { before: Watcher; watcher: Watcher; message: string; topic?: string }[] = []
    try {
      await this.editWatchers(space, (list) =>
        list.map((w) => {
          if ((this.retryAt.get(w.endpoint) ?? 0) > Date.now()) return w
          const visible = [...space.members.values()].some((m) => m.present && !!w.screen && m.screen === w.screen)
          const { watcher, message, topic } = decide(w, now, new Date(), visible, parcels)
          if (message) due.push({ before: w, watcher, message, topic })
          return watcher
        }),
      )
      for (const { before, watcher, message, topic } of due) {
        const result = await this.pusher.send(watcher, message, topic)
        if (result === 'gone') {
          await this.editWatchers(space, (list) => list.filter((w) => w.endpoint !== watcher.endpoint))
        } else if (result === 'failed') {
          // Rien n'est parti : la nouvelle reste à annoncer et ne compte pas.
          this.retryAt.set(watcher.endpoint, Date.now() + 5 * 60_000 - 1000)
          await this.editWatchers(space, (list) => list.map((w) => (w === watcher ? before : w)))
        }
      }
    } catch (error) {
      console.error('Notifications', error)
    }
  }

  private async notifyAll() {
    for (const id of await this.store.ids().catch(() => [])) {
      // Un espace illisible ne prive pas les autres.
      try {
        const open = this.spaces.get(id)
        if (open) await this.notify(await open)
        else if ((await this.store.read(id)).watchers?.length) await this.notify(await this.space(id))
      } catch (error) {
        console.error('Notifications', error)
      }
    }
  }

  /** Relie le compte à la partie de cet appareil, ou rend celle qu'il garde déjà. */
  signIn(who: Identity, key: string): Promise<SignIn> {
    const done = this.signing.then(() => this.attach(who, key))
    this.signing = done.catch(() => {})
    return done
  }

  private async attach(who: Identity, key: string): Promise<SignIn> {
    const accounts = this.accounts!
    const account = await accounts.read(who.id)
    const kept = accounts.open(account.sealed)
    let space = kept ? await this.saved(kept) : null
    let result: 'linked' | 'resume' = 'linked'
    if (space) {
      if (kept !== key) result = 'resume'
    } else {
      space = await this.saved(key)
      if (!space) return { result: 'no-game' }
      const owner = space.stored.account
      // Une partie n'a qu'un compte ; celui d'avant, retiré ou illisible, ne compte plus.
      if (owner && owner !== who.id && accounts.open((await accounts.read(owner)).sealed)) {
        return { result: 'game-taken' }
      }
      account.sealed = accounts.seal(key)
      await accounts.write(who.id, account)
    }
    await this.editSpace(space, { account: who.id })
    let egg: SignIn['egg'] = account.egg || space.stored.welcomed ? 'already' : 'not-member'
    if (egg === 'not-member' && who.member) {
      const parcel: Parcel = { id: randomUUID(), from: 'discord', name: 'Discord', gift: { kind: 'welcome' } }
      // Noté d'abord sur le compte : un arrêt entre les deux ne doit pas en donner deux.
      await accounts.write(who.id, { ...account, egg: true })
      const sent = await this.editParcels(space, (list) => [...list, parcel], undefined, { welcomed: true })
      if (!sent.ok) {
        await accounts.write(who.id, account)
        throw new Error('œuf non écrit')
      }
      egg = 'sent'
    }
    return { result, egg, ...(result === 'resume' && { key: kept! }) }
  }

  async account(key: string): Promise<{ linked: boolean; egg: boolean }> {
    const space = await this.saved(key)
    const id = space?.stored.account
    if (!id) return { linked: false, egg: !!space?.stored.welcomed }
    const account = await this.accounts!.read(id)
    return { linked: !!this.accounts!.open(account.sealed), egg: !!(account.egg || space.stored.welcomed) }
  }

  /** Retire le compte : il n'en reste que la mémoire de l'œuf donné. */
  forget(key: string): Promise<void> {
    const done = this.signing.then(async () => {
      const space = await this.saved(key)
      const id = space?.stored.account
      if (!space || !id) return
      const { egg } = await this.accounts!.read(id)
      await this.accounts!.write(id, egg ? { egg } : {})
      await this.editSpace(space, { account: undefined })
    })
    this.signing = done.catch(() => {})
    return done
  }

  private editSpace(space: Space, patch: Partial<Stored>): Promise<void> {
    const written = space.writing.then(async () => {
      const next = { ...space.stored, ...patch }
      await this.store.write(space.id, next)
      space.stored = next
    })
    space.writing = written.catch((error) => console.error('Écriture impossible', error))
    return written
  }

  afterInit(server: Server) {
    this.server = server
    server.use((socket, next) => {
      const { key, device, screen, level } = socket.handshake.auth as Record<string, unknown>
      if (typeof key !== 'string' || key.length < MIN_KEY_LENGTH || key.length > 200) {
        return next(new Error('bad-key'))
      }
      if (typeof device !== 'string' || !Object.hasOwn(RANK, device)) {
        return next(new Error('bad-device'))
      }
      const id = Store.id(key)
      this.store.hasRoom(id).then(
        async (room) => {
          if (!room) return next(new Error('full'))
          await this.space(id)
          socket.data = {
            id,
            device,
            screen: typeof screen === 'string' && SCREEN_ID.test(screen) ? screen : undefined,
            level: Number.isInteger(level) && (level as number) > 0 ? Math.min(level as number, 1000) : 0,
          }
          next()
        },
      ).catch(() => next(new Error('storage')))
    })
  }

  async handleConnection(socket: Socket) {
    const space = await this.space(socket.data.id as string)
    if (socket.disconnected) return
    const screen = socket.data.screen as string | undefined
    const level = socket.data.level as number
    space.members.set(socket.id, { id: socket.id, device: socket.data.device as Device, screen, present: true, level })
    await socket.join(socket.data.id as string)
    this.elect(space, socket)
    socket.emit('space', this.message(space, socket.id))
    socket.emit('visitors', await this.visitors(space))
    socket.emit('parcels', space.stored.parcels ?? [])
    if (screen && see(space.world, screen, this.connected(space))) void this.keep(space)
    await this.prune(space)
    this.tell(space)
    await this.announce(space)
  }

  async handleDisconnect(socket: Socket) {
    const space = await this.space(socket.data.id as string)
    const member = space.members.get(socket.id)
    if (!space.members.delete(socket.id)) return
    this.elect(space)
    this.leave(space, member?.screen)
    this.tell(space)
    await this.announce(space)
    // Un code essayé sans rien enregistrer ne laisse rien derrière lui.
    if (!space.members.size && !space.stored.revision) this.spaces.delete(socket.data.id as string)
  }

  @SubscribeMessage('push')
  async push(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<PushReply> {
    const space = await this.space(socket.data.id as string)
    const data = (body as { data?: unknown } | null)?.data
    if (typeof data !== 'string' || Buffer.byteLength(data) > MAX_DATA_BYTES) {
      return { ok: false, reason: 'invalid' }
    }
    if (space.leader !== socket.id) return { ok: false, reason: 'not-leader' }
    const id = socket.data.id as string
    // Les envois d'un espace passent un par un ; rien n'est publié avant le disque.
    const written = space.writing.then(async (): Promise<PushReply> => {
      // Une vieille version effacerait ce qu'elle ne connaît pas.
      if (this.outdated(space, socket)) return { ok: false, reason: 'outdated' }
      const loss = lowered(space.stored.data, data)
      if (loss) {
        // Sans le code ni le pseudo : le début de l'empreinte suffit à s'y retrouver.
        console.warn(`Envoi refusé, XP en baisse (espace ${id.slice(0, 8)}, niveau ${socket.data.level}) : ${loss}`)
        return { ok: false, reason: 'behind', data: space.stored.data! }
      }
      const level = Math.max(space.stored.level ?? 0, socket.data.level as number)
      const next = { ...space.stored, revision: space.stored.revision + 1, data, level }
      try {
        if (!(await this.store.write(id, next))) return { ok: false, reason: 'full' }
      } catch (error) {
        console.error('Écriture impossible', error)
        return { ok: false, reason: 'storage' }
      }
      space.stored = next
      // Le meneur a pu changer pendant l'écriture : chacun reçoit son rôle actuel.
      for (const member of space.members.keys()) {
        if (member !== socket.id) this.server?.to(member).emit('space', this.message(space, member))
      }
      return { ok: true, revision: next.revision }
    })
    space.writing = written
    void written.then(async (reply) => {
      if (reply.ok) await this.notify(space)
    })
    return written
  }

  /** Le meneur publie ce que ses amis peuvent voir. */
  @SubscribeMessage('profile')
  async profile(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const profile = parseProfile(body)
    // Les anciens clients n'envoient pas de numéro : rien à envoyer chez un ami.
    // Rien avant la première sauvegarde : un profil seul ne crée pas d'espace.
    if (!profile || space.leader !== socket.id) return
    const written = space.writing.then(async (): Promise<Profile | null | undefined> => {
      if (!space.stored.revision || this.outdated(space, socket)) return
      const before = space.stored.profile ?? null
      if (JSON.stringify(before) === JSON.stringify(profile)) return
      const next = { ...space.stored, profile }
      try {
        await this.store.write(space.id, next)
      } catch (error) {
        console.error('Écriture impossible', error)
        return
      }
      space.stored = next
      return before
    })
    space.writing = written
    const before = await written
    if (before === undefined) return
    // Hors de la file d'écriture : un ami illisible ne doit pas bloquer les envois.
    try {
      // Cet espace et ses amis connectés, anciens comme nouveaux.
      const codes = new Set([...(before?.friends ?? []), ...profile.friends, friendCode(space.id)])
      for (const other of this.spaces.values()) {
        const target = await other
        if (!target.members.size || !codes.has(friendCode(target.id))) continue
        // Un ami retiré, d'un côté ou de l'autre : celle qui était chez lui rentre.
        if (await this.prune(target)) this.tell(target)
        this.server?.to(target.id).emit('visitors', await this.visitors(target))
      }
    } catch (error) {
      console.error('Amis illisibles', error)
    }
  }

  /** Gestes et activité d'un suiveur, remis au meneur sans être lus ni gardés. */
  @SubscribeMessage('relay')
  async relay(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    if (!space.leader || space.leader === socket.id || !body || typeof body !== 'object') return
    if (Buffer.byteLength(JSON.stringify(body)) > MAX_RELAY_BYTES) return
    socket.nsp.to(space.leader).emit('relay', { from: socket.id, body })
  }

  /** La créature passe le bord de l'écran qui la porte. */
  @SubscribeMessage('cross')
  async cross(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const { id, to } = (body ?? {}) as { id?: unknown; to?: unknown }
    const from = space.members.get(socket.id)?.screen
    if (!from || !creatureId(id) || typeof to !== 'string') return
    const friend = friendOf(to)
    if (!cross(space.world, this.screens(space), this.home(space), from, id, to)) return
    this.tell(space)
    if (friend) {
      await this.keep(space)
      await this.showTo(friend)
    }
  }

  /** « Va là », pour un temps ou jusqu'à nouvel ordre. */
  @SubscribeMessage('send')
  async send(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const { id, to, minutes } = (body ?? {}) as { id?: unknown; to?: unknown; minutes?: unknown }
    if (!creatureId(id) || typeof to !== 'string') return
    if (minutes !== null && typeof minutes !== 'number') return
    const friend = friendOf(to)
    // Chez un ami seulement si vous vous êtes ajoutés tous les deux ; absent, elle l'attend.
    if (friend && !(await this.mutual(space, friend))) return
    const before = friendOf(space.world.pins[id]?.to ?? '')
    if (!send(space.world, id, to, minutes, Date.now())) return
    this.tell(space)
    await this.keep(space)
    if (before) await this.showTo(before)
  }

  @SubscribeMessage('recall')
  async recall(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const { id } = (body ?? {}) as { id?: unknown }
    const screen = space.members.get(socket.id)?.screen
    if (!screen || !creatureId(id)) return
    const before = friendOf(space.world.pins[id]?.to ?? '')
    recall(space.world, id, screen)
    this.tell(space)
    await this.keep(space)
    if (before) await this.showTo(before)
  }

  /** « Rentre chez toi » : l'hôte renvoie la créature d'un ami, qui perd son ordre. */
  @SubscribeMessage('dismiss')
  async dismiss(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const { code, id } = (body ?? {}) as { code?: unknown; id?: unknown }
    if (!creatureId(id)) return
    // Un ami réciproque seulement, et une créature arrivée chez nous : rien d'autre.
    if (!(await this.visitors(space)).some((f) => f.code === code)) return
    const owner = (await this.store.ids()).find((other) => friendCode(other) === code)
    if (!owner) return
    // Son maître est peut-être absent : on ouvre son espace pour lever l'ordre.
    const target = await this.space(owner)
    const pin = target.world.pins[id]
    if (!pin?.arrived || pin.to !== `friend:${friendCode(space.id)}`) return
    delete target.world.pins[id]
    target.world.places.delete(id)
    this.tell(target)
    await this.keep(target)
    await this.showTo(friendCode(space.id))
  }

  /** Nouvel ordre de la rangée, choisi dans les réglages. */
  @SubscribeMessage('order')
  async order(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const screens = (body as { screens?: unknown } | null)?.screens
    if (!Array.isArray(screens)) return
    const known = space.world.order
    const next = [...new Set(screens)].filter((s): s is string => known.includes(s as string))
    // Ceux qu'on ne nous cite pas (absents) restent, au bout.
    space.world.order.splice(0, known.length, ...next, ...known.filter((s) => !next.includes(s)))
    this.tell(space)
    await this.keep(space)
  }

  /** Une vue repliée ou une page masquée n'est plus un écran. */
  @SubscribeMessage('present')
  async present(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const member = space.members.get(socket.id)
    if (!member || typeof body !== 'boolean' || member.present === body) return
    member.present = body
    if (!body) this.leave(space, member.screen)
    this.elect(space)
    this.tell(space)
    await this.announce(space)
  }

  /** Plus personne devant cet appareil, ou quelqu'un de retour : le meneur peut changer. */
  @SubscribeMessage('idle')
  async idle(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const member = space.members.get(socket.id)
    if (!member || typeof body !== 'boolean' || !!member.idle === body) return
    member.idle = body
    this.elect(space)
    // Délaissé au profit d'un autre : celles qui s'y trouvaient sans ordre le suivent.
    const leader = space.members.get(space.leader ?? '')
    if (body && member.screen && leader?.screen !== member.screen) {
      for (const [creature, place] of space.world.places) {
        if (place === member.screen && !space.world.pins[creature]) space.world.places.delete(creature)
      }
    }
    // L'accueil suit le meneur : créatures à la maison et visiteurs avec lui.
    this.tell(space)
  }

  /** « Voici mon code » : à montrer à la personne à côté. */
  @SubscribeMessage('meet-open')
  meetOpen(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): MeetReply {
    const gift = (body as { gift?: unknown } | null)?.gift
    if (!isGift(gift)) return { ok: false, reason: 'unknown' }
    return { ok: true, code: this.meetings.open(socket.data.id as string, socket.id, gift, Date.now()) }
  }

  /** Le code de l'autre : chacun reçoit le code d'ami et le cadeau de l'autre. */
  @SubscribeMessage('meet-join')
  async meetJoin(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<MeetReply> {
    const { code, gift } = (body ?? {}) as { code?: unknown; gift?: unknown }
    if (typeof code !== 'string' || !isGift(gift)) return { ok: false, reason: 'unknown' }
    const id = socket.data.id as string
    // Un espace jamais enregistré ne coûte rien à créer : en changer à volonté
    // remettrait le compte des essais à zéro et laisserait deviner le code.
    if (!(await this.space(id)).stored.revision) return { ok: false, reason: 'unknown' }
    const offer = this.meetings.join(id, code, Date.now())
    if (typeof offer === 'string') return { ok: false, reason: offer }
    const host = this.server?.sockets.sockets.get(offer.socket)
    if (!host) return { ok: false, reason: 'gone' }
    host.emit('met', await this.met(id, gift))
    return { ok: true, met: await this.met(offer.space, offer.gift) }
  }

  /** Un cadeau pour un ami réciproque : il l'attend, même absent. */
  @SubscribeMessage('gift')
  async gift(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<GiftReply> {
    const space = await this.space(socket.data.id as string)
    const { to, gift, id, check } = (body ?? {}) as Record<string, unknown>
    const content = parseGift(gift)
    if (!content) return { ok: false, reason: 'invalid' }
    const owner = (await this.store.ids()).find((other) => friendCode(other) === to)
    if (!owner) return { ok: false, reason: 'not-friend' }
    const target = await this.space(owner)
    const from = friendCode(space.id)
    const sent = typeof id === 'string' && id.length <= 40 ? `${from}:${id}` : undefined
    // Déjà reçu (réponse perdue) : oui, même si plus rien ne pourrait partir.
    await target.writing
    if (sent && target.stored.received?.includes(sent)) return { ok: true }
    // Simple question : jamais reçu, et rien ne part.
    if (check === true) return { ok: false, reason: 'invalid' }
    // Sa sauvegarde ne serait pas prise : l'objet resterait aussi chez l'expéditeur.
    if (this.outdated(space, socket)) return { ok: false, reason: 'invalid' }
    if (!(await this.visitors(space)).some((f) => f.code === to)) return { ok: false, reason: 'not-friend' }
    const parcel: Parcel = { id: randomUUID(), from, name: space.stored.profile?.name ?? '', gift: content }
    const reply = await this.editParcels(target, (list) => (hasRoomFor(list, from) ? [...list, parcel] : null), sent)
    if (reply.ok) void this.notify(target)
    return reply
  }

  /** Ouvert : l'appareil l'a ajouté à la partie, il n'attend plus. */
  @SubscribeMessage('gift-done')
  async giftDone(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const { id } = (body ?? {}) as { id?: unknown }
    if (!space.stored.parcels?.some((p) => p.id === id)) return
    await this.editParcels(space, (list) => list.filter((p) => p.id !== id))
  }

  /** `edit` rend `null` quand il n'y a plus de place ; `sent` : l'envoi à retenir. */
  private editParcels(
    space: Space,
    edit: (list: Parcel[]) => Parcel[] | null,
    sent?: string,
    patch?: Partial<Stored>,
  ): Promise<GiftReply> {
    const written = space.writing.then(async (): Promise<GiftReply> => {
      const received = space.stored.received ?? []
      if (sent && received.includes(sent)) return { ok: true }
      const parcels = edit(space.stored.parcels ?? [])
      if (!parcels) return { ok: false, reason: 'full' }
      const next = { ...space.stored, ...patch, parcels, ...(sent && { received: [...received, sent].slice(-MAX_RECEIVED) }) }
      try {
        await this.store.write(space.id, next)
      } catch (error) {
        console.error('Écriture impossible', error)
        return { ok: false, reason: 'storage' }
      }
      space.stored = next
      this.server?.to(space.id).emit('parcels', parcels)
      return { ok: true }
    })
    space.writing = written
    return written
  }

  private async met(id: string, gift: Gift): Promise<Met> {
    const space = await this.space(id)
    return { code: friendCode(id), name: space.stored.profile?.name ?? '', gift }
  }

  private async prune(space: Space): Promise<boolean> {
    const pins = Object.entries(space.world.pins).filter(([, pin]) => friendOf(pin.to))
    if (!pins.length) return false
    const mutual = new Set((await this.visitors(space)).map((f) => f.code))
    let pruned = false
    for (const [id, pin] of pins) {
      if (mutual.has(friendOf(pin.to)!)) continue
      delete space.world.pins[id]
      space.world.places.delete(Number(id))
      pruned = true
    }
    if (pruned) await this.keep(space)
    return pruned
  }

  private connected(space: Space): Screen[] {
    const present = new Map<string, Screen>()
    for (const m of space.members.values()) {
      if (m.screen && m.present) present.set(m.screen, { id: m.screen, device: m.device })
    }
    return [...present.values()]
  }

  private screens(space: Space): Screen[] {
    return row(space.world, this.connected(space))
  }

  /** L'accueil est l'écran du meneur : c'est là que vivent celles sans place. */
  private home(space: Space): string | null {
    const screens = this.screens(space)
    const leader = space.members.get(space.leader ?? '')?.screen
    return screens.find((s) => s.id === leader)?.id ?? screens[0]?.id ?? null
  }

  private leave(space: Space, screen: string | undefined) {
    if (!screen || this.screens(space).some((s) => s.id === screen)) return
    for (const [id, place] of space.world.places) if (place === screen) space.world.places.delete(id)
  }

  private tell(space: Space) {
    const message = describe(space.world, this.screens(space), this.home(space), Date.now())
    this.server?.to(space.id).emit('world', message)
  }

  /** Rangée et ordres survivent au redémarrage, avec la sauvegarde. */
  private keep(space: Space): Promise<unknown> {
    const written = space.writing.then(async () => {
      if (!space.stored.revision) return
      const next = { ...space.stored, order: space.world.order, pins: space.world.pins }
      try {
        await this.store.write(space.id, next)
        space.stored = next
      } catch (error) {
        console.error('Écriture impossible', error)
      }
    })
    space.writing = written
    return written
  }

  private async mutual(space: Space, friend: string): Promise<boolean> {
    return (await this.visitors(space)).some((f) => f.code === friend)
  }

  /** Son appli est ouverte quelque part : ni page masquée, ni vue repliée. */
  private isOpen(space: Space): boolean {
    return [...space.members.values()].some((m) => m.present)
  }

  /** Arrivée ou départ : ses amis mettent à jour « en ligne » ou « absent ». */
  private async announce(space: Space): Promise<void> {
    const online = this.isOpen(space)
    if (space.online === online) return
    space.online = online
    for (const code of space.stored.profile?.friends ?? []) await this.showTo(code)
  }

  /** Renvoie ses visiteurs à l'ami de ce code, s'il est là. */
  private async showTo(code: string) {
    try {
      for (const other of this.spaces.values()) {
        const target = await other
        if (!target.members.size || friendCode(target.id) !== code) continue
        this.server?.to(target.id).emit('visitors', await this.visitors(target))
      }
    } catch (error) {
      console.error('Amis illisibles', error)
    }
  }

  private async expireAll() {
    for (const pending of this.spaces.values()) {
      const space = await pending.catch(() => null)
      if (!space) continue
      const done = expire(space.world, Date.now())
      if (!done.length) continue
      this.tell(space)
      await this.keep(space)
      for (const pin of done) {
        const friend = friendOf(pin.to)
        if (friend) await this.showTo(friend)
      }
    }
  }

  private space(id: string): Promise<Space> {
    let space = this.spaces.get(id)
    if (!space) {
      space = this.store.read(id).then((stored) => ({
        id,
        stored,
        members: new Map(),
        world: { order: stored.order ?? [], pins: stored.pins ?? {}, places: new Map() },
        leader: null,
        online: false,
        writing: Promise.resolve(),
      }))
      space.catch(() => this.spaces.delete(id))
      this.spaces.set(id, space)
    }
    return space
  }

  private message(space: Space, to: string): SpaceMessage {
    const { revision, data } = space.stored
    const level = space.members.get(to)?.level ?? 0
    const outdated = level < (space.stored.level ?? 0)
    return {
      revision,
      data,
      leader: space.leader === to,
      friendCode: friendCode(space.id),
      once: true,
      ...(outdated && { outdated }),
      ...(this.address && { address: this.address }),
    }
  }

  private outdated(space: Space, socket: Socket): boolean {
    return (socket.data.level as number) < (space.stored.level ?? 0)
  }

  /** Les amis réciproques de cet espace. */
  private async visitors(space: Space): Promise<FriendView[]> {
    const wanted = new Set(space.stored.profile?.friends)
    const own = friendCode(space.id)
    if (!wanted.size) return []
    const found: (Omit<FriendView, 'online'> & { id: string })[] = []
    for (const id of await this.store.ids()) {
      const code = friendCode(id)
      if (id === space.id || !wanted.has(code)) continue
      const open = this.spaces.get(id)
      let other = open ? await open : undefined
      let stored = other?.stored ?? (await this.store.read(id))
      // Après un redémarrage, l'espace d'un visiteur à durée limitée est rouvert :
      // sans cela l'horloge ne le rappellerait pas.
      const timed = Object.values(stored.pins ?? {}).some((p) => p.to === `friend:${own}` && p.until !== null)
      if (!other && timed) {
        other = await this.space(id)
        stored = other.stored
      }
      const profile = stored.profile
      if (profile?.friends.includes(own)) {
        // Seules celles qui sont arrivées chez nous et dont le temps court encore.
        const pins = other?.world.pins ?? stored.pins ?? {}
        const here = (n: number) => {
          const pin = pins[n]
          return !!pin?.arrived && pin.to === `friend:${own}` && (pin.until === null || pin.until > Date.now())
        }
        const creatures = profile.creatures.filter((c) => c.id !== undefined && here(c.id))
        found.push({ id, code, name: profile.name, creatures })
      }
    }
    // La présence est lue à la fin : une réponse lente ne doit pas en rendre une périmée.
    return Promise.all(
      found.map(async ({ id, ...friend }) => {
        const open = await this.spaces.get(id)
        return { ...friend, online: !!open && this.isOpen(open) }
      }),
    )
  }

  /** Prévient les appareils dont le rôle change (sauf `joining`, servi ensuite). */
  private elect(space: Space, joining?: Socket) {
    const previous = space.leader
    space.leader = chooseLeader([...space.members.values()], previous)
    if (space.leader === previous) return
    for (const id of [previous, space.leader]) {
      if (id && id !== joining?.id && space.members.has(id)) {
        this.server?.to(id).emit('space', this.message(space, id))
      }
    }
  }
}
