/**
 * Synchro entre appareils par le serveur (voir server/). Un appareil mène : il
 * fait vivre les créatures et envoie leur état. Les autres l'affichent et lui
 * transmettent leurs gestes et leur activité.
 */
import { io, type Socket } from 'socket.io-client'
import { mergeActivity, type Gift } from './core/game'
import {
  applyAction,
  packState,
  STATE_LEVEL,
  parseAction,
  parseActivity,
  unpackState,
  type Action,
} from './core/actions'
import { profileOf, type Friend } from './core/friends'
import { parseParcel, type GiftContent, type Parcel } from './core/gifts'
import { raise } from './core/merge'
import type { Activity, GameState } from './core/types'
import type { World } from './core/world'

export type Device = 'desktop' | 'phone'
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

export interface Met {
  code: string
  name: string
  gift: Gift
}

export interface MeetReply {
  ok: boolean
  code?: string
  met?: Met
  reason?: 'unknown' | 'slow-down' | 'gone' | 'offline'
}

/** Réponse du serveur à l'envoi de la partie (voir server/src/protocol.ts). */
interface PushReply {
  ok: boolean
  reason?: 'not-leader' | 'invalid' | 'full' | 'storage' | 'outdated' | 'behind'
  data?: string
}

export interface GiftReply {
  ok: boolean
  /** `unconfirmed` : parti, sans réponse ; le renvoyer est sans risque. `pending` : un autre attend. */
  reason?: 'not-friend' | 'full' | 'invalid' | 'storage' | 'offline' | 'unconfirmed' | 'pending'
}

export interface Game {
  /** Les cadeaux qui attendent d'être ouverts. */
  parcels?(parcels: Parcel[]): void
  /** Quelqu'un vient de taper notre code de rencontre. */
  met?(met: Met): void
  state(): GameState
  /** Le serveur n'enregistre plus rien venant de cette version. */
  outdated?(outdated: boolean): void
  /** Le serveur annonce son adresse : l'application PC l'adopte. */
  moved?(url: string): void
  /** La première partie de l'espace a été prise en compte ; `found` : la partie désignée. */
  joined?(found: boolean): void
  replace(state: GameState): void
  today(): string
  status(status: SyncStatus): void
  /** Code d'ami de cet espace, puis amis réciproques et leurs créatures. */
  friendCode?(code: string): void
  visitors?(friends: Friend[]): void
  /** La rangée des écrans ; `null` hors connexion. */
  world?(world: World | null): void
}

/**
 * Une partie avec des créatures vaut mieux qu'une vide ; puis on compare l'XP gagnée
 * en jouant. L'XP automatique ne compte pas : une vieille copie restée hors ligne en
 * reçoit autant sans que personne ait joué.
 */
function ahead(a: GameState, b: GameState): number {
  const score = (s: GameState) => [
    Math.min(1, s.creatures.length),
    Math.round(s.playerXp - s.autoXp),
    // Dons et cadeaux ouverts : la copie d'avant ne doit pas passer devant.
    s.trades,
    // Un œuf arrivé hors ligne ne doit pas disparaître pour être tiré à nouveau.
    s.creatures.length,
    // À égalité, ne pas perdre une trouvaille rapportée hors ligne.
    s.found?.at ?? 0,
  ]
  const other = score(b)
  return score(a).map((v, i) => v - other[i]!).find((d) => d !== 0) ?? 0
}

/**
 * La copie retenue, moins les œufs que l'autre sait avoir offerts. Une espèce unique
 * obtenue d'un côté l'est pour les deux.
 */
function withoutGiven(kept: GameState, other: GameState): GameState {
  const given = [...new Set([...kept.given, ...other.given])]
  const creatures = kept.creatures.filter((c) => !given.includes(c.id))
  if (creatures.length && !creatures.some((c) => c.shown)) creatures[0] = { ...creatures[0]!, shown: true }
  const uniques = [...new Set([...kept.uniques, ...other.uniques])]
  const outingEggAt = Math.max(kept.outingEggAt, other.outingEggAt)
  return { ...kept, given, creatures, uniques, outingEggAt }
}

