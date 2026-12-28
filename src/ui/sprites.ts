import type { Stage, Variant } from '../core/types'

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

const files = import.meta.glob<string>('../assets/sprites/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function sheetUrl(stage: Stage, variant: Variant | null): string {
  const name = stage === 'egg' ? 'egg' : `${stage}-${variant ?? 'common'}`
  return files[`../assets/sprites/${name}.png`]!
}

export type Icon = 'heart' | 'sleep' | 'anger' | 'spark' | 'cloud' | 'apple' | 'ball'

export const iconUrl = (name: Icon): string => files[`../assets/sprites/fx-${name}.png`]!
