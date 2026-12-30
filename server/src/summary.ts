/**
 * Ce que le téléphone a besoin de savoir pour ses notifications, application
 * fermée : la créature qui compte, son âge, ce qu'elle réclame, le nombre d'œufs.
 */
export interface Summary {
  id: number
  /** 0 dans l'œuf, puis 1 (bébé) à 5 (senior). */
  stage: number
  need: 'hunger' | 'play' | null
  count: number
}

/** Mêmes seuils que src/core/rules.ts : un test le vérifie. */
export const STAGE_XP = [0, 60, 1500, 4000, 9000, 18000]
export const REQUEST_BELOW = 30

export function summarize(data: string | null, now = Date.now()): Summary | null {
  let creatures: any[]
  let state: any
  try {
    state = JSON.parse(data ?? '').state
    creatures = state.creatures
    if (!Array.isArray(creatures)) return null
  } catch {
    return null
  }
  const shown = creatures.filter((c) => c && c.shown !== false)
  // En sortie, elle ne réclame rien ; toutes dehors, on suit quand même les œufs.
  const home = shown.filter((c) => !(Number(c.outing?.until) > now))
  const pool = home.length ? home : shown
  const creature = pool.find((c) => c.xp >= STAGE_XP[1]!) ?? pool[0]
  if (!creature) return null
  const stage = STAGE_XP.findLastIndex((xp) => Number(creature.xp) >= xp)
  const low = (need: 'hunger' | 'play') => Number(creature.gauges?.[need]) < REQUEST_BELOW
  // Tout fermé, les jauges continuent : la partie dit quand elle réclamera.
  // Une partie « PC » d'avant `drainedAt` porte une annonce périmée.
  const next = state.computer && state.drainedAt === undefined ? null : state.nextRequest
  const due =
    next && home.some((c) => c.id === next.id) && next.at <= now && (next.need === 'hunger' || next.need === 'play')
      ? (next.need as 'hunger' | 'play')
      : null
  return {
    id: Number(creature.id),
    stage: Math.max(0, stage),
    need: stage < 1 || !home.length ? null : low('hunger') ? 'hunger' : low('play') ? 'play' : due,
    count: creatures.length,
  }
}
