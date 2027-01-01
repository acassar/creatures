/**
 * Envoi d'un objet ou d'un œuf : il ne me quitte qu'une fois reçu par le serveur.
 * Sans réponse, on le garde de côté et on le renvoie sous le même numéro : le
 * serveur ne le livre qu'une fois.
 */
import type { GiftContent, Offer } from './core/gifts'
import type { GiftReply } from './sync'

/** Une clé par code d'ami : une autre partie n'écrase ni ne renvoie cet envoi. */
const KEY = 'creatures-pending-gift:'

interface Pending {
  to: string
  id: string
  offer: Offer
  gift: GiftContent
}

interface Deps {
  me(): string
  /** `check` : ne rien livrer, dire seulement si c'est déjà arrivé. */
  send(to: string, gift: GiftContent, id: string, check: boolean): Promise<GiftReply>
  /** Reçu : l'objet ou l'œuf quitte ma partie. */
  given(to: string, offer: Offer): void
  /** Toujours à offrir : un œuf éclos depuis ne doit plus partir. */
  available(offer: Offer): boolean
  /** Le sort d'un envoi resté en attente. */
  settled(reply: GiftReply, offer: Offer): void
}

export function createOutbox(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, deps: Deps) {
  const read = (): Pending | null => {
    try {
      return JSON.parse(storage.getItem(KEY + deps.me()) ?? 'null') as Pending | null
    } catch {
      return null
    }
  }
  /** Un essai à la fois : deux réponses feraient partir la chose deux fois. */
  let busy = false
  async function post(pending: Pending, check = false): Promise<GiftReply> {
    busy = true
    try {
      const reply = await deps.send(pending.to, pending.gift, pending.id, check)
      if (reply.ok) deps.given(pending.to, pending.offer)
      return reply
    } finally {
      busy = false
    }
  }
  return {
    /** L'envoi resté sans réponse. */
    held: (): Offer | null => read()?.offer ?? null,
    /** Un seul à la fois : ce qui attend ne peut pas partir aussi chez un autre. */
    async give(to: string, offer: Offer, gift: GiftContent): Promise<GiftReply> {
      if (read()) return { ok: false, reason: 'pending' }
      const bytes = crypto.getRandomValues(new Uint8Array(12))
      const id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
      const pending = { to, id, offer, gift }
      // La clé d'avant l'attente : la partie peut changer entre-temps.
      const key = KEY + deps.me()
      // Écrit avant de partir : fermée pendant l'attente, l'appli le reprendra.
      storage.setItem(key, JSON.stringify(pending))
      const reply = await post(pending)
      if (reply.reason !== 'unconfirmed') storage.removeItem(key)
      return reply
    },
    async resend(): Promise<void> {
      const pending = read()
      if (!pending || busy) return
      const key = KEY + deps.me()
      const reply = await post(pending, !deps.available(pending.offer))
      // Toujours pas de réponse : on réessaiera.
      if (reply.reason === 'unconfirmed' || reply.reason === 'offline') return
      storage.removeItem(key)
      deps.settled(reply, pending.offer)
    },
  }
}
