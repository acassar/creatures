/** Le metteur en scène : réunit deux créatures et fait jouer leur scène. */
import { onUnmounted, shallowRef, type Ref, type ShallowRef } from 'vue'
import { mood } from './core/game'
import { stageFor } from './core/rules'
import type { Mood } from './core/types'
import {
  cuesAt,
  DURATIONS,
  GAP,
  nextScene,
  stageAt,
  type Cue,
  type SceneKind,
  type Stage,
} from './core/scenes'
import type { Resident } from './useTravel'

/** Les humeurs qui n'ont pas le cœur à jouer. */
const UNWILLING: Mood[] = ['bored', 'sulk', 'angry', 'sleep', 'celebrate', 'tired', 'grumpy']

/** Largeur d'une créature à l'écran. */
const SIZE = 144
const TICK_MS = 100
/** Le temps d'arriver avant qu'on vienne la saluer. */
const ARRIVAL_MS = 2500
/** Au-delà, elles jouent d'où elles sont. */
const APPROACH_MS = 10_000
/** Pause entre deux scènes : courte avec un ami, rare entre compagnons. */
const REST = { visit: [8000, 18_000], home: [90_000, 240_000] } as const

interface Options {
  residents: ShallowRef<Resident[]>
  /** Abscisse (bord gauche) de chacune, par clé. */
  xs: Record<string, number>
  /** Libre de jouer : ni soin en cours, ni ordre, ni pause. */
  free: (r: Resident) => boolean
  /** La partie de la fenêtre qu'elle ne doit pas quitter. */
  area: (r: Resident) => { left: number; width: number } | null
  away: Ref<boolean>
  /** Menu ouvert, créatures cachées : rien de neuf. */
  quiet: () => boolean
}

interface Running {
  kind: SceneKind
  keys: [string, string]
  stage: Stage
  born: number
  /** Début du jeu, une fois les deux réunies. */
  since: number | null
}

export function useScenes({ residents, xs, free, area, away, quiet }: Options) {
  const cues = shallowRef<Record<string, Cue>>({})
  /** La balle qu'elles se renvoient : son point de départ. */
  const ball = shallowRef<{ x: number; width: number } | null>(null)
  let running: Running | null = null
  let last: SceneKind | null = null
  let rest = 0
  /** Pour saluer la nouvelle venue sans attendre. */
  const seen = new Map<string, number>()
  const greeted = new Set<string>()

  function able(r: Resident, now: number) {
    const own = !r.owner
    const feeling = mood(r.creature, own && !r.creature.pocket && away.value)
    return (
      !r.exit &&
      stageFor(r.creature.xp) !== 'egg' &&
      !UNWILLING.includes(feeling) &&
      now - (seen.get(r.key) ?? now) >= ARRIVAL_MS &&
      xs[r.key] !== undefined &&
      free(r)
    )
  }

  /** Deux créatures retenues chacune sur son écran ne peuvent pas se rejoindre. */
  function apart(a: Resident, b: Resident) {
    const one = area(a)
    const other = area(b)
    return !!one && !!other && one.left !== other.left
  }

  /** Un ami et l'une des nôtres, sinon deux des nôtres. */
  function pair(now: number): [Resident, Resident] | null {
    const ready = residents.value.filter((r) => able(r, now))
    const own = ready.filter((r) => !r.owner)
    const friends = ready.filter((r) => r.owner)
    const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!
    const fresh = friends.filter((r) => !greeted.has(r.key))
    const couples = (hosts: Resident[], guests: Resident[]) =>
      hosts.flatMap((a) =>
        guests.filter((b) => b !== a && !apart(a, b)).map((b): [Resident, Resident] => [a, b]),
      )
    const visit = couples(own, fresh.length ? fresh : friends)
    const options = visit.length ? visit : couples(own, own)
    return options.length ? pick(options) : null
  }

  function begin(kind: SceneKind, [host, partner]: [Resident, Resident], now: number) {
    const bounds = area(host) ?? area(partner)
    // Saute-mouton a besoin d'une case de plus, à droite.
    const room = kind === 'saute' ? GAP : 0
    const min = bounds?.left ?? 0
    const max = Math.max(min, (bounds ? bounds.left + bounds.width : window.innerWidth) - SIZE)
    const stage = stageAt(xs[host.key]!, xs[partner.key]!, min, max, room)
    const leftFirst = xs[host.key]! <= xs[partner.key]!
    const keys: [string, string] = leftFirst ? [host.key, partner.key] : [partner.key, host.key]
    running = { kind, keys, stage, born: now, since: null }
    last = kind
  }

  function end(now: number) {
    const visit = residents.value.some((r) => r.owner)
    const [min, max] = REST[visit ? 'visit' : 'home']
    rest = now + min + Math.random() * (max - min)
    running = null
    cues.value = {}
    ball.value = null
  }

  function play(now: number) {
    const scene = running!
    const cast = scene.keys.map((key) => residents.value.find((r) => r.key === key))
    // Dérangées (soin, saisie, départ) : la scène s'arrête là.
    if (cast.some((r) => !r || !able(r, now))) return end(now)
    let t = scene.since === null ? 0 : now - scene.since
    if (scene.since === null) {
      const marks = cuesAt(scene.kind, 0, scene.stage)
      const there = scene.keys.every((key, i) => Math.abs(xs[key]! - marks[i]!.x) < 4)
      if (there || now - scene.born > APPROACH_MS) scene.since = now
    }
    if (t >= DURATIONS[scene.kind]) return end(now)
    // Coupé trop tôt, le salut sera rejoué.
    if (t > 1000) scene.keys.forEach((key) => greeted.add(key))
    const next = cuesAt(scene.kind, t, scene.stage)
    if (scene.since === null) next.forEach((c) => Object.assign(c, { pose: 'wait', run: true }))
    cues.value = { [scene.keys[0]]: next[0], [scene.keys[1]]: next[1] }
    ball.value =
      scene.kind === 'balle' && scene.since !== null
        ? { x: scene.stage.left + SIZE / 2, width: GAP }
        : null
  }

  const timer = window.setInterval(() => {
    const now = Date.now()
    const present = new Set(residents.value.filter((r) => !r.exit).map((r) => r.key))
    for (const key of present) if (!seen.has(key)) seen.set(key, now)
    for (const key of seen.keys()) {
      if (present.has(key)) continue
      seen.delete(key)
      greeted.delete(key)
    }
    if (running) return play(now)
    if (quiet()) return
    // Une amie tout juste arrivée n'attend pas la fin de la pause.
    const newcomer = residents.value.some((r) => r.owner && !greeted.has(r.key) && able(r, now))
    if (now < rest && !newcomer) return
    const cast = pair(now)
    if (!cast) return
    // Entre compagnons, la première attend aussi son heure.
    if (!rest && !cast[1].owner) return void (rest = now + REST.home[0])
    begin(newcomer ? 'salut' : nextScene(last ?? 'salut', Math.random), cast, now)
  }, TICK_MS)
  onUnmounted(() => window.clearInterval(timer))

  /** Mode triche : jouer celle-ci maintenant. Faux s'il manque une partenaire. */
  function force(kind: SceneKind) {
    const now = Date.now()
    if (running) end(now)
    const cast = pair(now)
    if (cast) begin(kind, cast, now)
    return !!cast
  }

  return { cues, ball, force }
}
