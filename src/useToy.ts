/**
 * Le jeu avec un objet lancé : on le tient, il vole, les créatures libres courent
 * après et le poussent, puis l'une d'elles le rapporte au carton.
 */
import { onUnmounted, reactive, shallowRef } from 'vue'
import {
  abandoned,
  fly,
  flick,
  kick,
  playedOut,
  throwHabit,
  TOY_PLAY_MS,
  TOY_SIZE,
  within,
  type Sample,
  type Habit,
  type Toy,
  type ToyId,
} from './core/toy'
import type { AnimationName } from './ui/sprites'
import type { Errand } from './useErrands'

/** Largeur d'une créature à l'écran. */
const SIZE = 144
const TICK_MS = 50
/** Le temps de rapporter l'objet ; au-delà, il rentre tout seul. */
const BRING_MS = 15_000

export interface Flying extends Toy {
  item: ToyId
  /** Dans la main du joueur, libre, ou sur le dos d'une créature. */
  phase: 'held' | 'loose' | 'carried'
}

export interface Player {
  key: string
  /** La partie de la fenêtre qu'elle ne doit pas quitter. */
  area: { left: number; width: number } | null
}

interface Options {
  /** Abscisse (bord gauche) de chaque créature, par clé. */
  xs: Record<string, number>
  /** Devant, à la hauteur de l'objet. */
  near: (key: string) => boolean
  /** Celles qui peuvent jouer en ce moment. */
  players: () => Player[]
  /** Où se tenir devant le carton. */
  box: () => number
  /** Le bas du moniteur sous cette abscisse, au-dessus du bas de la fenêtre. */
  ground: (x: number) => number
  /** L'objet ne peut plus être à l'écran (retiré du carton, plein écran…). */
  gone: (item: ToyId, x: number) => boolean
  image: (item: ToyId) => string
  /** Marge sous le sol, en pixels (page du téléphone). */
  margin: () => number
  /** Le doigt ou la souris tient l'objet. */
  drag: (active: boolean) => void
  /** Lâché sur le carton : il y rentre sans jeu. */
  overBox: (x: number, y: number) => boolean
  /** Elle vient de toucher l'objet pour la première fois de ce lancer. */
  played: (key: string, points: number) => void
}