/** La copie `kept` sans les œufs offerts, rehaussée de ce que l'autre a de plus. */
const reconcile = (kept: GameState, other: GameState) => withoutGiven(raise(kept, other), other)

export function createSync(game: Game, open: typeof io = io) {
  let socket: Socket | undefined
  let status: SyncStatus = 'off'
  let fresh = true
  /** Lien tapé ou ouvert à la main : on rejoint la partie qu'il désigne. */
  let joining = false
  let retry: ReturnType<typeof setTimeout> | undefined
  const activities = new Map<string, { activity: Activity; at: number }>()

  let present = true
  let idle = false
  const set = (next: SyncStatus) => {
    status = next
    game.status(next)
  }

  /** Le serveur reconnaît un cadeau renvoyé. */
  let once = false
  let parcels: Parcel[] = []
  let friends: Friend[] = []
  /** Cadeaux que la partie enregistrée contient : le serveur peut les oublier. */
  function settle(saved: GameState) {
    for (const p of parcels) if (saved.opened.includes(p.id)) socket?.emit('gift-done', { id: p.id })
  }

  function push() {
    if (status !== 'leader') return
    const state = game.state()
    socket?.emit('push', { data: packState(state) }, (reply: PushReply) => {
      // Plus meneur entre-temps : le suivant n'a pas forcément cette partie.
      if (reply?.ok && status === 'leader') settle(state)
      if (reply?.reason === 'outdated') game.outdated?.(true)
      // Le serveur en sait plus : on reprend ce qui manque, envoyé au prochain tour.
      if (reply?.reason === 'behind' && reply.data) {
        const remote = unpackState(reply.data, game.today())
        if (remote) game.replace(reconcile(game.state(), remote))
      }
    })
    // Le serveur ignore un profil inchangé.
    socket?.emit('profile', profileOf(game.state()))
  }

  function onSpace(message: {
    data: string | null
    leader: boolean
    friendCode?: string
    once?: boolean
    outdated?: boolean
    address?: string
  }) {
    once = !!message.once
    if (message.address) game.moved?.(message.address)
    game.outdated?.(!!message.outdated)
    if (!present) socket?.emit('present', false)
    if (idle) socket?.emit('idle', true)
    if (message.friendCode) game.friendCode?.(message.friendCode)
    const remote = message.data ? unpackState(message.data, game.today()) : null
    const local = game.state()
    set(message.leader ? 'leader' : 'follower')
    if (remote) settle(remote)
    if (fresh) {
      fresh = false
      // À la connexion, la partie la plus avancée l'emporte : rien n'est perdu.
      // Qui rejoint par un lien prend cette partie, même si la sienne est plus avancée.
      const wanted = joining && !!remote?.creatures.length
      joining = false
      if (remote && wanted) game.replace(remote)
      else {
        // La copie la plus avancée, sans rien perdre de ce que l'autre a de plus.
        const theirs = !!remote && ahead(remote, local) >= 0
        if (remote) game.replace(theirs ? reconcile(remote, local) : reconcile(local, remote))
        if (message.leader) {
          if (!theirs) push()
        } else if (local.creatures.length) {
          socket?.emit('relay', { kind: 'offer', data: packState(local) })
        }
      }
      // Après la réunion des deux copies : c'est la bonne qu'on peut enregistrer.
      game.joined?.(wanted)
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
      if (!offered) return
      const current = game.state()
      const next = ahead(offered, current) > 0 ? reconcile(offered, current) : reconcile(current, offered)
      // Rien de neuf : rien à renvoyer.
      if (packState(next) === packState(current)) return
      game.replace(next)
    } else {
      const action = parseAction(body)
      if (!action) return
      game.replace(applyAction(game.state(), action, game.today()))
    }
    push()
  }

  /** Un serveur pas encore mis à jour ne répond pas. */
  async function ask(event: string, body: unknown): Promise<MeetReply> {
    if (!socket?.connected) return { ok: false, reason: 'offline' }
    try {
      return await socket.timeout(5000).emitWithAck(event, body)
    } catch {
      return { ok: false, reason: 'offline' }
    }
  }

  return {
    meetOpen: (gift: Gift) => ask('meet-open', { gift }),
    meetJoin: (code: string, gift: Gift) => ask('meet-join', { code, gift }),
    connect(url: string, key: string, device: Device, screen?: string, join = false) {
      this.disconnect()
      joining = join
      if (!url || !key) return
      set('connecting')
      socket = open(url, { auth: { key, device, screen, level: STATE_LEVEL }, transports: ['websocket'] })
      socket.on('world', (world: World) => game.world?.(world))
      socket.on('space', onSpace)
      socket.on('relay', onRelay)
      socket.on('met', (met: Met) => game.met?.(met))
      socket.on('visitors', (list: Friend[]) => game.visitors?.((friends = list)))
      socket.on('parcels', (list: unknown[]) => {
        parcels = list.map(parseParcel).filter((p): p is Parcel => p !== null)
        game.parcels?.(parcels)
      })
      // Coupure : chacun continue seul, puis on se réconcilie au retour.
      socket.on('disconnect', () => {
        fresh = true
        set('connecting')
        parcels = []
        game.parcels?.([])
        game.world?.(null)
        // Sans serveur, on ne sait plus qui est là et rien ne peut partir.
        friends = friends.map((f) => ({ ...f, online: false }))
        game.visitors?.(friends)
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
      once = false
      clearTimeout(retry)
      socket?.disconnect()
      socket = undefined
      fresh = true
      game.outdated?.(false)
      activities.clear()
      game.friendCode?.('')
      game.visitors?.((friends = []))
      parcels = []
      game.parcels?.([])
      game.world?.(null)
      set('off')
    },
    push,
    /** Vrai quand un envoi sans réponse peut être renvoyé. */
    // Pas de renvoi avant d'avoir retrouvé la partie du serveur (`fresh`).
    resends: () => once && !fresh && !!socket?.connected,
    /** `id` : le même à chaque essai d'un envoi qui ne doit arriver qu'une fois. */
    async gift(to: string, gift: GiftContent, id?: string, check?: boolean): Promise<GiftReply> {
      if (!socket?.connected) return { ok: false, reason: 'offline' }
      const resendable = !!id && once
      try {
        return await socket.timeout(5000).emitWithAck('gift', { to, gift, ...(id && { id }), ...(check && { check }) })
      } catch {
        return { ok: false, reason: resendable ? 'unconfirmed' : 'offline' }
      }
    },
    /** La créature passe le bord de cet écran. */
    cross(id: number, to: string) {
      socket?.emit('cross', { id, to })
    },
    /** « Va là », pour `minutes` ou jusqu'à nouvel ordre (`null`). */
    order(id: number, to: string, minutes: number | null) {
      socket?.emit('send', { id, to, minutes })
    },
    recall(id: number) {
      socket?.emit('recall', { id })
    },
    /** Renvoie chez son maître (`code`) la créature d'un ami. */
    dismiss(code: string, id: number) {
      socket?.emit('dismiss', { code, id })
    },
    arrange(screens: string[]) {
      socket?.emit('order', { screens })
    },
    /** Vue repliée ou page masquée : cet écran sort de la rangée. */
    show(visible: boolean) {
      if (present === visible) return
      present = visible
      socket?.emit('present', visible)
    },
    /** Personne devant cet appareil : un autre, dont on se sert, peut mener. */
    rest(away: boolean) {
      if (idle === away) return
      idle = away
      socket?.emit('idle', away)
    },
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
