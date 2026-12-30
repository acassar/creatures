/**
 * Envoi d'un objet ou d'un œuf : il ne me quitte qu'une fois reçu par le serveur.
 * Sans réponse, on le garde de côté et on le renvoie sous le même numéro : le
 * serveur ne le livre qu'une fois.
 */
import type { GiftContent, Offer } from './core/gifts'
import type { GiftReply } from './sync'

const KEY = 'creatures-pending-gift'

interface Pending {
  /** Mon code d'ami : un autre espace ne renvoie pas cet envoi. */
  from: string
  to: string
  id: string
  offer: Offer
  gift: GiftContent
}

interface Deps {
  me(): string
  send(to: string, gift: GiftContent, id: string): Promise<GiftReply>
  /** Reçu : l'objet ou l'œuf quitte ma partie. */
  given(to: string, offer: Offer): void
}

export function createOutbox(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, deps: Deps) {
  const read = (): Pending | null => {
    try {
      const pending = JSON.parse(storage.getItem(KEY) ?? 'null') as Pending | null
      return pending && pending.from === deps.me() ? pending : null
    } catch {
      return null
    }
  }
  /** Un essai à la fois : deux réponses feraient partir la chose deux fois. */
  let busy = false
  async function post(pending: Pending): Promise<GiftReply> {
    busy = true
    try {
      const reply = await deps.send(pending.to, pending.gift, pending.id)
      if (reply.ok) deps.given(pending.to, pending.offer)
      return reply
    } finally {
      busy = false
    }
  }
  return {
    /** Un seul à la fois : ce qui attend ne peut pas partir aussi chez un autre. */
    async give(to: string, offer: Offer, gift: GiftContent): Promise<GiftReply> {
      if (read()) return { ok: false, reason: 'pending' }
      const bytes = crypto.getRandomValues(new Uint8Array(12))
      const id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
      const pending = { from: deps.me(), to, id, offer, gift }
      // Écrit avant de partir : fermée pendant l'attente, l'appli le reprendra.
      storage.setItem(KEY, JSON.stringify(pending))
      const reply = await post(pending)
      if (reply.reason !== 'unconfirmed') storage.removeItem(KEY)
      return reply
    },
    async resend(): Promise<void> {
      const pending = read()
      if (!pending || busy) return
      const reply = await post(pending)
      // Toujours pas de réponse : on réessaiera.
      if (reply.reason !== 'unconfirmed' && reply.reason !== 'offline') storage.removeItem(KEY)
    },
  }
}
