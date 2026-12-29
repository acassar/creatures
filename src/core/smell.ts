/**
 * La vie d'une créature qui pue (le chien) : des bouffées d'odeur, des mouches de
 * temps en temps et des crottes. Rien n'est enregistré : c'est un spectacle.
 */

/** Une alternance : présent pendant `left` secondes, ou absent pendant ce temps. */
export interface Bout {
  on: boolean
  left: number
}
export interface Smell {
  stink: Bout
  flies: Bout
  /** Secondes avant la prochaine crotte. */
  poop: number
}

type Range = [number, number]
/** Durées en secondes. Elle pue souvent ; les mouches passent de temps en temps. */
export const STINK: { on: Range; off: Range } = { on: [30, 60], off: [15, 40] }
export const FLIES: { on: Range; off: Range } = { on: [30, 60], off: [90, 240] }
export const FIRST_POOP: Range = [60, 180]
export const POOP_EVERY: Range = [240, 480]
export const MAX_POOPS = 3
/** Une crotte oubliée finit par disparaître. */
export const POOP_SECONDS = 900

const between = ([min, max]: Range, random: () => number) => min + random() * (max - min)

export function newSmell(random: () => number = Math.random): Smell {
  return {
    stink: { on: true, left: between(STINK.on, random) },
    flies: { on: false, left: between(FLIES.off, random) / 3 },
    poop: between(FIRST_POOP, random),
  }
}

function advance(bout: Bout, seconds: number, range: typeof STINK, random: () => number): Bout {
  const left = bout.left - seconds
  if (left > 0) return { on: bout.on, left }
  return { on: !bout.on, left: between(bout.on ? range.off : range.on, random) }
}

/** `canPoop` : réveillée, posée au sol. Sinon la crotte attend. */
export function tickSmell(
  smell: Smell,
  seconds: number,
  canPoop: boolean,
  random: () => number = Math.random,
): { smell: Smell; pooped: boolean } {
  let poop = smell.poop - (canPoop ? seconds : 0)
  const pooped = canPoop && poop <= 0
  if (pooped) poop = between(POOP_EVERY, random)
  return {
    smell: {
      stink: advance(smell.stink, seconds, STINK, random),
      flies: advance(smell.flies, seconds, FLIES, random),
      poop,
    },
    pooped,
  }
}
