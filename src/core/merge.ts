/**
 * Deux copies d'une même partie : on en garde une, sans rien faire redescendre de
 * ce que l'autre avait de plus (XP, aptitudes, compteurs du jour, créatures).
 */
import { shownCount, withUnique } from './game'
import { keepLetters } from './letters'
import { seeFound } from './outings'
import { MAX_SHOWN, STAGE_XP } from './rules'
import type { Creature, GameState } from './types'

/** Ce qui ne change jamais chez une créature ; un numéro seul peut servir deux fois. */
const same = (a: Creature, b: Creature) =>
  a.id === b.id && a.species === b.species && a.variant === b.variant && a.egg === b.egg && a.shell === b.shell

/** Deux parties sans aucune créature commune ne se mélangent pas. */
export const sameGame = (a: GameState, b: GameState) =>
  a.creatures.some((c) => b.creatures.some((other) => same(c, other)))

/** Son éclosion a été montrée : éclose, et plus à découvrir. */
const revealed = (c: Creature) => c.xp >= STAGE_XP.baby && !c.unseen

const highest = <T extends Record<string, number>>(a: T, b: T): T =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Math.max(v, b[k] ?? 0)])) as T

/** Les compteurs d'un même jour gardent le plus haut ; sinon le jour le plus récent. */
function mergeDay(a: GameState['day'], b: GameState['day']): GameState['day'] {
  if (a.date !== b.date) return a.date > b.date ? a : b
  return {
    date: a.date,
    xp: highest(a.xp, b.xp),
    activeSeconds: Math.max(a.activeSeconds, b.activeSeconds),
    met: [...new Set([...a.met, ...b.met])],
  }
}

/** La copie `kept`, rehaussée de ce que `other` a de plus. */
export function raise(kept: GameState, other: GameState): GameState {
  if (!sameGame(kept, other)) return kept
  // L'XP automatique de la copie la plus récente est déjà comptée jusqu'à sa date :
  // on repart de là, avec ses jauges, pour ne pas la compter deux fois.
  const later = other.drainedAt > kept.drainedAt
  const creatures = kept.creatures.map((c) => {
    const twin = other.creatures.find((x) => same(c, x))
    if (!twin) return c
    const { unseen, ...rest } = c
    const hidden = (unseen || twin.unseen) && !revealed(c) && !revealed(twin)
    return {
      ...rest,
      ...(hidden && { unseen: true as const }),
      xp: Math.max(c.xp, twin.xp),
      aptitudes: highest(c.aptitudes, twin.aptitudes),
      ...(later && { gauges: twin.gauges }),
    }
  })
  // Un œuf arrivé sur l'autre copie ne se perd pas.
  let uniques = kept.uniques
  for (const c of other.creatures) {
    if (creatures.some((x) => x.id === c.id)) continue
    if (uniques.includes(c.species)) continue
    const shown = c.shown && shownCount({ ...kept, creatures }) < MAX_SHOWN
    creatures.push({ ...c, shown })
    uniques = withUnique(uniques, c.species)
  }
  return {
    ...kept,
    creatures,
    uniques,
    // Un retour déjà ouvert sur l'autre copie le reste.
    found: other.found?.seen ? seeFound(kept, other.found.at).found : kept.found,
    // Les carnets ne perdent rien.
    seen: [...new Set([...kept.seen, ...other.seen])],
    playerXp: Math.max(kept.playerXp, other.playerXp),
    autoXp: Math.max(kept.autoXp, other.autoXp),
    day: mergeDay(kept.day, other.day),
    // Une lettre lue sur l'autre copie reste dans la boîte.
    letters: keepLetters([...other.letters, ...kept.letters]),
    drainedAt: Math.max(kept.drainedAt, other.drainedAt),
  }
}
