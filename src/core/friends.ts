/** Ce que les amis voient de nous, et les créatures qu'on voit d'eux. */
import { outfitOf, worn, type AccessoryId } from './items'
import { cleanName, newCreature } from './game'
import { APTITUDE_MINUTES, STAGES, STAGE_XP, stageFor, visibleAptitudes } from './rules'
import { SPECIES, colorOf } from './species'
import type { Aptitude, Creature, GameState, Shell, Species, Stage, Variant } from './types'

export interface Visitor {
  id: number
  species: Species
  stage: Stage
  variant: Variant
  aptitudes: Aptitude[]
  /** Le nom donné par son maître ; absent sans nom, ou d'un serveur pas à jour. */
  nickname?: string
  /** Le premier porté : pour les serveurs et amis d'avant les emplacements. */
  wearing?: AccessoryId
  /** Tous les cosmétiques portés. */
  worn?: AccessoryId[]
  /** Allure d'un œuf choisi à l'accueil. */
  shell?: Shell
  /** Rareté de l'œuf, s'il n'est pas commun. */
  egg?: Variant
}

export interface Friend {
  code: string
  name: string
  creatures: Visitor[]
  /** Son appli est ouverte ; absent d'un serveur pas encore à jour. */
  online?: boolean
}

/** Pseudo, amis et apparence des créatures affichées : rien d'autre ne sort. */
export function profileOf(state: GameState) {
  return {
    name: state.name,
    friends: state.friends,
    creatures: state.creatures
      .filter((c) => c.shown && !c.outing)
      .map(visitorOf),
  }
}

/** Ce qu'un ami voit d'une créature. */
export function visitorOf(c: Creature): Visitor {
  const clothes = worn(c.outfit)
  return {
    id: c.id,
    species: c.species,
    stage: stageFor(c.xp),
    variant: c.variant,
    aptitudes: visibleAptitudes(c),
    ...(c.nickname && { nickname: c.nickname }),
    ...(clothes.length && { wearing: clothes[0], worn: clothes }),
    ...(c.shell && { shell: c.shell }),
    ...(c.egg !== 'common' && { egg: c.egg }),
  }
}

/** La créature à dessiner pour un visiteur ; `null` si on ne la connaît pas. */
export function visitorCreature(id: number, v: Visitor): Creature | null {
  if (!Object.hasOwn(SPECIES, v.species) || !STAGES.includes(v.stage)) return null
  if (!['common', 'rare', 'epic', 'legendary'].includes(v.variant)) return null
  const creature = newCreature(id, v.species, () => 0)
  creature.outfit = outfitOf([v.wearing, ...(Array.isArray(v.worn) ? v.worn : [])])
  for (const a of v.aptitudes) {
    if (Object.hasOwn(creature.aptitudes, a)) creature.aptitudes[a] = APTITUDE_MINUTES
  }
  const shell = v.shell && [1, 2, 3].includes(v.shell) ? v.shell : 0
  const egg = v.egg && ['rare', 'epic', 'legendary'].includes(v.egg) ? v.egg : 'common'
  const nickname = typeof v.nickname === 'string' ? cleanName(v.nickname) : ''
  return { ...creature, nickname, variant: colorOf(creature.species, v.variant), shell, egg, xp: STAGE_XP[v.stage] }
}
