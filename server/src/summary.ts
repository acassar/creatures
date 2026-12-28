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

export function summarize(data: string | null): Summary | null {
  let creatures: any[]
  try {
    creatures = JSON.parse(data ?? '').state.creatures
    if (!Array.isArray(creatures)) return null
  } catch {
    return null
  }
  const shown = creatures.filter((c) => c && c.shown !== false)
  const creature = shown.find((c) => c.pocket) ?? shown.find((c) => c.xp >= STAGE_XP[1]!) ?? shown[0]
  if (!creature) return null
  const stage = STAGE_XP.findLastIndex((xp) => Number(creature.xp) >= xp)
  const low = (need: 'hunger' | 'play') => Number(creature.gauges?.[need]) < REQUEST_BELOW
  return {
    id: Number(creature.id),
    stage: Math.max(0, stage),
    need: stage < 1 ? null : low('hunger') ? 'hunger' : low('play') ? 'play' : null,
    count: creatures.length,
  }
}
