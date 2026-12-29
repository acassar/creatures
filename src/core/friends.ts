/** Ce que les amis voient de nous, et les créatures qu'on voit d'eux. */
import { isAccessory, type AccessoryId } from './items'
import { newCreature } from './game'
import { APTITUDE_MINUTES, STAGES, STAGE_XP, stageFor, visibleAptitudes } from './rules'
import { SPECIES } from './species'
import type { Aptitude, Creature, GameState, Species, Stage, Variant } from './types'

export interface Visitor {
  id: number
  species: Species
  stage: Stage
  variant: Variant
  aptitudes: Aptitude[]
  wearing?: AccessoryId
}

export interface Friend {
  code: string
  name: string
  creatures: Visitor[]
}

/** Pseudo, amis et apparence des créatures affichées : rien d'autre ne sort. */
export function profileOf(state: GameState) {
  return {
    name: state.name,
    friends: state.friends,
    creatures: state.creatures
      .filter((c) => c.shown && !c.outing)
      .map((c): Visitor => ({
        id: c.id,
        species: c.species,
        stage: stageFor(c.xp),
        variant: c.variant,
        aptitudes: visibleAptitudes(c),
        ...(c.wearing && { wearing: c.wearing }),
      })),
  }
}

/** La créature à dessiner pour un visiteur ; `null` si on ne la connaît pas. */
export function visitorCreature(id: number, v: Visitor): Creature | null {
  if (!Object.hasOwn(SPECIES, v.species) || !STAGES.includes(v.stage)) return null
  if (!['common', 'rare', 'epic', 'legendary'].includes(v.variant)) return null
  const creature = newCreature(id, v.species, () => 0)
  if (isAccessory(v.wearing)) creature.wearing = v.wearing
  for (const a of v.aptitudes) {
    if (Object.hasOwn(creature.aptitudes, a)) creature.aptitudes[a] = APTITUDE_MINUTES
  }
  return { ...creature, variant: v.variant, xp: STAGE_XP[v.stage] }
}
