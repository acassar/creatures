/**
 * L'objet lancé hors du carton : son vol, ses rebonds, le coup que lui donne une
 * créature. Rien n'est enregistré et il ne quitte jamais l'inventaire. Ni interface
 * ni réseau : chaque écran joue le sien.
 */
import type { ItemId } from './items'
import { TOY_FRESH_MS, TOY_POINTS, TOY_POINTS_MIN, TOY_POINTS_STEP } from './rules'
import type { Stage } from './types'

/** Ce qui se lance : la balle du carton, que chacun a, ou une de ses trouvailles. */
export type ToyId = ItemId | 'ball'

/** Position du milieu, hauteur au-dessus du sol et vitesses, en pixels et secondes. */
export interface Toy {
  x: number
  h: number
  vx: number
  /** Vers le haut. */
  vy: number
}

/** Côté de l'image à l'écran. */
export const TOY_SIZE = 48
/** Touches au bout desquelles une créature le rapporte. */
export const TOY_KICKS = 6
/** Temps de jeu au plus depuis le dernier lancer. */
export const TOY_PLAY_MS = 20_000
/** Sans personne pour jouer, il rentre au carton. */
export const TOY_ALONE_MS = 4000

/** Toute créature éclose vient jouer, même endormie, boudeuse ou fâchée. */
export const plays = (stage: Stage) => stage !== 'egg'

/** Le dernier objet lancé, et combien de fois de suite. */
export interface Habit {
  item: ToyId
  count: number
  at: number
}

/**
 * Ce que rapporte un lancer : changer d'objet garde le plein, relancer le même
 * rapporte de moins en moins.
 */
export function throwHabit(past: Habit | null, item: ToyId, now: number): { habit: Habit; points: number } {
  const again = past?.item === item && now - past.at < TOY_FRESH_MS ? past.count : 0
  return {
    habit: { item, count: again + 1, at: now },
    points: Math.max(TOY_POINTS_MIN, TOY_POINTS - again * TOY_POINTS_STEP),
  }
}

/** Le moment de rapporter l'objet : assez joué. */
export const playedOut = (kicks: number, thrownMs: number) =>
  kicks >= TOY_KICKS || thrownMs > TOY_PLAY_MS

/** Sans personne pour jouer, il rentre seul. */
export const abandoned = (kicks: number, thrownMs: number) =>
  playedOut(kicks, thrownMs) || thrownMs > TOY_ALONE_MS

/** La partie de la fenêtre d'une créature (`null` : toute) atteint cette abscisse. */
export const within = (area: { left: number; width: number } | null, x: number) =>
  !area || (x >= area.left && x <= area.left + area.width)

const GRAVITY = 1400
const MAX_SPEED = 1800
/** Fenêtre sur laquelle se mesure l'élan du geste. */
const FLICK_MS = 100

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/** Avance d'un instant : gravité, rebonds au sol, aux bords et au plafond. */
export function fly(toy: Toy, dt: number, width: number, ceiling: number): Toy {
  let { x, h, vx, vy } = toy
  const half = TOY_SIZE / 2
  vy -= GRAVITY * dt
  x += vx * dt
  h += vy * dt
  if (x < half || x > width - half) {
    x = clamp(x, half, Math.max(half, width - half))
    vx = -vx * 0.7
  }
  if (h > ceiling) {
    h = Math.max(0, ceiling)
    vy = -Math.abs(vy) * 0.5
  }
  if (h <= 0) {
    h = 0
    // Un petit rebond de plus, puis il roule et s'arrête.
    if (vy < 0) vy = -vy * 0.6 < 90 ? 0 : -vy * 0.6
    vx *= Math.pow(0.15, dt)
    if (Math.abs(vx) < 8) vx = 0
  }
  return { x, h, vx, vy }
}

/** Un point du geste ; `y` vers le bas, comme à l'écran. */
export interface Sample {
  x: number
  y: number
  at: number
}

/** L'élan au lâcher ; retenu un instant avant de lâcher, il tombe tout droit. */
export function flick(samples: Sample[], now: number): { vx: number; vy: number } {
  const recent = samples.filter((s) => now - s.at <= FLICK_MS)
  const first = recent[0]
  const last = recent[recent.length - 1]
  if (!first || !last || last.at - first.at < 10) return { vx: 0, vy: 0 }
  const seconds = (last.at - first.at) / 1000
  return {
    vx: clamp((last.x - first.x) / seconds, -MAX_SPEED, MAX_SPEED),
    vy: clamp((first.y - last.y) / seconds, -MAX_SPEED, MAX_SPEED),
  }
}

/** Une créature le touche : il repart à l'opposé, ou vers le milieu près d'un bord. */
export function kick(toy: Toy, from: number, width: number, random: () => number): Toy {
  let dir = toy.x >= from ? 1 : -1
  if ((dir < 0 && toy.x < 160) || (dir > 0 && toy.x > width - 160)) dir = -dir
  return { ...toy, vx: dir * (220 + random() * 200), vy: 320 + random() * 220 }
}

/**
 * Le geste parti d'un objet de la liste le tire-t-il hors du carton ? Au doigt, de
 * haut en bas, il fait défiler la liste : seul un geste de côté ou en biais le tire.
 */
export function pulls(dx: number, dy: number, pointerType: string): boolean {
  return pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy)
}
