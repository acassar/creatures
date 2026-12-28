/**
 * Rencontres en vrai : l'un montre un code à quatre chiffres, l'autre le tape. Le
 * code ne sert qu'une fois et s'oublie vite ; aucune position n'est demandée.
 */
export const GIFTS = ['hello', 'treat', 'ball'] as const
export type Gift = (typeof GIFTS)[number]
export const isGift = (v: unknown): v is Gift => GIFTS.includes(v as Gift)

export const CODE_TTL_MS = 3 * 60_000
/** Essais manqués permis par espace pendant la vie d'un code. */
export const MAX_MISSES = 5

export interface Offer {
  space: string
  /** Connexion de celui qui attend. */
  socket: string
  gift: Gift
  until: number
}

export class Meetings {
  private readonly offers = new Map<string, Offer>()
  private readonly misses = new Map<string, { count: number; until: number }>()

  constructor(private readonly random: () => number = Math.random) {}

  /** Ouvre un code ; le précédent du même espace est oublié. */
  open(space: string, socket: string, gift: Gift, now: number): string {
    for (const [code, offer] of this.offers) {
      if (offer.space === space || offer.until <= now) this.offers.delete(code)
    }
    let code: string
    do code = String(Math.floor(this.random() * 10_000)).padStart(4, '0')
    while (this.offers.has(code))
    this.offers.set(code, { space, socket, gift, until: now + CODE_TTL_MS })
    return code
  }

  /** Prend l'offre de ce code, une seule fois. */
  join(space: string, code: string, now: number): Offer | 'unknown' | 'slow-down' {
    let miss = this.misses.get(space)
    if (!miss || miss.until <= now) miss = { count: 0, until: now + CODE_TTL_MS }
    if (miss.count >= MAX_MISSES) return 'slow-down'
    const offer = this.offers.get(code)
    if (!offer || offer.until <= now || offer.space === space) {
      this.misses.set(space, { ...miss, count: miss.count + 1 })
      return 'unknown'
    }
    this.offers.delete(code)
    return offer
  }
}
