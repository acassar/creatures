/**
 * Synchro entre appareils par le serveur (voir server/). Un appareil mène : il
 * fait vivre les créatures et envoie leur état. Les autres l'affichent et lui
 * transmettent leurs gestes et leur activité.
 */
import { io, type Socket } from 'socket.io-client'
import { mergeActivity } from './core/game'
import {
  applyAction,
  packState,
  parseAction,
  parseActivity,
  unpackState,
  type Action,
} from './core/actions'
import type { Activity, GameState } from './core/types'

export type Device = 'desktop' | 'vscode' | 'phone'
export type SyncStatus = 'off' | 'connecting' | 'leader' | 'follower'

/** Au-delà, l'activité d'un appareil n'est plus prise en compte. */
const ACTIVITY_TTL_MS = 5000

export interface Game {
  state(): GameState
  replace(state: GameState): void
  today(): string
  status(status: SyncStatus): void
}

export function createSync(game: Game, open: typeof io = io) {
  let socket: Socket | undefined
  let status: SyncStatus = 'off'
  let fresh = true
  const activities = new Map<string, { activity: Activity; at: number }>()

  const set = (next: SyncStatus) => {
    status = next
    game.status(next)
  }

  function push() {
    if (status === 'leader') socket?.emit('push', { data: packState(game.state()) })
  }

  function onSpace(message: { data: string | null; leader: boolean }) {
    const remote = message.data ? unpackState(message.data, game.today()) : null
    const local = game.state()
    set(message.leader ? 'leader' : 'follower')
    if (fresh) {
      fresh = false
      // À la connexion, la partie la plus avancée l'emporte : rien n'est perdu.
      if (remote && remote.playerXp >= local.playerXp) game.replace(remote)
      else if (message.leader) push()
      else if (local.playerXp > 0) socket?.emit('relay', { kind: 'offer', data: packState(local) })
    } else if (remote && !message.leader) {
      game.replace(remote)
    }
  }

  function onRelay({ from, body }: { from: string; body: any }) {
    if (status !== 'leader') return
    if (body?.kind === 'activity') {
      const activity = parseActivity(body.activity)
      if (activity) activities.set(from, { activity, at: Date.now() })
      return
    }
    if (body?.kind === 'offer') {
      const offered = typeof body.data === 'string' ? unpackState(body.data, game.today()) : null
      if (!offered || offered.playerXp <= game.state().playerXp) return
      game.replace(offered)
    } else {
      const action = parseAction(body)
      if (!action) return
      game.replace(applyAction(game.state(), action, game.today()))
    }
    push()
  }

  return {
    connect(url: string, key: string, device: Device) {
      this.disconnect()
      if (!url || !key) return
      set('connecting')
      socket = open(url, { auth: { key, device }, transports: ['websocket'] })
      socket.on('space', onSpace)
      socket.on('relay', onRelay)
      // Coupure : chacun continue seul, puis on se réconcilie au retour.
      socket.on('disconnect', () => {
        fresh = true
        set('connecting')
      })
      socket.on('connect_error', () => set('connecting'))
    },
    disconnect() {
      socket?.disconnect()
      socket = undefined
      fresh = true
      activities.clear()
      set('off')
    },
    push,
    /** Geste d'un suiveur, ou activité d'un appareil qui ne mène pas. */
    send(action: Action) {
      socket?.emit('relay', action)
    },
    report(activity: Activity) {
      socket?.volatile.emit('relay', { kind: 'activity', activity })
    },
    /** Activité de cet appareil réunie à celle, récente, des autres. */
    merged(own: Activity): Activity {
      const now = Date.now()
      const others = [...activities.values()].filter((a) => now - a.at < ACTIVITY_TTL_MS)
      return mergeActivity(own, others.map((a) => a.activity))
    },
  }
}
