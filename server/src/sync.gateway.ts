import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets'
import type { OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit } from '@nestjs/websockets'
import type { Server, Socket } from 'socket.io'
import { config } from './config.js'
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
  private readonly spaces = new Map<string, Promise<Space | null>>()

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
      this.space(id).then(
        (space) => {
          if (!space) return next(new Error('full'))
          socket.data = { id, device }
          next()
        },
        () => next(new Error('storage')),
      )
    })
  }

  async handleConnection(socket: Socket) {
    const space = await this.space(socket.data.id as string)
    if (!space || socket.disconnected) return
    space.members.set(socket.id, { id: socket.id, device: socket.data.device as Device })
    await socket.join(socket.data.id as string)
    this.elect(space, socket)
    socket.emit('space', this.message(space, socket.id))
  }

  async handleDisconnect(socket: Socket) {
    const space = await this.space(socket.data.id as string)
    if (!space?.members.delete(socket.id)) return
    this.elect(space)
  }

  @SubscribeMessage('push')
  async push(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<PushReply> {
    const space = await this.space(socket.data.id as string)
    const data = (body as { data?: unknown } | null)?.data
    if (!space || typeof data !== 'string' || Buffer.byteLength(data) > MAX_DATA_BYTES) {
      return { ok: false, reason: 'invalid' }
    }
    if (space.leader !== socket.id) return { ok: false, reason: 'not-leader' }
    space.stored = { revision: space.stored.revision + 1, data }
    const snapshot = space.stored
    space.writing = space.writing
      .catch(() => {})
      .then(() => this.store.write(socket.data.id as string, snapshot))
    await space.writing
    socket
      .to(socket.data.id as string)
      .emit('space', { ...snapshot, leader: false } satisfies SpaceMessage)
    return { ok: true, revision: snapshot.revision }
  }

  /** Gestes et activité d'un suiveur, remis au meneur sans être lus ni gardés. */
  @SubscribeMessage('relay')
  async relay(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const space = await this.space(socket.data.id as string)
    if (!space?.leader || space.leader === socket.id || !body || typeof body !== 'object') return
    if (Buffer.byteLength(JSON.stringify(body)) > MAX_RELAY_BYTES) return
    socket.nsp.to(space.leader).emit('relay', { from: socket.id, body })
  }

  private space(id: string): Promise<Space | null> {
    let space = this.spaces.get(id)
    if (!space) {
      space = this.store.open(id).then((stored) => {
        if (!stored) {
          this.spaces.delete(id)
          return null
        }
        return { stored, members: new Map(), leader: null, writing: Promise.resolve() }
      })
      space.catch(() => this.spaces.delete(id))
      this.spaces.set(id, space)
    }
    return space
  }

  private message(space: Space, to: string): SpaceMessage {
    return { ...space.stored, leader: space.leader === to }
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
