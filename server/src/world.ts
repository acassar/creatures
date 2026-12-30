/**
 * Où est chaque créature. Les écrans d'un espace forment une rangée, de gauche à
 * droite ; une créature est sur un seul d'entre eux, ou chez un ami. Rien ici ne
 * touche à la sauvegarde.
 */
import type { Device, WorldMessage } from './protocol.js'

export interface Pin {
  /** Identifiant d'écran, ou `friend:<code>`. */
  to: string
  /** Fin de l'ordre ; `null` jusqu'à nouvel ordre. */
  until: number | null
  /** Arrivée chez l'ami. Sans effet pour un écran. */
  arrived?: boolean
}

export interface Screen {
  id: string
  device: Device
}

export interface World {
  /** Rangée des écrans déjà vus, présents ou non. */
  order: string[]
  pins: Record<string, Pin>
  /** Seulement les créatures qui ne sont pas sur l'écran d'accueil. */
  places: Map<number, string>
}

export const MAX_SCREENS = 16
const MAX_PINS = 20
const MAX_MINUTES = 60 * 24 * 30

export const SCREEN_ID = /^[\w-]{8,40}$/
const FRIEND = /^friend:([0-9a-f]{12})$/
export const friendOf = (to: string): string | null => FRIEND.exec(to)?.[1] ?? null

export const creatureId = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 1_000_000

/** Ajoute les nouveaux écrans au bout de la rangée. */
export function see(world: World, screen: string, present: Screen[]): boolean {
  if (world.order.includes(screen)) return false
  world.order.push(screen)
  // Un navigateur vidé change d'identifiant : on oublie les plus anciens des
  // écrans éteints, jamais un écran allumé.
  while (world.order.length > MAX_SCREENS) {
    const gone = world.order.findIndex((id) => id !== screen && !present.some((s) => s.id === id))
    if (gone < 0) break
    world.order.splice(gone, 1)
  }
  return true
}

/** Les écrans présents, dans l'ordre de la rangée. */
export function row(world: World, present: Screen[]): Screen[] {
  return world.order.flatMap((id) => present.find((s) => s.id === id) ?? [])
}

export function placeOf(world: World, screens: Screen[], home: string | null, id: number): string | null {
  const pin = world.pins[id]
  if (pin?.arrived && friendOf(pin.to)) return pin.to
  const place = world.places.get(id)
  return place && screens.some((s) => s.id === place) ? place : home
}

/**
 * La créature passe le bord : vers un écran voisin, ou chez l'ami où on l'envoie.
 * Seul l'écran qui la porte peut le demander.
 */
export function cross(
  world: World,
  screens: Screen[],
  home: string | null,
  from: string,
  id: number,
  to: string,
): boolean {
  if (placeOf(world, screens, home, id) !== from) return false
  const pin = world.pins[id]
  if (friendOf(to)) {
    if (pin?.to !== to) return false
    pin.arrived = true
  } else {
    const at = screens.findIndex((s) => s.id === from)
    const next = screens.findIndex((s) => s.id === to)
    if (next < 0 || Math.abs(next - at) !== 1) return false
    // Sous un ordre, elle ne peut que s'en approcher.
    if (pin) {
      const goal = screens.findIndex((s) => s.id === pin.to)
      if (goal < 0 || Math.abs(goal - next) >= Math.abs(goal - at)) return false
    }
  }
  world.places.set(id, to)
  return true
}

export function send(world: World, id: number, to: string, minutes: number | null, now: number): boolean {
  if (!friendOf(to) && !world.order.includes(to)) return false
  if (minutes !== null && !(minutes > 0 && minutes <= MAX_MINUTES)) return false
  if (!world.pins[id] && Object.keys(world.pins).length >= MAX_PINS) return false
  // Revenue d'un ami pour repartir ailleurs, elle repasse par l'accueil.
  if (friendOf(world.places.get(id) ?? '')) world.places.delete(id)
  world.pins[id] = { to, until: minutes === null ? null : now + minutes * 60_000 }
  return true
}

/** Plus d'ordre, et elle vient tout de suite sur l'écran qui la rappelle. */
export function recall(world: World, id: number, screen: string): void {
  delete world.pins[id]
  world.places.set(id, screen)
}

/** Les ordres arrivés à leur terme : la créature rentre à l'accueil. */
export function expire(world: World, now: number): Pin[] {
  const done: Pin[] = []
  for (const [id, pin] of Object.entries(world.pins)) {
    if (pin.until === null || pin.until > now) continue
    done.push(pin)
    delete world.pins[id]
    world.places.delete(Number(id))
  }
  return done
}

export function describe(world: World, screens: Screen[], home: string | null, now: number): WorldMessage {
  const places: Record<string, string> = {}
  for (const id of new Set([...world.places.keys(), ...Object.keys(world.pins).map(Number)])) {
    const place = placeOf(world, screens, home, id)
    if (place && place !== home) places[id] = place
  }
  const pins: WorldMessage['pins'] = {}
  for (const [id, pin] of Object.entries(world.pins)) {
    // La durée restante, pas l'heure : les horloges des appareils diffèrent.
    pins[id] = { to: pin.to, left: pin.until === null ? null : Math.max(0, pin.until - now) }
  }
  return { screens, home, places, pins }
}
