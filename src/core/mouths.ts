/**
 * La bouche (ou le bec) de chaque créature, dans une image de sa planche (48 px),
 * tournée vers la droite : là qu'elle tient une lettre. Relevée à l'œil sur la
 * pose au repos ; à revoir si un dessin change (tools/sprites).
 */
import type { Species, Stage } from './types'

type Point = readonly [number, number]
type Grown = Exclude<Stage, 'egg'>

/** Bébé, enfant, ado, adulte, senior. */
const MOUTHS: Record<Species, readonly [Point, Point, Point, Point, Point]> = {
  elephant: [[30, 31], [32, 28], [33, 27], [36, 26], [36, 27]],
  cat: [[31, 31], [32, 26], [33, 23], [36, 21], [36, 23]],
  frog: [[24, 33], [24, 31], [24, 30], [24, 29], [24, 29]],
  duck: [[35, 29], [37, 25], [37, 21], [40, 20], [40, 20]],
  fox: [[36, 32], [38, 30], [39, 29], [41, 25], [41, 25]],
  axolotl: [[33, 37], [34, 35], [36, 34], [37, 33], [37, 33]],
  owl: [[24, 33], [24, 30], [24, 27], [24, 25], [24, 25]],
  redpanda: [[35, 33], [36, 32], [37, 31], [40, 28], [39, 29]],
  octopus: [[26, 35], [26, 34], [26, 32], [27, 29], [27, 30]],
  dragon: [[32, 31], [35, 27], [36, 23], [38, 21], [38, 22]],
  llama: [[34, 30], [36, 26], [37, 22], [40, 20], [40, 21]],
  dog: [[31, 33], [33, 29], [34, 25], [37, 23], [38, 24]],
}

const GROWN: readonly Grown[] = ['baby', 'child', 'teen', 'adult', 'senior']

export const mouthOf = (species: Species, stage: Grown): Point => MOUTHS[species][GROWN.indexOf(stage)]!
