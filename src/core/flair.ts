/** Les animations propres à une rareté : rien n'en est enregistré dans la partie. */
import { STAGE_XP } from './rules'
import { SPECIES, colorOf } from './species'
import type { Rarity, Species, Variant } from './types'

const ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'unique']

/** La rareté qui se voit : la plus haute de l'espèce et de la couleur. */
export function flairOf(species: Species, variant: Variant): Rarity {
  const kind = SPECIES[species].rarity
  const color = colorOf(species, variant)
  return ORDER.indexOf(kind) >= ORDER.indexOf(color) ? kind : color
}

/** La commune n'a que son éclosion : ni tours, ni traînée, ni gerbe sur ses joies. */
export const showsOff = (tier: Rarity) => tier !== 'common'

/** Durées d'une éclosion, en millisecondes : l'œuf tremble, puis éclate. */
export const HATCH_SHOW: Record<Rarity, { shake: number; burst: number }> = {
  common: { shake: 1200, burst: 1600 },
  rare: { shake: 1800, burst: 2200 },
  epic: { shake: 2600, burst: 3000 },
  legendary: { shake: 3400, burst: 4000 },
  unique: { shake: 5000, burst: 6500 },
}

/** Le tourbillon d'une fusion, avant que la trouvaille surgisse, en millisecondes. */
export const FUSION_SHOW: Record<Rarity, number> = {
  common: 1500,
  rare: 1500,
  epic: 2000,
  legendary: 2800,
  unique: 2800,
}
/** Le temps laissé à la trouvaille avant que l'animation s'efface. */
export const FUSION_REVEAL_MS = 2000

/** Durée d'un tour que fait de lui-même un compagnon peu commun, et son attente. */
export const TRICK_MS = 1600
export const TRICK_EVERY_MS = { min: 15_000, max: 35_000 }

type Seen = { id: number; species: Species; variant: Variant; egg: Variant; shell: number; xp: number }

/** Les numéros recommencent à chaque partie : la clé dit aussi ce que l'œuf contient. */
export const eggKey = (c: Omit<Seen, 'xp'>) => `${c.id}:${c.species}:${c.variant}:${c.egg}:${c.shell}`

/**
 * Les œufs dont cet appareil n'a pas encore montré l'éclosion : ceux qu'il a vus
 * en coquille, tant qu'ils existent. Une créature déjà éclose n'y entre jamais.
 */
export function awaiting(seen: string[], creatures: Seen[]): string[] {
  return creatures.filter((c) => c.xp < STAGE_XP.baby || seen.includes(eggKey(c))).map(eggKey)
}

/**
 * La partie telle que l'appareil la montre : une éclosion pas encore vue reste un œuf,
 * prêt à éclater, dans les listes, le carnet et les menus.
 */
export function sealed<C extends { xp: number }>(creatures: C[], due: (c: C) => boolean): C[] {
  return creatures.map((c) => (due(c) ? { ...c, xp: STAGE_XP.baby - 1 } : c))
}
