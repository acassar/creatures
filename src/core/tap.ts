/** Toucher au même endroit, coup sur coup, pour atteindre ce qui est derrière. */

/** Au-delà, c'est un toucher ordinaire. */
export const TAP_AGAIN_MS = 1000
/** Le doigt ne retombe jamais exactement au même point. */
export const TAP_SLOP = 24

export interface Pile {
  /** Ce qui se superposait au premier toucher, de devant vers l'arrière. */
  keys: string[]
  index: number
  x: number
  y: number
  at: number
}

/** Le toucher suivant de la pile : l'élément juste derrière, puis on reboucle. */
export function behind(pile: Pile | null, x: number, y: number, now: number): Pile | null {
  if (!pile || pile.keys.length < 2 || now - pile.at > TAP_AGAIN_MS) return null
  if (Math.hypot(x - pile.x, y - pile.y) > TAP_SLOP) return null
  return { ...pile, index: (pile.index + 1) % pile.keys.length, at: now }
}
