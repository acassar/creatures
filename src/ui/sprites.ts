import type { AccessoryId, ItemId } from '../core/items'
import type { Stamp } from '../core/letters'
import type { Aptitude, Mood, Shell, Species, Stage, Variant } from '../core/types'

export const FRAME = 48
export const COLUMNS = 4

/** Même ordre que les lignes écrites par tools/sprites/build.py. */
export const ANIMATIONS = {
  idle: { row: 0, frames: 4, ms: 400 },
  walk: { row: 1, frames: 4, ms: 180 },
  sleep: { row: 2, frames: 2, ms: 900 },
  eat: { row: 3, frames: 4, ms: 250 },
  play: { row: 4, frames: 4, ms: 220 },
  joy: { row: 5, frames: 4, ms: 160 },
  sulk: { row: 6, frames: 2, ms: 1100 },
  angry: { row: 7, frames: 2, ms: 220 },
  bored: { row: 8, frames: 4, ms: 800 },
  request: { row: 9, frames: 4, ms: 260 },
  held: { row: 10, frames: 4, ms: 130 },
} as const

export const EGG_ANIMATIONS = {
  idle: { row: 0, frames: 4, ms: 500 },
  crack: { row: 1, frames: 4, ms: 500 },
} as const

export type AnimationName = keyof typeof ANIMATIONS

/** La pose de chaque humeur à l'arrêt. */
export const MOOD_ANIMATIONS: Record<Mood, AnimationName> = {
  happy: 'idle',
  curious: 'request',
  playful: 'play',
  cuddly: 'idle',
  dreamy: 'idle',
  focused: 'idle',
  excited: 'play',
  dance: 'joy',
  tired: 'bored',
  grumpy: 'angry',
  request: 'request',
  bored: 'bored',
  sulk: 'sulk',
  angry: 'angry',
  sleep: 'sleep',
  celebrate: 'joy',
}

const files = import.meta.glob<string>('../assets/sprites/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

const sheet = (name: string): string => files[`../assets/sprites/${name}.png`]!

/** L'allure d'un œuf ne dit rien de l'espèce : elle reste une surprise. */
export const eggUrl = (shell: Shell, egg: Variant = 'common'): string =>
  sheet(`${shell ? `egg-${shell}` : 'egg'}${egg === 'common' ? '' : `-${egg}`}`)

export const sheetUrl = (
  species: Species,
  stage: Stage,
  variant: Variant,
  shell: Shell = 0,
  egg: Variant = 'common',
): string => (stage === 'egg' ? eggUrl(shell, egg) : sheet(`${species}-${stage}-${variant}`))

export const boxUrl = (layer: 'back' | 'front'): string => sheet(`box-${layer}`)

export const itemUrl = (id: ItemId): string => sheet(`item-${id}`)

/** Couche de l'accessoire porté. */
export const wornUrl = (species: Species, stage: Stage, id: AccessoryId): string =>
  sheet(`acc-${species}-${stage}-${id}`)

/** Couche d'accessoire d'une aptitude, à superposer à la planche de la créature. */
export const accessoryUrl = (species: Species, stage: Stage, aptitude: Aptitude): string =>
  sheet(`acc-${species}-${stage}-${aptitude}`)

export type Icon = 'heart' | 'sleep' | 'anger' | 'spark' | 'cloud' | 'apple' | 'ball' | 'note' | 'question' | 'code' | 'bubbles' | 'scribble' | 'fly' | 'stink' | 'poop' | 'treat' | 'letter' | `stamp-${Stamp}`

export const iconUrl = (name: Icon): string => files[`../assets/sprites/fx-${name}.png`]!
