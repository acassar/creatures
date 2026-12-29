/**
 * La rangée des écrans vue par un appareil : où est chaque créature, par quel bord
 * elle part, et les moniteurs d'un même PC. Le serveur en est l'arbitre (voir
 * server/src/world.ts) ; ici, ni réseau ni interface.
 */
import { t, words } from '../i18n'

export type Side = 'left' | 'right'

export interface Screen {
  id: string
  device: 'desktop' | 'vscode' | 'phone'
}

export interface World {
  /** De gauche à droite. */
  screens: Screen[]
  home: string | null
  places: Record<string, string>
  pins: Record<string, { to: string; left: number | null }>
}

/** Durée du passage d'un bord : les deux écrans l'animent en même temps. */
export const CROSS_MS = 1600

export const friendTarget = (code: string) => `friend:${code}`
export const friendOf = (to: string): string | null => (to.startsWith('friend:') ? to.slice(7) : null)

export const placeOf = (world: World, id: number): string | null => world.places[id] ?? world.home

const at = (world: World, screen: string) => world.screens.findIndex((s) => s.id === screen)

export function neighbor(world: World, me: string, side: Side): string | null {
  const i = at(world, me)
  return i < 0 ? null : (world.screens[i + (side === 'left' ? -1 : 1)]?.id ?? null)
}

/** De quel côté de `me` se trouve un autre écran ; un ami est hors de la rangée. */
export function sideOf(world: World, me: string, other: string): Side {
  const i = at(world, me)
  const j = at(world, other)
  if (j >= 0) return j < i ? 'left' : 'right'
  // Chez un ami : par un bord libre.
  return i === 0 && world.screens.length > 1 ? 'left' : 'right'
}

export interface Exit {
  to: string
  side: Side
}

/** Sous un ordre, le prochain passage à faire depuis cet écran. */
export function nextStep(world: World, me: string, id: number): Exit | null {
  const pin = world.pins[id]
  if (!pin || pin.to === me || placeOf(world, id) !== me) return null
  const side = sideOf(world, me, pin.to)
  if (friendOf(pin.to)) return { to: pin.to, side }
  if (at(world, pin.to) < 0) return null
  const to = neighbor(world, me, side)
  return to ? { to, side } : null
}

const NAMES = words<Screen['device']>({
  desktop: ['PC', 'PC', 'PC'],
  vscode: ['VS Code', 'VS Code', 'VS Code'],
  phone: ['Téléphone', 'Phone', 'Handy'],
})

/** « PC », « Téléphone », « Téléphone 2 »… */
export function screenName(screens: Screen[], id: string): string {
  const screen = screens.find((s) => s.id === id)
  if (!screen) return t('Écran éteint', 'Screen off', 'Bildschirm aus')
  const same = screens.filter((s) => s.device === screen.device)
  const name = NAMES[screen.device]
  return same.length > 1 ? `${name} ${same.indexOf(screen) + 1}` : name
}

/** Un moniteur dans la fenêtre du bureau, en pixels CSS. */
export interface Floor {
  left: number
  width: number
  /** Hauteur de son bas au-dessus du bas de la fenêtre. */
  lift: number
  /** Une application en plein écran le recouvre. */
  covered?: boolean
}

/** Le moniteur sous l'abscisse `x`, ou le plus proche. */
export function floorAt(floors: Floor[], x: number): Floor | undefined {
  const gap = (f: Floor) => Math.max(f.left - x, 0, x - (f.left + f.width))
  return [...floors].sort((a, b) => gap(a) - gap(b))[0]
}
