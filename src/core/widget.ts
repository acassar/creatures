/** Ce que le widget d'accueil dit d'une créature. */
import { mood } from './game'
import { stageFor, visibleAptitudes } from './rules'
import { SPECIES } from './species'
import type { Aptitude, Creature, Mood } from './types'

export interface Picture {
  species: Creature['species']
  stage: ReturnType<typeof stageFor>
  variant: Creature['variant']
  aptitudes: Aptitude[]
  mood: Mood
}

export function picture(c: Creature, away: boolean): Picture {
  const stage = stageFor(c.xp)
  return {
    species: c.species,
    stage,
    variant: c.variant,
    aptitudes: stage === 'egg' || stage === 'baby' ? [] : visibleAptitudes(c),
    mood: mood(c, away),
  }
}

/** La créature du widget : celle emportée, sinon la première affichée qui a éclos. */
export function widgetCreature(creatures: Creature[]): Creature | undefined {
  const shown = creatures.filter((c) => c.shown)
  return shown.find((c) => c.pocket) ?? shown.find((c) => stageFor(c.xp) !== 'egg') ?? shown[0]
}

export function title(c: Creature): string {
  if (c.nickname) return c.nickname
  return stageFor(c.xp) === 'egg' ? 'Un œuf mystérieux' : SPECIES[c.species].name
}
