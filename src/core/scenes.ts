/**
 * Les scènes à deux, surtout quand un ami est en visite : qui va où et fait quoi,
 * à chaque instant. Ni réseau ni interface : chaque écran joue les siennes.
 */
export const SCENES = ['salut', 'balle', 'gouter', 'danse', 'saute', 'poursuite', 'sieste'] as const
export type SceneKind = (typeof SCENES)[number]

/** Ce qu'une créature fait pendant sa part de la scène. */
export type Pose = 'wait' | 'joy' | 'rally' | 'eat' | 'dance' | 'sleep'

export interface Cue {
  /** Abscisse (bord gauche) à rejoindre. */
  x: number
  /** De quel côté regarder, une fois arrivée. */
  face: 'left' | 'right'
  pose: Pose
  run?: boolean
  /** En bond, par-dessus l'autre ; le numéro rejoue l'animation. */
  leap?: number
}

/** La place de la scène : les deux bords gauches, et les limites de l'écran. */
export interface Stage {
  left: number
  right: number
  min: number
  max: number
}

/** Écart entre les deux : leurs cases de 144 px se chevauchent sur les marges. */
export const GAP = 108

export const DURATIONS: Record<SceneKind, number> = {
  salut: 3500,
  balle: 8000,
  gouter: 5000,
  danse: 7000,
  saute: 6000,
  poursuite: 7000,
  sieste: 10_000,
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/**
 * Autour de `anchor`, côte à côte, sans sortir des limites. `room` : place à
 * garder libre à droite.
 */
export function stageAt(anchor: number, partner: number, min: number, max: number, room = 0): Stage {
  const side = partner < anchor ? -1 : 1
  const left = clamp(side < 0 ? anchor - GAP : anchor, min, Math.max(min, max - GAP - room))
  return { left, right: Math.min(left + GAP, max), min, max }
}

/** Les consignes de la créature de gauche puis de celle de droite, à l'instant `t`. */
export function cuesAt(kind: SceneKind, t: number, s: Stage): [Cue, Cue] {
  const pair = (a: Pose, b: Pose = a): [Cue, Cue] => [
    { x: s.left, face: 'right', pose: a },
    { x: s.right, face: 'left', pose: b },
  ]
  switch (kind) {
    case 'salut':
      return pair('joy')
    case 'balle':
      return pair('rally')
    case 'gouter':
      return pair('eat')
    case 'sieste':
      return pair('sleep')
    case 'danse': {
      // Elles se tournent ensemble d'un côté puis de l'autre.
      const face = Math.floor(t / 700) % 2 ? 'left' : 'right'
      return pair('dance').map((c) => ({ ...c, face })) as [Cue, Cue]
    }
    case 'saute': {
      // La première saute par-dessus l'autre, puis revient : chacune son tour.
      const [a, b] = pair('wait')
      const over = clamp(s.right + GAP, s.min, s.max)
      if (t < 800) return [a, b]
      if (t < 2900) return [{ ...a, x: over, face: 'left', run: true, leap: 1 }, b]
      if (t < 5000) return [{ ...a, run: true, leap: 2 }, b]
      return pair('joy')
    }
    case 'poursuite': {
      // Du côté qui laisse le plus de place : aller, puis retour.
      const dir = s.max - s.right > s.left - s.min ? 1 : -1
      // Les deux courent d'autant : elles ne finissent jamais l'une sur l'autre.
      const reach = dir * Math.max(0, Math.min(320, dir > 0 ? s.max - s.right : s.left - s.min))
      const face = dir > 0 ? 'right' : 'left'
      const back = dir > 0 ? 'left' : 'right'
      if (t >= 6000) return pair('joy')
      const away = t < 3200
      const at = (from: number, started: boolean): Cue => ({
        x: away && started ? from + reach : from,
        face: away ? face : back,
        pose: 'wait',
        run: true,
      })
      // Celle du côté de la fuite part la première, l'autre la suit. À l'instant 0,
      // toutes deux sont à leur place : c'est là qu'elles se rejoignent d'abord.
      const first = t > 0
      const late = t > 500
      return dir > 0 ? [at(s.left, late), at(s.right, first)] : [at(s.left, first), at(s.right, late)]
    }
  }
}

/** La suivante : pas deux fois de suite la même ; d'abord on se salue. */
export function nextScene(last: SceneKind | null, random: () => number): SceneKind {
  if (!last) return 'salut'
  const others = SCENES.filter((k) => k !== last && k !== 'salut')
  return others[Math.floor(random() * others.length)]!
}
