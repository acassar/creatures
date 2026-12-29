/**
 * Qui est sur cet écran, et les voyages : arrivées et départs par les bords,
 * ordres vers un écran, un moniteur ou un ami.
 */
import { computed, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import { visitorCreature } from './core/friends'
import type { Creature } from './core/types'
import {
  CROSS_MS,
  floorAt,
  friendOf,
  friendTarget,
  neighbor,
  nextStep,
  placeOf,
  screenName,
  sideOf,
  type Side,
} from './core/world'
import type { Game } from './useGame'
import { t } from './i18n'

export interface Resident {
  key: string
  creature: Creature
  owner?: string
  /** Pour une créature en visite : son maître et son numéro chez lui. */
  from?: { code: string; id: number }
  enter: Side | null
  exit: Side | null
}

interface MonitorPin {
  monitor: number
  /** Heure de fin, ou `null` jusqu'à nouvel ordre. */
  until: number | null
}

const MONITORS_KEY = 'creatures-monitors'

export function useTravel(game: Game) {
  const { state, world, floors, screen, friends, elsewhere, sync } = game

  /** Moniteurs d'un même PC : un ordre local, qui marche sans serveur. */
  const monitorPins = reactive<Record<number, MonitorPin>>(
    JSON.parse(localStorage.getItem(MONITORS_KEY) ?? '{}'),
  )
  const saveMonitors = () => localStorage.setItem(MONITORS_KEY, JSON.stringify(monitorPins))
  const now = ref(Date.now())
  /** Durées restantes des ordres, datées à la réception. */
  const received = ref(Date.now())
  watch(world, (w, previous) => {
    received.value = Date.now()
    // Envoyée ailleurs ou rappelée depuis un autre appareil : l'ordre de
    // moniteur tombe avec celui que le serveur connaissait.
    for (const id of Object.keys(monitorPins).map(Number)) {
      const pin = w?.pins[id]
      // Seul un changement compte : un ordre pas encore reçu par le serveur laisse
      // voir l'ancien. Au premier message, on rattrape ce qui s'est fait sans nous.
      const changed = previous
        ? previous.pins[id]?.to === screen && pin?.to !== screen
        : !!pin && pin.to !== screen
      if (!w || !changed) continue
      delete monitorPins[id]
      saveMonitors()
    }
  })

  const isHome = computed(() => !world.value || world.value.home === screen)

  /** Ce qui doit être sur cet écran, avec d'où ça vient et où ça va. */
  const wanted = computed(() => {
    const here = new Map<string, Pick<Resident, 'creature' | 'owner' | 'from'>>()
    if (elsewhere.value) return here
    const w = world.value
    for (const creature of state.value.creatures) {
      if (creature.shown && !creature.outing && (!w || placeOf(w, creature.id) === screen)) {
        here.set(`own-${creature.id}`, { creature })
      }
    }
    if (isHome.value) {
      friends.value
        .flatMap((f) => f.creatures.map((v) => ({ f, v })))
        .slice(0, 6)
        .forEach(({ f, v }, i) => {
          const creature = visitorCreature(-1 - i, v)
          if (!creature) return
          const from = v.id === undefined ? undefined : { code: f.code, id: v.id }
          here.set(`${f.code}-${v.id}`, { creature, owner: f.name || t('Ami', 'Friend', 'Freund'), from })
        })
    }
    return here
  })

  const residents = shallowRef<Resident[]>([])
  const leaving = new Map<string, number>()
  /** Où chaque créature était au passage précédent. */
  let places = new Map<string, string | null>()
  /** Sans rangée au passage précédent, personne ne « voyage » : on arrive. */
  let connected = false

  /** Celles qui étaient en sortie au passage précédent. */
  let out = new Set<string>()
  const isOut = (key: string) =>
    state.value.creatures.some((c) => c.outing && `own-${c.id}` === key)

  function refresh() {
    const w = world.value
    const before = new Map(residents.value.map((r) => [r.key, r]))
    const next: Resident[] = []
    for (const [key, { creature, owner, from: home }] of wanted.value) {
      const old = before.get(key)
      window.clearTimeout(leaving.get(key))
      leaving.delete(key)
      let enter = old && !old.exit ? old.enter : null
      if (!old || old.exit) {
        const from = places.get(key)
        if (owner) enter = started ? 'right' : null
        else if (w && from && from !== screen) enter = sideOf(w, screen, from)
        // De retour de sortie, elle entre par le bord.
        else if (out.has(key)) enter = 'right'
      }
      next.push({ key, creature, owner, from: home, enter, exit: null })
    }
    for (const [key, old] of before) {
      if (wanted.value.has(key)) continue
      let exit = old.exit
      if (!exit) {
        const to = w && !old.owner ? placeOf(w, old.creature.id) : null
        if (old.owner || isOut(key)) exit = 'right'
        else if (w && connected && to && to !== screen) exit = sideOf(w, screen, to)
        else continue // Mise au repos : elle disparaît sans voyager.
        leaving.set(
          key,
          window.setTimeout(() => {
            leaving.delete(key)
            residents.value = residents.value.filter((r) => r.key !== key)
          }, CROSS_MS),
        )
      }
      next.push({ ...old, exit })
    }
    out = new Set(state.value.creatures.filter((c) => c.outing).map((c) => `own-${c.id}`))
    places = new Map(
      state.value.creatures.map((c) => [`own-${c.id}`, w ? placeOf(w, c.id) : null]),
    )
    connected = !!w
    residents.value = next
  }
  let started = false
  watch([wanted, world], refresh, { immediate: true })
  // Les premiers visiteurs sont déjà là quand on ouvre.
  const settle = window.setTimeout(() => (started = true), 3000)

  const clock = window.setInterval(() => {
    now.value = Date.now()
    for (const [id, pin] of Object.entries(monitorPins)) {
      if (pin.until !== null && pin.until <= now.value) {
        delete monitorPins[Number(id)]
        saveMonitors()
      }
    }
  }, 1000)
  onUnmounted(() => {
    window.clearInterval(clock)
    window.clearTimeout(settle)
    leaving.forEach((t) => window.clearTimeout(t))
  })

  /** Le bord vers lequel un ordre la fait marcher. */
  function leaveTo(r: Resident): Side | null {
    const w = world.value
    return w && !r.owner && !r.exit ? (nextStep(w, screen, r.creature.id)?.side ?? null) : null
  }

  /** Arrivée à un bord : elle passe, s'il y a quelqu'un de l'autre côté. */
  function cross(id: number, side: Side) {
    const w = world.value
    if (!w) return
    const step = nextStep(w, screen, id)
    if (step) {
      if (step.side === side) sync.cross(id, step.to)
      return
    }
    if (w.pins[id]) return
    const to = neighbor(w, screen, side)
    if (to) sync.cross(id, to)
  }

  /** Les bords qu'elle peut passer d'elle-même ; aucun sous un ordre. */
  function neighbors(r: Resident) {
    const w = world.value
    const free = !!w && !r.owner && !w.pins[r.creature.id]
    return {
      left: free && !!neighbor(w, screen, 'left'),
      right: free && !!neighbor(w, screen, 'right'),
    }
  }

  /** La partie de la fenêtre où un ordre la garde. */
  function bounds(r: Resident) {
    const pin = r.owner ? undefined : monitorPins[r.creature.id]
    return (pin && floors.value[pin.monitor]) ?? null
  }

  /** `monitor` : « monitor:1 » ; sinon un écran ou un ami. */
  function send(id: number, to: string, minutes: number | null) {
    delete monitorPins[id]
    if (to.startsWith('monitor:')) {
      monitorPins[id] = {
        monitor: Number(to.slice(8)),
        until: minutes === null ? null : Date.now() + minutes * 60_000,
      }
      sync.order(id, screen, minutes)
    } else sync.order(id, to, minutes)
    saveMonitors()
  }

  function recall(id: number) {
    delete monitorPins[id]
    saveMonitors()
    sync.recall(id)
  }

  /** Rappelle ici toutes celles qui sont sous un ordre ou parties ailleurs. */
  function recallAll() {
    for (const { id } of state.value.creatures) {
      const { order, away } = status(id)
      if (order || away) recall(id)
    }
  }

  /** Destinations possibles d'un ordre. */
  const targets = computed(() => {
    const list: { to: string; label: string; absent?: boolean }[] = []
    if (floors.value.length > 1) {
      floors.value.forEach((_, i) => list.push({ to: `monitor:${i}`, label: t(`PC, écran ${i + 1}`, `PC, screen ${i + 1}`, `PC, Bildschirm ${i + 1}`) }))
    }
    const w = world.value
    if (!w) return list
    for (const s of w.screens) {
      if (s.id === screen && floors.value.length > 1) continue
      const label = screenName(w.screens, s.id) + (s.id === screen ? t(' (ici)', ' (here)', ' (hier)') : '')
      list.push({ to: s.id, label })
    }
    for (const f of friends.value) {
      const place = t(
        `Chez ${f.name || 'mon ami'}`,
        `${f.name || 'My friend'}’s place`,
        `Bei ${f.name || 'meinem Freund'}`,
      )
      const absent = f.online === false
      const label = absent ? `${place} (${t('absent', 'offline', 'offline')})` : place
      list.push({ to: friendTarget(f.code), label, absent })
    }
    return list
  })

  const placeName = (place: string) => {
    const code = friendOf(place)
    if (code) {
      const name = friends.value.find((f) => f.code === code)?.name
      return t(`Chez ${name || 'un ami'}`, `At ${name || 'a friend'}’s`, `Bei ${name || 'einem Freund'}`)
    }
    return screenName(world.value?.screens ?? [], place)
  }

  /** Pour le panneau : où elle est et l'ordre en cours. */
  function status(id: number) {
    const w = world.value
    const place = w ? placeOf(w, id) : null
    const monitor = monitorPins[id]
    const pin = w?.pins[id]
    let order: string | null = null
    let left: number | null = null
    if (monitor) {
      const n = monitor.monitor + 1
      order = t(`PC, écran ${n}`, `PC, screen ${n}`, `PC, Bildschirm ${n}`)
      left = monitor.until === null ? null : monitor.until - now.value
    } else if (pin) {
      order = placeName(pin.to)
      left = pin.left === null ? null : pin.left - (now.value - received.value)
    }
    return {
      place: place === null || place === screen ? t('Ici', 'Here', 'Hier') : placeName(place),
      away: place !== null && place !== screen,
      order,
      minutes: left === null ? null : Math.max(1, Math.ceil(left / 60_000)),
    }
  }

  /** Le moniteur et la position d'une abscisse, pour poser le panneau. */
  const floor = (x: number) => floorAt(floors.value, x)

  /** Amis chez qui l'une des nôtres est arrivée. */
  const visiting = () =>
    state.value.creatures.flatMap((c) => {
      const place = c.shown && !c.outing ? world.value?.places[c.id] : undefined
      return (place && friendOf(place)) || []
    })

  /** Sur un moniteur qu'un plein écran recouvre, elle ne se montre pas. */
  const covered = (x: number | undefined) => x !== undefined && !!floorAt(floors.value, x)?.covered

  return {
    residents,
    isHome,
    neighbors,
    targets,
    leaveTo,
    cross,
    bounds,
    send,
    recall,
    recallAll,
    status,
    floor,
    visiting,
    covered,
  }
}

export type Travel = ReturnType<typeof useTravel>