export function useToy(options: Options) {
  const toy = shallowRef<Flying | null>(null)
  /** Les courses et les mines de celles qui jouent, par clé. */
  const chase = reactive<Record<string, Errand>>({})
  const poses = reactive<Record<string, AnimationName | null>>({})
  const ready: Record<string, number> = {}
  /** Qui a déjà touché l'objet de ce lancer, et ce qu'il rapporte à chacune. */
  const touched = new Set<string>()
  let habit: Habit | null = null
  let points: number | null = null
  let kicks = 0
  let since = 0
  let carrier: string | null = null
  let release: (() => void) | null = null

  function leave(key: string) {
    delete chase[key]
    delete poses[key]
  }
  function calm() {
    Object.keys(chase).forEach(leave)
    carrier = null
  }
  function end() {
    release?.()
    calm()
    toy.value = null
  }

  /**
   * Pris au carton ou au sol : il suit le pointeur jusqu'au lâcher. `from` : le
   * début du geste, pour qu'un coup sec garde son élan.
   */
  function grab(item: ToyId, e: PointerEvent, from?: Sample) {
    release?.()
    calm()
    const samples: Sample[] = from ? [from] : []
    // L'élément touché peut disparaître (menu fermé) : la page garde le pointeur.
    try {
      document.documentElement.setPointerCapture(e.pointerId)
    } catch {
      // Pointeur déjà relâché.
    }
    const follow = (p: PointerEvent) => {
      samples.push({ x: p.clientX, y: p.clientY, at: performance.now() })
      if (samples.length > 20) samples.shift()
      const ground = options.ground(p.clientX) + options.margin()
      const h = Math.max(0, window.innerHeight - p.clientY - ground - TOY_SIZE / 2)
      toy.value = { item, phase: 'held', x: p.clientX, h, vx: 0, vy: 0 }
    }
    const move = (p: PointerEvent) => {
      if (p.pointerId !== e.pointerId) return
      // Bouton relâché hors de la fenêtre.
      if (p.pointerType === 'mouse' && !(p.buttons & 1)) return up(p)
      follow(p)
    }
    const up = (p: PointerEvent) => {
      if (p.pointerId !== e.pointerId || !toy.value) return
      const tail = samples[samples.length - 1]
      if (p.type === 'pointerup' && tail && (tail.x !== p.clientX || tail.y !== p.clientY)) follow(p)
      release?.()
      if (p.type === 'pointerup' && options.overBox(p.clientX, p.clientY)) return end()
      kicks = 0
      touched.clear()
      points = null
      since = Date.now()
      toy.value = { ...toy.value, phase: 'loose', ...flick(samples, performance.now()) }
    }
    release = () => {
      release = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      options.drag(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    options.drag(true)
    follow(e)
  }

  /** Où se mettre pour le toucher, sans sortir de sa partie de la fenêtre. */
  function beside(p: Player, x: number) {
    const center = (options.xs[p.key] ?? 0) + SIZE / 2
    const min = p.area?.left ?? 0
    const max = p.area ? p.area.left + p.area.width : window.innerWidth
    return Math.max(min, Math.min(x - SIZE / 2 + (center < x ? -28 : 28), max - SIZE))
  }
  const reaches = (p: Player, t: Toy) =>
    t.h < 70 && options.near(p.key) && Math.abs((options.xs[p.key] ?? Infinity) + SIZE / 2 - t.x) < 60
  const nearest = (players: Player[], x: number) =>
    [...players].sort(
      (a, b) =>
        Math.abs((options.xs[a.key] ?? 0) + SIZE / 2 - x) - Math.abs((options.xs[b.key] ?? 0) + SIZE / 2 - x),
    )[0]

  function tick(dt: number) {
    let current = toy.value
    if (!current) return
    if (options.gone(current.item, current.x)) return end()
    if (current.phase === 'held') return
    const now = Date.now()
    const players = options.players()
    for (const key of Object.keys(chase)) if (!players.some((p) => p.key === key)) leave(key)

    if (current.phase === 'carried') {
      // Dérangée en route : l'objet est rentré au carton.
      const p = players.find((x) => x.key === carrier)
      if (!p || !within(p.area, options.box() + SIZE / 2) || now - since > BRING_MS) return end()
      const goal = options.box()
      chase[p.key] = { x: goal, carry: options.image(current.item) }
      if (Math.abs((options.xs[p.key] ?? Infinity) - goal) < 4 && options.near(p.key)) end()
      return
    }

    const floor = options.ground(current.x)
    const ceiling = window.innerHeight - floor - options.margin() - TOY_SIZE
    const flown = fly(current, dt, window.innerWidth, ceiling)
    // D'un moniteur à l'autre, le sol change mais l'objet ne saute pas.
    current = { ...current, ...flown, h: Math.max(0, flown.h + floor - options.ground(flown.x)) }
    const done = playedOut(kicks, now - since)
    if (!players.length) {
      if (abandoned(kicks, now - since)) return end()
    } else if (done) {
      // Les autres regardent ; la plus proche qui peut le prendre et le rapporter vient.
      const box = options.box() + SIZE / 2
      const able = players.filter((x) => within(x.area, current!.x) && within(x.area, box))
      const p = able.find((x) => x.key === carrier) ?? nearest(able, current.x)
      if (!p) return end()
      for (const other of players) if (other !== p) leave(other.key)
      carrier = p.key
      delete poses[p.key]
      chase[p.key] = { x: beside(p, current.x), carry: null }
      if (now - since > TOY_PLAY_MS + BRING_MS) return end()
      if (reaches(p, current)) {
        since = now
        current = { ...current, phase: 'carried' }
      }
    } else {
      for (const p of players) {
        chase[p.key] = { x: beside(p, current.x), carry: null }
        if (now < (ready[p.key] ?? 0)) continue
        delete poses[p.key]
        if (!reaches(p, current)) continue
        current = { ...current, ...kick(current, options.xs[p.key]! + SIZE / 2, window.innerWidth, Math.random) }
        ready[p.key] = now + 900
        poses[p.key] = 'joy'
        kicks++
        if (!touched.has(p.key)) {
          // Un lancer que personne ne touche n'use pas l'objet.
          if (points === null) ({ habit, points } = throwHabit(habit, current.item, now))
          touched.add(p.key)
          options.played(p.key, points)
        }
        break
      }
    }
    toy.value = current
  }

  let last = performance.now()
  const timer = window.setInterval(() => {
    const now = performance.now()
    // Onglet ralenti : pas de bond d'un coup.
    tick(Math.min(0.1, (now - last) / 1000))
    last = now
  }, TICK_MS)
  onUnmounted(() => {
    window.clearInterval(timer)
    release?.()
  })

  return { toy, chase, poses, grab }
}
