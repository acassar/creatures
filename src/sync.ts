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
import { profileOf, type Friend } from './core/friends'
import type { Activity, GameState } from './core/types'

export type Device = 'desktop' | 'vscode' | 'phone'
export type SyncStatus =
  | 'off'
  | 'connecting'
  | 'leader'
  | 'follower'
  /** Le serveur a refusé : code trop court, plus de place, erreur de disque. */
  | 'refused'

export const MIN_KEY_LENGTH = 24
const RETRY_MS = 30_000

/** Au-delà, l'activité d'un appareil n'est plus prise en compte. */
const ACTIVITY_TTL_MS = 5000

export interface Game {
  state(): GameState
  replace(state: GameState): void
  today(): string
  status(status: SyncStatus): void
  /** Code d'ami de cet espace, puis amis réciproques et leurs créatures. */
  friendCode?(code: string): void
  visitors?(friends: Friend[]): void
}

/** Une partie avec des créatures vaut mieux qu'une vide ; puis on compare l'XP. */
function ahead(a: GameState, b: GameState): number {
  const score = (s: GameState) => [
    Math.min(1, s.creatures.length),
    s.playerXp,
    s.creatures.reduce((sum, c) => sum + c.xp, 0),
  ]
  const other = score(b)
  return score(a).map((v, i) => v - other[i]!).find((d) => d !== 0) ?? 0
}

export function createSync(game: Game, open: typeof io = io) {
  let socket: Socket | undefined
  let status: SyncStatus = 'off'
  let fresh = true
  let retry: ReturnType<typeof setTimeout> | undefined
  const activities = new Map<string, { activity: Activity; at: number }>()

  const set = (next: SyncStatus) => {
    status = next
    game.status(next)
  }

  function push() {
    if (status !== 'leader') return
    socket?.emit('push', { data: packState(game.state()) })
    // Le serveur ignore un profil inchangé.
    socket?.emit('profile', profileOf(game.state()))
  }

  function onSpace(message: { data: string | null; leader: boolean; friendCode?: string }) {
    if (message.friendCode) game.friendCode?.(message.friendCode)
    const remote = message.data ? unpackState(message.data, game.today()) : null
    const local = game.state()
    set(message.leader ? 'leader' : 'follower')
    if (fresh) {
      fresh = false
      // À la connexion, la partie la plus avancée l'emporte : rien n'est perdu.
      if (remote && ahead(remote, local) >= 0) game.replace(remote)
      else if (message.leader) push()
      else if (local.creatures.length) socket?.emit('relay', { kind: 'offer', data: packState(local) })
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
      if (!offered || ahead(offered, game.state()) <= 0) return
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
      socket.on('visitors', (friends: Friend[]) => game.visitors?.(friends))
      // Coupure : chacun continue seul, puis on se réconcilie au retour.
      socket.on('disconnect', () => {
        fresh = true
        set('connecting')
      })
      const opened = socket
      socket.on('connect_error', () => {
        // Après un refus, Socket.io ne réessaie pas de lui-même.
        if (opened.active) return set('connecting')
        set('refused')
        retry = setTimeout(() => opened.connect(), RETRY_MS)
      })
    },
    disconnect() {
      clearTimeout(retry)
      socket?.disconnect()
      socket = undefined
      fresh = true
      activities.clear()
      game.friendCode?.('')
      game.visitors?.([])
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
