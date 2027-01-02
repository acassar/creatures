/**
 * Le pré du téléphone : jusqu'où une créature s'enfonce vers le fond, à quelle
 * taille on la voit, et le ciel de celles qui volent. Les hauteurs se comptent en
 * pixels au-dessus de leur sol de devant. Ni interface ni réseau.
 */
import type { Species } from './types'

/** Celles qui ont des ailes. */
export const flies = (species: Species) => species === 'owl' || species === 'dragon'

/** Décor (tools/decor.py) : sa hauteur, et la ligne où commence le pré. */
export const DECOR_ROWS = 320
export const MEADOW_ROW = 170
/** Part de la hauteur sous leur sol de devant (`.home .creature`). */
const FRONT = 0.08
/** Ce qu'elle perd de sa taille tout au fond. */
const SHRINK = 0.34
/** Taille en vol. */
export const SKY_SCALE = 1 - SHRINK
/** Place gardée en haut : la créature, sa bulle et le bouton du menu. */
const HEADROOM = 220

export interface Field {
  /** La profondeur du pré ; 0 : tout se passe au ras du bas. */
  meadow: number
  /** Le ciel où volent les ailées, s'il y en a la place. */
  sky: { min: number; max: number } | null
}

export const FLAT: Field = { meadow: 0, sky: null }

export function fieldOf(width: number, height: number): Field {
  // La taille du décor affiché, comme dans style.css.
  const shown = width > height ? Math.max(640, height, width * 0.67) : Math.max(960, height)
  const horizon = (shown / DECOR_ROWS) * (DECOR_ROWS - MEADOW_ROW)
  const top = height - height * FRONT - HEADROOM
  // Assez haut pour un ciel : le pré lui laisse la place.
  const roomy = top >= 250
  const meadow = Math.round(Math.max(0, Math.min(horizon - height * FRONT - 24, roomy ? top - 80 : top + 60)))
  return { meadow, sky: roomy ? { min: meadow + 40, max: Math.round(top) } : null }
}

/** Sa taille à cette hauteur : de plus en plus petite vers le fond. */
export function scaleAt(height: number, field: Field): number {
  if (field.meadow <= 0) return 1
  return 1 - SHRINK * Math.max(0, Math.min(1, height / field.meadow))
}

/** L'ordre de dessin, de 1 (fond et ciel) à 8 (devant). */
export const layerAt = (height: number, field: Field) =>
  1 + Math.round(7 * (1 - Math.max(0, Math.min(1, height / Math.max(1, field.meadow)))))
