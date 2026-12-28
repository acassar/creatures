import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets'
import type { OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit } from '@nestjs/websockets'
import type { Server, Socket } from 'socket.io'
import { config } from './config.js'
import { friendCode, parseProfile, type FriendView, type Profile } from './friends.js'
import { chooseLeader, type Member } from './leader.js'
import {
  MAX_DATA_BYTES,
  MAX_RELAY_BYTES,
  MIN_KEY_LENGTH,
  RANK,
  type Device,
  type PushReply,
  type SpaceMessage,
} from './protocol.js'
import { Store, type Stored } from './store.js'

interface Space {
  id: string
  stored: Stored
  members: Map<string, Member>
  leader: string | null
  /** Les écritures d'un même espace se suivent. */
  writing: Promise<unknown>
}

@WebSocketGateway({
  // Les clients (application, extension, téléphone) n'utilisent aucun cookie :
  // le code de synchro est la seule autorisation.
  cors: { origin: true },
  maxHttpBufferSize: MAX_DATA_BYTES * 2,
})
export class SyncGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly store = new Store(config().dataDir, config().maxSpaces)
  private readonly spaces = new Map<string, Promise<Space>>()

  private server: Server | undefined

  afterInit(server: Server) {
    this.server = server
    server.use((socket, next) => {
      const { key, device } = socket.handshake.auth as { key?: unknown; device?: unknown }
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
          socket.data = { id, device }
          next()
        },
      ).catch(() => next(new Error('storage')))
    })
  }

  async handleConnection(socket: Socket) {
    const space = await this.space(socket.data.id as string)
    if (socket.disconnected) return
    space.members.set(socket.id, { id: socket.id, device: socket.data.device as Device })
    await socket.join(socket.data.id as string)
    this.elect(space, socket)
    socket.emit('space', this.message(space, socket.id))
    socket.emit('visitors', await this.visitors(space))
  }

  async handleDisconnect(socket: Socket) {
    const space = await this.space(socket.data.id as string)
    if (!space.members.delete(socket.id)) return
    this.elect(space)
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
      const next = { ...space.stored, revision: space.stored.revision + 1, data }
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
    return written
  }

  /** Le meneur publie ce que ses amis peuvent voir. */
  @SubscribeMessage('profile')
  async profile(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    const profile = parseProfile(body)
    // Rien avant la première sauvegarde : un profil seul ne crée pas d'espace.
    if (!profile || space.leader !== socket.id) return
    const written = space.writing.then(async (): Promise<Profile | null | undefined> => {
      if (!space.stored.revision) return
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

  private space(id: string): Promise<Space> {
    let space = this.spaces.get(id)
    if (!space) {
      space = this.store.read(id).then((stored) => ({
        id,
        stored,
        members: new Map(),
        leader: null,
        writing: Promise.resolve(),
      }))
      space.catch(() => this.spaces.delete(id))
      this.spaces.set(id, space)
    }
    return space
  }

  private message(space: Space, to: string): SpaceMessage {
    const { revision, data } = space.stored
    return { revision, data, leader: space.leader === to, friendCode: friendCode(space.id) }
  }

  /** Les amis réciproques de cet espace. */
  private async visitors(space: Space): Promise<FriendView[]> {
    const wanted = new Set(space.stored.profile?.friends)
    const own = friendCode(space.id)
    if (!wanted.size) return []
    const found: FriendView[] = []
    for (const id of await this.store.ids()) {
      const code = friendCode(id)
      if (id === space.id || !wanted.has(code)) continue
      const open = this.spaces.get(id)
      const profile = open ? (await open).stored.profile : (await this.store.read(id)).profile
      if (profile?.friends.includes(own)) {
        found.push({ code, name: profile.name, creatures: profile.creatures })
      }
    }
    return found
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
