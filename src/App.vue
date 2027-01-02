<script setup lang="ts">
import { giftMessage } from './ui/giftReply'
import { computed, onMounted, onUnmounted, reactive, ref, watch, watchEffect } from 'vue'
import { bridge, type Region, type TrayAction } from './bridge'
import { itemName, type AccessoryId, type ItemId } from './core/items'
import {
  boxMenuLeft,
  DISCORD_URL,
  versionTag,
  isGeneral,
  menuOnRelaunch,
  MENU_WIDTH,
  placeMenu,
  showsBrought,
  spotAt,
  type Brought,
  type MenuSpot,
  type Panel,
} from './core/menu'
import { friendOf, friendTarget } from './core/world'
import { visitorCreature, visitorOf } from './core/friends'
import { plays, TOY_SIZE, type Sample, type ToyId } from './core/toy'
import { hatchDue, sealed } from './core/flair'
import { behind, type Pile } from './core/tap'
import type { Parcel } from './core/gifts'
import type { Stamp } from './core/letters'
import type { Place } from './core/outings'
import { isHome } from './home'
import { DAILY_MEETINGS, stageFor } from './core/rules'
import { title } from './core/title'
import { t } from './i18n'
import type { Creature as CreatureState, Need } from './core/types'
import Box from './ui/Box.vue'
import BoxPanel from './ui/BoxPanel.vue'
import CollectionPanel from './ui/CollectionPanel.vue'
import Creature from './ui/Creature.vue'
import FriendsPanel from './ui/FriendsPanel.vue'
import OutingSection from './ui/OutingSection.vue'
import GuestPanel from './ui/GuestPanel.vue'
import Guide from './ui/Guide.vue'
import AccountPanel from './ui/AccountPanel.vue'
import SettingsPanel from './ui/SettingsPanel.vue'
import StarterPanel from './ui/StarterPanel.vue'
import ScreensPanel from './ui/ScreensPanel.vue'
import StatusPanel from './ui/StatusPanel.vue'
import TravelPanel from './ui/TravelPanel.vue'
import { iconUrl, itemUrl, type AnimationName } from './ui/sprites'
import { playSound } from './sound'
import { useAlerts } from './useAlerts'
import { sendingRun, useErrands } from './useErrands'
import { useGame } from './useGame'
import { useScenes } from './useScenes'
import { useToy } from './useToy'
import { useTravel, type Resident } from './useTravel'

const game = useGame()
const { state, settings, fullscreen, ready, loadFailed, syncStatus, friendCode, friends } =
  game
const { world, floors, screen, sync } = game
const travel = useTravel(game)
const { residents } = travel
const { refused: alertsRefused } = useAlerts(game)
/** Cachées ou sous un plein écran, elles ne partent pas d'elles-mêmes. */
const STAY = { left: false, right: false }

// `?panel=settings` ouvre un panneau directement pendant le développement.
const panel = ref<Panel | null>(new URLSearchParams(location.search).get('panel') as Panel | null)
const selected = ref(0)
/** La visiteuse dont on a ouvert le panneau, par sa clé. */
const guest = ref<string | null>(null)
const dragging = ref(false)
/** Créatures cachées du bureau : elles continuent de vivre. Au lancement, elles sont là. */
const hidden = ref(false)
/** Juste après les avoir cachées : où les retrouver. */
const farewell = ref(false)
let farewellTimer: number | undefined
function setHidden(next: boolean) {
  hidden.value = next
  farewell.value = next
  window.clearTimeout(farewellTimer)
  if (next) {
    panel.value = null
    guest.value = null
    farewellTimer = window.setTimeout(() => (farewell.value = false), 6000)
  }
}
/** « Mets l'appli à jour » : fermé d'un toucher, il revient au prochain lancement. */
const updateSeen = ref(false)
/** Un pseudo ou un œuf en cours de choix à l'accueil. */
const choosing = ref(false)
watchEffect(
  () =>
    (game.held.value =
      hidden.value ||
      panel.value !== null ||
      guest.value !== null ||
      (choosing.value && !state.value.creatures.length)),
)
// Une éclosion n'est montrée que devant quelqu'un : ni cachée, ni page en arrière-plan.
const pageVisible = ref(document.visibilityState === 'visible')
const seePage = () => (pageVisible.value = document.visibilityState === 'visible')
document.addEventListener('visibilitychange', seePage)
onUnmounted(() => document.removeEventListener('visibilitychange', seePage))
const watching = computed(
  () => pageVisible.value && !hidden.value && !game.fullscreen.value && !state.value.away,
)
/** Son éclosion reste à montrer : jusque-là, elle ne joue pas, ne court pas, ne s'ouvre pas. */
const unhatched = (r: Resident) => !r.owner && hatchDue(r.creature)
/** Éclosion à voir sur cet appareil ; partie sur un autre écran, elle se montre telle quelle. */
const pending = (c: CreatureState) => hatchDue(c) && !travel.status(c.id).away
/** Ce que listes, carnet et menus montrent : l'éclosion à voir y est encore un œuf. */
const seen = computed(() => ({ ...state.value, creatures: sealed(state.value.creatures, pending) }))
/** Ici et pas encore éclose à l'écran : son menu attend, comme un toucher. */
const waiting = (id: number) => residents.value.some((r) => r.creature.id === id && unhatched(r))
/** Ailleurs que sur le bureau, rien ne permettrait de les faire revenir. */
const canHide = bridge.device === 'desktop'
/** Par créature : le soin en cours, son numéro (pour rejouer les effets) et sa place. */
const actions = reactive<Record<string, { name: AnimationName | null; turn: number }>>({})
const positions = reactive<Record<number, number>>({})
/** Le milieu de chacune, visiteurs compris. */
const lefts: Record<string, number> = {}
/** Sur téléphone, la hauteur de chacune dans le pré ou le ciel. */
const depths: Record<string, number> = {}
/** Devant : à portée de l'objet, du carton et de sa partenaire. */
const near = (key: string) => (depths[key] ?? 0) < 24
const places = reactive<Record<string, number>>({})
function moved(r: Resident, x: number) {
  places[r.key] = x + 72
  lefts[r.key] = x
  // Celle qui part n'emmène pas le menu avec elle.
  if (!r.owner && !r.exit) positions[r.creature.id] = x
}
const timers = new Map<string, number>()
const STARTS = [0.75, 0.55, 0.35]

// Une rencontre par jour et par ami : la règle du jeu refuse les suivantes.
const meeting = window.setInterval(() => {
  const { away, day, creatures } = state.value
  if (settings.value.paused || away || !creatures.some((c) => c.shown && !c.outing && stageFor(c.xp) !== 'egg')) return
  // Un ami dont une créature est là, ou chez qui l'une des nôtres est arrivée.
  const present = friends.value.filter((f) => f.creatures.length).map((f) => f.code)
  const next = [...present, ...travel.visiting()].find((code) => !day.met.includes(code))
  if (next && day.met.length < DAILY_MEETINGS) game.act({ kind: 'meet', code: next })
}, 20_000)
onUnmounted(() => window.clearInterval(meeting))

const shown = computed(() => seen.value.creatures.filter((c) => c.shown))
const here = computed(() => residents.value.filter((r) => !r.owner && !r.exit))
/** Celle dont on a ouvert le panneau, ou la première présente ici. */
const current = computed<CreatureState | undefined>(
  () =>
    shown.value.find((c) => c.id === selected.value) ??
    shown.value.find((c) => c.id === here.value[0]?.creature.id) ??
    shown.value[0],
)
/** Aucune ici : sans icône près de l'horloge, il faut un autre accès au menu. */
const allAway = computed(
  () => bridge.device !== 'desktop' && !!world.value && shown.value.length > 0 && !here.value.length,
)
/** Toutes parties en sortie : il ne reste personne à toucher. */
const allOut = computed(() => shown.value.length > 0 && shown.value.every((c) => c.outing))

// Le retour d'une sortie s'annonce jusqu'à ce qu'on l'ouvre, sur un appareil ou un
// autre. Noté aussi ici : celui qui suit n'attend pas la réponse du meneur.
const FOUND_KEY = 'creatures-found'
const seenFound = ref(Number(localStorage.getItem(FOUND_KEY)) || 0)
const news = computed(() => {
  const found = state.value.found
  if (!found || found.seen || found.at === seenFound.value) return null
  const creature = state.value.creatures.find((c) => c.id === found.id)
  if (!creature) return null
  const { item, at, egg, also } = found
  const names = also ? `${itemName(item)} + ${itemName(also)} ★` : itemName(item)
  return { creature, item, at, egg, also, names }
})
const brought = ref<(Brought & { item: ItemId; names: string; egg?: boolean }) | null>(null)
/** Relue à chaque fois : renommée, l'annonce suit. */
const broughtBy = computed(() => seen.value.creatures.find((c) => c.id === brought.value?.id))
const showBrought = computed(
  () => !!brought.value && !!broughtBy.value && showsBrought(brought.value, panel.value, current.value?.id),
)
/** Rien ne sonne pour des créatures cachées ou sous un plein écran (AFF-07). */
const muted = computed(() => hidden.value || game.fullscreen.value)
// Un retour de sortie, un cadeau ou une lettre : un carillon.
watch(
  () => [news.value?.at, ...game.parcels.value.map((p) => p.id)].filter((id) => id !== undefined),
  (now, was) => {
    if (!muted.value && now.some((id) => !was.includes(id))) playSound('news')
  },
)
function openNews() {
  const { creature, at } = news.value!
  // L'annonce disparaît : le menu qu'elle ouvre redit ce qui a été rapporté.
  const { item, egg, names } = news.value!
  brought.value = { id: creature.id, item, egg, names, list: !creature.shown }
  seenFound.value = at
  localStorage.setItem(FOUND_KEY, String(at))
  game.act({ kind: 'found', at })
  guest.value = null
  // Mise au repos depuis : pas de menu à elle, la liste.
  if (!creature.shown) return void (panel.value = 'collection')
  selected.value = creature.id
  panel.value = 'status'
}
/** Depuis la liste du menu général, y compris pour celle qui n'est pas là. */
function openCreature(id: number) {
  if (waiting(id)) return
  selected.value = id
  panel.value = 'status'
}
function onVisit(id: number, code: string, minutes: number | null) {
  travel.send(id, friendTarget(code), minutes)
  panel.value = null
}
function onLeave(place: Place) {
  const { id } = current.value!
  // Partie chez un ami ou sur un autre écran, elle rentrera d'abord ici.
  if (travel.status(id).order) travel.recall(id)
  game.act({ kind: 'outing', id, place })
}

const visited = computed(() =>
  residents.value.find((r) => r.key === guest.value && r.owner && !r.exit),
)
// Repartie : son panneau se ferme.
watch(visited, (r) => r || (guest.value = null))

/** La place de la créature dont le panneau est ouvert. */
const anchor = computed(() => {
  if (!visited.value) return positions[current.value?.id ?? 0]
  const middle = places[visited.value.key]
  return middle === undefined ? undefined : middle - 72
})
/** Le moniteur sur lequel poser les panneaux, et sa place dans la fenêtre. */
const monitor = computed(() => {
  const x = anchor.value
  return travel.floor(x === undefined ? window.innerWidth * 0.75 : x + 72)
})
const above = (lift = 0) => ({ marginBottom: `${lift}px`, maxHeight: `calc(100% - ${lift + 16}px)` })
/** Ce qui se pose au bord droit de la fenêtre. */
const atRight = computed(() => above(travel.floor(window.innerWidth)?.lift))
// À côté de la créature, pour ne pas cacher ses réactions.
const panelLeft = computed(() => {
  const min = monitor.value?.left ?? 0
  const width = monitor.value?.width ?? window.innerWidth
  const x = anchor.value ?? min + width * 0.75
  const before = x - 372
  const side = before >= min + 8 ? before : x + 176
  return Math.max(min + 8, Math.min(side, min + width - 348))
})

/** Le menu général ne suit aucune créature : en bas à droite de l'écran principal. */
const general = computed(() => {
  // Sous un plein écran, un autre : le menu ne se pose pas sur un jeu.
  const free = floors.value.filter((f) => !f.covered)
  const main = free.find((f) => f.primary) ?? free[0]
  const right = main ? main.left + main.width : width.value
  return { left: `${Math.max(main?.left ?? 0, right - 348)}px`, ...above(main?.lift) }
})
// Sur PC, le menu général se glisse par son en-tête ; sa place est propre à l'appareil.
const MENU_KEY = 'creatures-menu'
const menuSpot = ref<MenuSpot | null>(JSON.parse(localStorage.getItem(MENU_KEY) ?? 'null'))
const liftAt = (x: number) => travel.floor(x)?.lift ?? 0
const chosen = computed(() => {
  if (!canHide || !menuSpot.value) return null
  const { left, bottom } = placeMenu(menuSpot.value, width.value, height.value, liftAt)
  // Là où on l'a mis, un plein écran : il revient à sa place d'origine le temps qu'il dure.
  if ([1, MENU_WIDTH - 1].some((dx) => travel.floor(left + dx)?.covered)) return null
  return { left: `${left}px`, ...above(bottom) }
})
/**
 * Les mouvements sont suivis sur la fenêtre : un geste vif quitte l'en-tête avant le
 * seuil, et un simple clic reste celui de l'onglet.
 */
function menuDown(e: PointerEvent) {
  if (!canHide || e.button !== 0) return
  const header = e.currentTarget as HTMLElement
  const el = header.parentElement!
  const rect = el.getBoundingClientRect()
  const from = { x: e.clientX, y: e.clientY, bottom: parseFloat(el.style.marginBottom) || 0 }
  let moved = false
  const move = (to: PointerEvent) => {
    if (!(to.buttons & 1)) return up()
    const [dx, dy] = [to.clientX - from.x, to.clientY - from.y]
    if (!moved) {
      if (Math.hypot(dx, dy) < 5) return
      moved = true
      header.setPointerCapture(to.pointerId)
      onDrag(true)
    }
    const view = { width: width.value, height: height.value, menu: rect.height }
    menuSpot.value = spotAt(rect.left + dx, from.bottom - dy, view, liftAt)
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    if (!moved) return
    onDrag(false)
    localStorage.setItem(MENU_KEY, JSON.stringify(menuSpot.value))
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}
/** Sur PC, le carton ouvre son menu juste au-dessus de lui. */
const overBox = computed(() => {
  const floor = boxFloor.value
  if (!canHide || floor?.covered) return null
  const area = { left: floor?.left ?? 0, width: floor?.width ?? width.value }
  return { left: `${boxMenuLeft(boxLeft.value, BOX_WIDTH, area)}px`, ...above((floor?.lift ?? 0) + BOX_HEIGHT) }
})
/** Celui d'une créature la suit ; absente, il se pose comme le menu général. */
const place = computed(() => {
  if (panel.value === 'box' && overBox.value) return overBox.value
  return isGeneral(panel.value) || (panel.value === 'status' && !here.value.some((r) => r.creature.id === current.value?.id))
    ? (chosen.value ?? general.value)
    : { left: `${panelLeft.value}px`, ...above(monitor.value?.lift) }
})
/** En sortie ou ailleurs : ce que la liste des compagnons dit de chacune. */
const whereabouts = (c: CreatureState) =>
  c.outing ? t('En sortie', 'Out on a trip', 'Unterwegs') : travel.status(c.id).place

const own = (id: number) => `own-${id}`

/** Une créature d'ami, le temps d'apporter sa friandise. */
const delivery = ref<{ creature: CreatureState; owner: string; from: number } | null>(null)
const DELIVERY = 'delivery'
/** La créature d'un ami qui attend, une lettre dans la bouche, qu'on la touche. */
const postman = ref<{
  parcel: Parcel
  creature: CreatureState
  owner: string
  from: number
  leaving: boolean
} | null>(null)
const POSTMAN = 'postman'
const { errands, run, busy } = useErrands(lefts, (key) => {
  if (key === DELIVERY) return !!delivery.value
  if (key === POSTMAN) return !!postman.value
  return residents.value.some((r) => r.key === key && !r.exit)
}, near)

// Le carton : sa place est propre à l'appareil, en part de la largeur.
const BOX_WIDTH = 96
const BOX_HEIGHT = 66
const BOX_KEY = 'creatures-box'
const width = ref(window.innerWidth)
const height = ref(window.innerHeight)
const onResize = () => {
  width.value = window.innerWidth
  height.value = window.innerHeight
}
const boxPart = ref(Number(localStorage.getItem(BOX_KEY) ?? 0.08))
const boxLeft = computed(() => Math.max(0, Math.min(1, boxPart.value)) * (width.value - BOX_WIDTH))
const boxFloor = computed(() => travel.floor(boxLeft.value + BOX_WIDTH / 2))
function moveBox(left: number) {
  boxPart.value = Math.max(0, Math.min(1, left / Math.max(1, width.value - BOX_WIDTH)))
  localStorage.setItem(BOX_KEY, String(boxPart.value))
}
/** Rangé hors de vue, sur cet appareil seulement ; il revient par le menu général. */
const BOX_HIDDEN_KEY = 'creatures-box-hidden'
const boxHidden = ref(canHide && localStorage.getItem(BOX_HIDDEN_KEY) === '1')
function toggleBox() {
  boxHidden.value = !boxHidden.value
  localStorage.setItem(BOX_HIDDEN_KEY, boxHidden.value ? '1' : '0')
}
const boxItems = computed(() => Object.keys(state.value.items) as ItemId[])
/** Où se tient une créature devant le carton, et le bord le plus proche. */
const atBox = () => Math.max(0, Math.min(boxLeft.value + BOX_WIDTH - 24, width.value - 144))
const offEdge = () => (boxLeft.value < width.value / 2 ? -144 : width.value)

/** Une des nôtres, ici et libre, la plus proche du carton. */
function courier(): Resident | undefined {
  const gap = (r: Resident) => Math.abs((lefts[r.key] ?? 0) - atBox())
  return here.value
    .filter(
      (r) => stageFor(r.creature.xp) !== 'egg' && !unhatched(r) && !busy(r.key) && !travel.leaveTo(r),
    )
    .sort((a, b) => gap(a) - gap(b))[0]
}
/** Elle l'emporte, si elle est restée libre pendant l'envoi (ni repas, ni habillage). */
function carryAway(r: Resident | undefined, image: string) {
  if (r && !busy(r.key)) run(r.key, sendingRun(atBox, offEdge, image))
}
/** La friandise part tout de suite ; l'animation suit, si une créature est là. */
async function sendTreat(code: string) {
  const r = courier()
  const reply = await game.offer(code, { kind: 'treat' }, r && visitorOf(r.creature))
  if (reply.ok) {
    panel.value = null
    carryAway(r, iconUrl('treat'))
  }
  return reply
}
/** Pareil pour un objet ; personne de libre, le menu reste et annonce l'envoi. */
async function giveItem(code: string, item: ItemId) {
  const r = courier()
  const reply = await game.offer(code, { kind: 'item', item })
  if (reply.ok && r && !busy(r.key)) {
    panel.value = null
    carryAway(r, itemUrl(item))
  }
  return reply
}
const giveEgg = (code: string, id: number) => game.offer(code, { kind: 'egg', id })
/** Affichées, écloses, ni en sortie, ni chez un ami, ni occupées : libres de porter une lettre. */
const couriers = computed(() =>
  shown.value.filter(
    (c) =>
      !c.outing &&
      stageFor(c.xp) !== 'egg' &&
      !hatchDue(c) &&
      !errands[own(c.id)] &&
      !friendOf(world.value?.pins[c.id]?.to ?? ''),
  ),
)
/** Elle emporte la lettre, si elle est ici ; ailleurs, la lettre part sans le spectacle. */
async function sendLetter(code: string, text: string, stamp: Stamp, courier: number, id: string) {
  const c = couriers.value.find((x) => x.id === courier)
  if (!c) return { ok: false, reason: 'invalid' } as const
  const reply = await game.write(code, { kind: 'letter', text, stamp, courier: visitorOf(c) }, id)
  const r = here.value.find((x) => x.creature.id === c.id)
  if (reply.ok && r && !busy(r.key)) {
    panel.value = null
    carryAway(r, iconUrl('letter'))
  }
  return reply
}
/** La lettre qu'on lit, prise à la porteuse. */
const reading = ref<{ from: string; name: string; text: string; stamp: Stamp } | null>(null)
const replyTo = ref('')
/** À côté du carton, du côté où il y a de la place. */
const postX = () => Math.max(0, Math.min(atBox() + (boxLeft.value < width.value / 2 ? 130 : -130), width.value - 144))
function read() {
  const p = postman.value
  if (!p || p.leaving || p.parcel.gift.kind !== 'letter') return
  const { text, stamp } = p.parcel.gift
  panel.value = null
  guest.value = received.value = null
  reading.value = { from: p.parcel.from, name: p.parcel.name, text, stamp }
  game.openParcel(p.parcel)
  p.leaving = true
  run(POSTMAN, [{ to: offEdge, done: () => (postman.value = null) }])
}
const canReply = computed(
  () =>
    !!reading.value &&
    state.value.friends.includes(reading.value.from) &&
    friends.value.some((f) => f.code === reading.value!.from),
)
function reply() {
  replyTo.value = reading.value!.from
  reading.value = null
  panel.value = 'friends'
}
/** Une à la fois, à l'accueil ; ouverte ailleurs ou ami coupé, elle s'en va. */
function postmen() {
  const held = postman.value
  if (held?.leaving) return
  if (held && (!travel.isHome.value || !game.parcels.value.some((p) => p.id === held.parcel.id))) {
    postman.value = null
  }
  if (postman.value || !travel.isHome.value || boxFloor.value?.covered) return
  for (const parcel of game.parcels.value) {
    const { gift } = parcel
    const creature = gift.kind === 'letter' && gift.courier && visitorCreature(-101, gift.courier)
    if (!creature) continue
    const owner = parcel.name || t('Ami', 'Friend', 'Freund')
    postman.value = { parcel, creature, owner, from: offEdge(), leaving: false }
    lefts[POSTMAN] = postman.value.from
    return
  }
}
/** Elle va se servir au carton ; absente, le geste se fait sans elle. */
function fetch(id: number, then: () => void, name: AnimationName, ms: number) {
  const key = own(id)
  panel.value = null
  const done = () => {
    then()
    play(key, name, ms)
  }
  if (here.value.some((r) => r.key === key)) run(key, [{ to: atBox, pause: 300, done }])
  else done()
}
/** La friandise dont on lit le mot, puis celle qui tombe du carton. */
const received = ref<{ id: string; from: string } | null>(null)
// Un menu qui s'ouvre prend la place du mot et du panneau de la visiteuse.
// Le lien d'une autre partie, ouvert ici : « Mon compte » la montre avant tout.
watch(
  () => game.incoming.value,
  (link) => link && (panel.value = 'account'),
  { immediate: true },
)
watch(panel, (open) => {
  if (open) guest.value = received.value = reading.value = null
  else brought.value = null
  // « Répondre » ne vaut que pour l'ouverture qu'il demande.
  if (open !== 'friends') replyTo.value = ''
})
const falling = ref<{ x: number; bottom: number } | null>(null)
function openBox() {
  guest.value = reading.value = null
  if (received.value) return void (received.value = null)
  const treat = state.value.treats[0]
  // Personne pour la manger : le carton s'ouvre, avec le reste de son contenu.
  if (treat && !falling.value && courier()) {
    panel.value = null
    received.value = treat
  } else panel.value = panel.value === 'box' ? null : 'box'
}
/** « Merci » : elle tombe, et la créature libre la plus proche vient la manger. */
function thank() {
  const treat = received.value!
  received.value = null
  const r = courier()
  // Personne pour la manger : elle reste dans le carton.
  if (!r) return
  falling.value = { x: atBox() + 40, bottom: boxFloor.value?.lift ?? 0 }
  run(r.key, [
    {
      to: atBox,
      pause: 800,
      done: () => {
        falling.value = null
        game.act({ kind: 'snack', id: r.creature.id, treat: treat.id })
        play(r.key, 'eat', 4000)
      },
    },
  ])
}
const onTake = (id: number, accessory: AccessoryId) =>
  fetch(id, () => game.act({ kind: 'wear', id, accessory }), 'joy', 2000)

/** La trouvaille déjà rangée dans le carton, retenue même page rouverte. */
const DROPPED_KEY = 'creatures-dropped'
let dropped = Number(localStorage.getItem(DROPPED_KEY)) || 0
const errandsTimer = window.setInterval(() => {
  if (!ready.value || hidden.value || fullscreen.value || document.visibilityState === 'hidden') return
  // Au retour d'une sortie, elle pose sa trouvaille dans le carton.
  const found = news.value
  if (found && found.at !== dropped && !boxHidden.value) {
    const r = here.value.find((x) => x.creature.id === found.creature.id)
    if (r && !busy(r.key)) {
      dropped = found.at
      localStorage.setItem(DROPPED_KEY, String(found.at))
      run(r.key, [{ to: atBox, carry: itemUrl(found.item), pause: 500 }])
    }
  }
  postmen()
  // Sur un moniteur en plein écran, la livraison attend.
  if (delivery.value || !travel.isHome.value || boxFloor.value?.covered) return
  const parcel = game.parcels.value.find((p) => p.gift.kind === 'treat')
  if (!parcel || parcel.gift.kind !== 'treat') return
  const arrive = () => game.openParcel(parcel)
  // Sans carton à l'écran, personne n'a où la poser : elle y entre directement.
  const creature = !boxHidden.value && parcel.gift.courier && visitorCreature(-100, parcel.gift.courier)
  if (!creature) return arrive()
  delivery.value = { creature, owner: parcel.name || t('Ami', 'Friend', 'Freund'), from: offEdge() }
  lefts[DELIVERY] = delivery.value.from
  run(DELIVERY, [
    { to: atBox, carry: iconUrl('treat'), pause: 900, done: arrive },
    { to: offEdge, done: () => (delivery.value = null) },
  ])
}, 500)
onUnmounted(() => {
  window.clearInterval(errandsTimer)
})
// Un objet glissé hors du carton : il se lance, et elles jouent avec.
const homeMargin = () => (isHome ? window.innerHeight * 0.08 : 0)
/** Un écran en plein écran à côté : on ne le traverse pas pour se rejoindre. */
const playArea = (r: Resident) =>
  travel.bounds(r) ??
  (floors.value.some((f) => f.covered) ? (travel.floor((lefts[r.key] ?? 0) + 72) ?? null) : null)
/** Celle qu'on tient : elle ne joue pas. */
const lifted = ref<string | null>(null)
function onLift(key: string, active: boolean) {
  lifted.value = active ? key : null
  onDrag(active)
}
const toyUrl = (id: ToyId) => (id === 'ball' ? iconUrl('ball') : itemUrl(id))
const toyName = (id: ToyId) => (id === 'ball' ? t('Balle', 'Ball', 'Ball') : itemName(id))
const { toy, chase, poses, grab } = useToy({
  xs: lefts,
  near,
  players: () =>
    residents.value
      .filter(
        (r) =>
          !r.exit &&
          plays(stageFor(r.creature.xp)) &&
          lifted.value !== r.key &&
          !actions[r.key]?.name &&
          !busy(r.key) &&
          !unhatched(r) &&
          !travel.leaveTo(r) &&
          !travel.covered(places[r.key]),
      )
      .map((r) => ({ key: r.key, area: playArea(r) })),
  box: atBox,
  ground: (x) => travel.floor(x)?.lift ?? 0,
  margin: homeMargin,
  gone: (item, x) =>
    (item !== 'ball' && !state.value.items[item]) || hidden.value || fullscreen.value || !!travel.covered(x),
  image: toyUrl,
  drag: onDrag,
  // Les visiteuses jouent aussi, sans rien changer à la partie de leur maître.
  played: (key, points) => {
    const r = residents.value.find((x) => x.key === key)
    if (r && !r.owner) game.act({ kind: 'toy', id: r.creature.id, points })
  },
  overBox: (x, y) => !!document.elementsFromPoint(x, y).some((el) => el.closest('.box')),
})
/** Sorti du menu, le geste le laisse là, invisible, puis le ferme au lâcher. */
const fromList = ref(false)
const throwing = computed(() => fromList.value && toy.value?.phase === 'held')
watch(throwing, (now, was) => {
  if (now || !was) return
  fromList.value = false
  panel.value = null
})
function onToss(item: ToyId, e: PointerEvent, from: Sample) {
  fromList.value = true
  grab(item, e, from)
}
const scenes = useScenes({
  residents,
  xs: lefts,
  near,
  free: (r) =>
    !actions[r.key]?.name &&
    !busy(r.key) &&
    !unhatched(r) &&
    !chase[r.key] &&
    !dragging.value &&
    !hidden.value &&
    !fullscreen.value &&
    !travel.covered(places[r.key]) &&
    !travel.leaveTo(r) &&
    (!!r.owner || !settings.value.paused),
  area: playArea,
  away: computed(() => state.value.away),
  quiet: () => panel.value !== null || guest.value !== null || toy.value !== null,
})
const { cues, ball } = scenes
function play(key: string, name: AnimationName, ms: number) {
  actions[key] = { name, turn: (actions[key]?.turn ?? 0) + 1 }
  window.clearTimeout(timers.get(key))
  timers.set(
    key,
    window.setTimeout(() => (actions[key]!.name = null), ms),
  )
}
/** Dans sa fenêtre sur PC, en plein écran ailleurs. */
function openGuide() {
  if (!bridge.openGuide) return void (panel.value = 'guide')
  closeMenu()
  void bridge.openGuide(t('Guide de Créature', 'Creature guide', 'Creature-Anleitung'))
}
function onCare(need: Need) {
  const id = current.value!.id
  game.care(id, need)
  play(own(id), need === 'hunger' ? 'eat' : 'play', 4000)
}
/** Le menu de l'icône près de l'horloge suit la langue. */
const trayToggle = () => t('Afficher / cacher', 'Show / hide', 'Anzeigen / ausblenden')
watchEffect(() => {
  void bridge.setTrayLabels?.({
    toggle: trayToggle(),
    settings: t('Réglages', 'Settings', 'Einstellungen'),
    pause: t('Pause / reprise de la détection', 'Pause / resume detection', 'Erkennung pausieren / fortsetzen'),
    quit: t('Quitter', 'Quit', 'Beenden'),
  })
})
async function onTray(tray: TrayAction) {
  if (tray === 'quit') {
    try {
      await game.persist()
    } finally {
      await bridge.quit()
    }
  } else if (!ready.value) return
  else if (tray === 'pause') game.updateSettings({ paused: !settings.value.paused })
  else if (tray === 'toggle') setHidden(!hidden.value)
  // L'application relancée : le menu général. Celles envoyées ailleurs y restent.
  else if (tray === 'show') {
    setHidden(false)
    panel.value = menuOnRelaunch(panel.value, state.value.creatures.length)
  } else if (tray === 'settings') {
    setHidden(false)
    panel.value = tray
  }
}
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  closeMenu()
}
/** Rien n'en sort : la visiteuse réagit ici, sans toucher à la partie de son maître. */
function onGuest(name: AnimationName) {
  play(guest.value!, name, name === 'joy' ? 2000 : 4000)
}
/** Elle repart par le bord dès que le serveur l'a renvoyée. */
function onDismiss() {
  const from = visited.value?.from
  if (from) sync.dismiss(from.code, from.id)
  guest.value = null
}
function open(r: Resident) {
  // Tant que l'œuf tremble, rien ne dit ce qu'il cache.
  if (unhatched(r)) return
  if (!r.owner) return select(r.creature)
  if (guest.value === r.key) {
    guest.value = null
    return
  }
  panel.value = null
  guest.value = r.key
  if (stageFor(r.creature.xp) !== 'egg') play(r.key, 'joy', 900)
}
function select(c: CreatureState) {
  guest.value = null
  if (panel.value === 'status' && current.value?.id === c.id) panel.value = null
  else {
    selected.value = c.id
    panel.value = 'status'
    if (stageFor(c.xp) !== 'egg') play(own(c.id), 'joy', 900)
  }
}

// Toucher plusieurs fois au même endroit passe à ce qui est derrière.
let pile: Pile | null = null
let swallow = false
function choose(key: string) {
  if (key === 'box') {
    if (panel.value !== 'box') openBox()
    return
  }
  if (key === POSTMAN) return read()
  const r = residents.value.find((x) => x.key === key)
  if (r) open(r)
}
/** Avant tout le reste : le menu ouvert peut recouvrir l'endroit touché. */
function onTapDown(e: PointerEvent) {
  swallow = false
  if (e.button !== 0) return
  const next = behind(pile, e.clientX, e.clientY, Date.now())
  if (next) {
    pile = next
    swallow = true
    e.stopPropagation()
    e.preventDefault()
    return choose(next.keys[next.index]!)
  }
  pile = null
  // Un bouton de menu posé par-dessus une créature reste un bouton.
  if (!(e.target as Element).closest('[data-tap]')) return
  const keys = document
    .elementsFromPoint(e.clientX, e.clientY)
    .map((el) => el.closest<HTMLElement>('[data-tap]')?.dataset.tap)
    .filter((k) => k !== undefined)
  pile = { keys: [...new Set(keys)], index: 0, x: e.clientX, y: e.clientY, at: Date.now() }
}
function onTapMove(e: PointerEvent) {
  // Un glissement n'est pas un toucher.
  if (pile && !swallow && e.buttons && Math.hypot(e.clientX - pile.x, e.clientY - pile.y) > 5) pile = null
}
function onTapClick(e: MouseEvent) {
  if (!swallow) return
  swallow = false
  e.stopPropagation()
  e.preventDefault()
}

// La fenêtre laisse passer les clics hors des éléments marqués `.hit`.
let sent = ''
let regionTimer: number | undefined
function sendRegions() {
  const regions: Region[] = dragging.value
    ? [{ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }]
    : Array.from(document.querySelectorAll('.hit'), (el) => {
        const r = el.getBoundingClientRect()
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
      })
  const json = JSON.stringify(regions)
  if (json !== sent) {
    sent = json
    void bridge.setHitRegions(regions)
  }
}
/** Sans attendre le prochain passage : le glissement peut être rapide. */
function onDrag(active: boolean) {
  dragging.value = active
  sendRegions()
}
const menuOpen = computed(
  () => panel.value !== null || guest.value !== null || received.value !== null || reading.value !== null,
)
function closeMenu() {
  // Un champ en cours de saisie est validé avant de disparaître.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  panel.value = null
  guest.value = null
  received.value = null
  reading.value = null
}
/** Toucher à côté du menu le ferme (sur le bureau, ces clics traversent la fenêtre). */
function onPointerDown(e: PointerEvent) {
  if (menuOpen.value && !(e.target as Element).closest('.hit')) closeMenu()
}
// Sur la page du téléphone, « retour » ferme le menu au lieu de quitter.
watch(menuOpen, (open) => {
  if (!isHome) return
  // Après un rechargement, l'entrée du menu peut être restée : on la réutilise.
  if (open) history[history.state?.menu ? 'replaceState' : 'pushState']({ menu: true }, '')
  else if (history.state?.menu) history.back()
})
onMounted(() => {
  window.addEventListener('pointerdown', onTapDown, true)
  window.addEventListener('pointermove', onTapMove, true)
  window.addEventListener('click', onTapClick, true)
  window.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('popstate', closeMenu)
  window.addEventListener('resize', onResize)
  void bridge.onTray(onTray)
  window.addEventListener('keydown', onKey)
  regionTimer = window.setInterval(sendRegions, 100)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', onTapDown, true)
  window.removeEventListener('pointermove', onTapMove, true)
  window.removeEventListener('click', onTapClick, true)
  window.removeEventListener('pointerdown', onPointerDown)
  window.removeEventListener('popstate', closeMenu)
  window.removeEventListener('resize', onResize)
  window.clearInterval(regionTimer)
  window.clearTimeout(farewellTimer)
})
</script>

<template>
  <div v-if="loadFailed" class="panel hit error" :style="atRight">
    {{
      t(
        "Impossible de lire la sauvegarde. Rien n'a été modifié : quitte depuis l'icône près de l'horloge, puis relance.",
        'The save file could not be read. Nothing was changed: quit from the icon next to the clock, then start again.',
        'Der Spielstand konnte nicht gelesen werden. Nichts wurde geändert: Beende über das Symbol neben der Uhr und starte neu.',
      )
    }}
  </div>
  <button v-if="game.late.value && !fullscreen" class="toast late" :style="atRight" @click="game.late.value = null">
    {{ giftMessage(game.late.value.reply, game.late.value.egg) }}
  </button>
  <button
    v-if="game.outdated.value && !updateSeen && !fullscreen && !hidden"
    class="hit toast late"
    :style="atRight"
    role="alert"
    @click="updateSeen = true"
  >
    {{
      isHome
        ? t(
            'Mets l’appli à jour : recharge la page. En attendant, ta partie ne se synchronise plus.',
            'Update the app: reload the page. Until then, your game no longer syncs.',
            'Aktualisiere die App: Lade die Seite neu. Bis dahin wird dein Spiel nicht synchronisiert.',
          )
        : t(
            'Mets l’appli à jour. En attendant, ta partie ne se synchronise plus.',
            'Update the app. Until then, your game no longer syncs.',
            'Aktualisiere die App. Bis dahin wird dein Spiel nicht synchronisiert.',
          )
    }}
  </button>
  <div v-if="farewell && !fullscreen" class="toast" :style="atRight" role="status">
    {{
      t(
        `À tout à l'heure ! Pour les faire revenir : icône près de l'horloge, « ${trayToggle()} ».`,
        `See you soon! To bring them back: the icon next to the clock, “${trayToggle()}”.`,
        `Bis gleich! Zurückholen: Symbol neben der Uhr, „${trayToggle()}“.`,
      )
    }}
  </div>
  <!-- v-show : les créatures gardent leur place pendant le plein écran, ou cachées. -->
  <main v-if="ready" v-show="!fullscreen && !hidden">
    <Box
      v-if="state.creatures.length && !boxHidden && !boxFloor?.covered"
      :left="boxLeft"
      :bottom="boxFloor?.lift ?? 0"
      :items="boxItems"
      :treats="state.treats.length - (falling ? 1 : 0)"
      :glow="state.treats.length > 0 && !falling && !received"
      @open="openBox"
      @move="moveBox"
      @drag="onDrag"
    />
    <Creature
      v-for="(r, i) in residents"
      v-show="!travel.covered(places[r.key])"
      :key="r.key"
      :creature="r.creature"
      :away="!r.owner && state.away"
      :start="STARTS[i % STARTS.length]!"
      :action="actions[r.key]?.name ?? poses[r.key] ?? null"
      :turn="actions[r.key]?.turn ?? 0"
      :paused="!r.owner && settings.paused"
      :owner="r.owner"
      :floors="floors"
      :bounds="travel.bounds(r)"
      :neighbors="hidden || fullscreen ? STAY : travel.neighbors(r)"
      :leave-to="travel.leaveTo(r)"
      :enter="r.enter"
      :exit="r.exit"
      :cue="cues[r.key]"
      :errand="errands[r.key] ?? chase[r.key]"
      :sealed="unhatched(r)"
      :hatching="unhatched(r) && !r.exit && watching && !travel.covered(places[r.key])"
      :muted="muted || !!travel.covered(places[r.key])"
      :tap="r.key"
      :front="r.owner ? guest === r.key : panel === 'status' && current?.id === r.creature.id"
      @depth="depths[r.key] = $event"
      @hatched="game.act({ kind: 'hatched', id: r.creature.id })"
      @select="open(r)"
      @move="moved(r, $event)"
      @edge="r.owner || travel.cross(r.creature.id, $event)"
      @drag="onLift(r.key, $event)"
    />
    <Creature
      v-if="delivery"
      v-show="!travel.covered(places[DELIVERY])"
      :creature="delivery.creature"
      :away="false"
      :start="0"
      :from="delivery.from"
      :action="null"
      :turn="0"
      :paused="false"
      :owner="delivery.owner"
      :floors="floors"
      :bounds="null"
      :neighbors="STAY"
      :leave-to="null"
      :enter="null"
      :exit="null"
      :errand="errands[DELIVERY]"
      @depth="depths[DELIVERY] = $event"
      :muted="muted || !!travel.covered(places[DELIVERY])"
      @move="places[DELIVERY] = (lefts[DELIVERY] = $event) + 72"
      @drag="onDrag"
    />
    <Creature
      v-if="postman"
      v-show="!travel.covered(places[POSTMAN])"
      :key="postman.parcel.id"
      :creature="postman.creature"
      :away="false"
      :start="0"
      :from="postman.from"
      :action="null"
      :turn="0"
      :paused="false"
      :owner="postman.owner"
      :floors="floors"
      :bounds="null"
      :neighbors="STAY"
      :leave-to="null"
      :enter="null"
      :exit="null"
      :errand="errands[POSTMAN] ?? (postman.leaving ? undefined : { x: postX(), carry: null })"
      :letter="!postman.leaving"
      :tap="POSTMAN"
      @depth="depths[POSTMAN] = $event"
      :muted="muted || !!travel.covered(places[POSTMAN])"
      @select="read"
      @move="places[POSTMAN] = (lefts[POSTMAN] = $event) + 72"
      @drag="onDrag"
    />
    <section
      v-if="reading && !panel"
      class="hit popup"
      role="dialog"
      :style="{ left: `${Math.max(8, Math.min(boxLeft - 72, width - 248))}px`, bottom: `${(boxFloor?.lift ?? 0) + 92}px` }"
    >
      <p>{{ t(`Lettre de ${reading.name || 'un ami'}`, `Letter from ${reading.name || 'a friend'}`, `Brief von ${reading.name || 'einem Freund'}`) }}</p>
      <div class="letter-paper">
        <span>{{ reading.text }}</span><img class="stamp" :src="iconUrl(`stamp-${reading.stamp}`)" alt="" />
      </div>
      <div class="actions">
        <button v-if="canReply" @click="reply">{{ t('Répondre', 'Reply', 'Antworten') }}</button>
        <button @click="reading = null">{{ t('Fermer', 'Close', 'Schließen') }}</button>
      </div>
    </section>
    <img
      v-if="toy && toy.phase !== 'carried'"
      :class="['toy', 'hit', toy.phase]"
      :src="toyUrl(toy.item)"
      :alt="toyName(toy.item)"
      draggable="false"
      :style="{
        left: `${toy.x - TOY_SIZE / 2}px`,
        bottom: `${(travel.floor(toy.x)?.lift ?? 0) + toy.h}px`,
        width: `${TOY_SIZE}px`,
        height: `${TOY_SIZE}px`,
      }"
      @pointerdown.prevent="$event.button === 0 && grab(toy.item, $event)"
    />
    <img
      v-if="falling && !boxFloor?.covered"
      class="fallen"
      :src="iconUrl('treat')"
      alt=""
      :style="{ left: `${falling.x}px`, bottom: `${falling.bottom}px` }"
    />
    <section
      v-if="received && !panel && !boxFloor?.covered"
      class="hit popup"
      role="dialog"
      :style="{ left: `${Math.max(8, Math.min(boxLeft - 72, width - 248))}px`, bottom: `${(boxFloor?.lift ?? 0) + 92}px` }"
    >
      <p>
        {{
          t(
            `${received.from || 'Un ami'} nous a envoyé un cadeau : une friandise !`,
            `${received.from || 'A friend'} sent us a gift: a treat!`,
            `${received.from || 'Ein Freund'} hat uns ein Geschenk geschickt: ein Leckerli!`,
          )
        }}
      </p>
      <button @click="thank">{{ t('Merci', 'Thank you', 'Danke') }}</button>
    </section>
    <div
      v-if="ball"
      class="rally"
      :style="{
        left: `${ball.x}px`,
        bottom: `${travel.floor(ball.x)?.lift ?? 0}px`,
        width: `${ball.width}px`,
      }"
    >
      <span><img :src="iconUrl('ball')" alt="" /></span>
    </div>
    <button
      v-if="game.parcels.value.some((p) => p.gift.kind !== 'treat' && !(p.gift.kind === 'letter' && p.gift.courier)) && !panel && !visited"
      class="hit elsewhere gift"
      :style="atRight"
      @click="panel = 'friends'"
    >
      {{ t("Un cadeau t'attend", 'A gift is waiting for you', 'Ein Geschenk wartet auf dich') }}
    </button>
    <button v-if="news && !panel" class="hit toast" :style="atRight" @click="openNews">
      {{
        t(
          `${title(news.creature)} est de retour avec : ${news.names}`,
          `${title(news.creature)} is back with: ${news.names}`,
          `${title(news.creature)} ist zurück mit: ${news.names}`,
        )
      }}
      <strong v-if="news.egg">{{ t('… et un œuf !', '… and an egg!', '… und ein Ei!') }}</strong>
    </button>
    <button v-else-if="(allOut || allAway) && !panel" class="hit elsewhere" @click="panel = 'collection'">
      {{ allOut ? t('En sortie', 'Out on a trip', 'Unterwegs') : t('Elles sont ailleurs', 'They are elsewhere', 'Sie sind woanders') }}
    </button>
    <!-- Sur le bureau, c'est en relançant l'application qu'on l'ouvre. -->
    <button
      v-if="bridge.device !== 'desktop' && state.creatures.length && !menuOpen"
      class="hit elsewhere menu"
      @click="panel = 'collection'"
    >
      ☰ {{ t('Menu', 'Menu', 'Menü') }}
    </button>
    <section v-if="!state.creatures.length && !panel && !visited && !fullscreen" class="panel hit starter" :style="atRight">
      <StarterPanel
        :starters="state.starters"
        :name="state.name"
        :state="state"
        :url="settings.sync.url"
        :sync-key="settings.sync.key"
        @join="game.join"
        @abandon="game.abandon"
        @start="game.start"
        @busy="choosing = $event"
        @discord="bridge.openLink(DISCORD_URL)"
      />
    </section>
    <section
      v-else-if="panel && !fullscreen"
      :class="['panel', 'hit', { full: panel === 'guide', throwing }]"
      :style="place"
    >
      <header v-if="!isGeneral(panel)" class="bar">
        <strong class="title">{{
          panel === 'box' ? t('Le carton', 'The box', 'Der Karton') : t('Compagnon', 'Companion', 'Gefährte')
        }}</strong>
        <button v-if="panel === 'status'" class="general" @click="panel = 'collection'">
          ☰ {{ t('Menu', 'Menu', 'Menü') }}
        </button>
        <button class="close" :aria-label="t('Fermer le menu', 'Close menu', 'Menü schließen')" :title="t('Fermer', 'Close', 'Schließen')" @click="panel = null">
          ×
        </button>
      </header>
      <header
        v-else
        :class="['bar', { grab: canHide && panel !== 'guide' }]"
        @pointerdown="panel !== 'guide' && menuDown($event)"
      >
        <span
          v-if="canHide && panel !== 'guide'"
          class="grip"
          :title="t('Déplacer le menu', 'Move the menu', 'Menü verschieben')"
          aria-hidden="true"
        >⠿</span>
        <template v-if="panel === 'account'">
          <button @click="panel = 'settings'">‹ {{ t('Réglages', 'Settings', 'Einstellungen') }}</button>
          <strong class="title">{{ t('Mon compte', 'My account', 'Mein Konto') }}</strong>
        </template>
        <nav v-else class="tabs">
          <button :aria-pressed="panel === 'collection' || panel === 'guide'" @click="panel = 'collection'">
            {{ t('Collection', 'Collection', 'Sammlung') }}
          </button>
          <button :aria-pressed="panel === 'friends'" @click="panel = 'friends'">
            {{ t('Amis', 'Friends', 'Freunde') }}
          </button>
          <button :aria-pressed="panel === 'settings'" @click="panel = 'settings'">
            {{ t('Réglages', 'Settings', 'Einstellungen') }}
          </button>
        </nav>
        <button class="close" :aria-label="t('Fermer le menu', 'Close menu', 'Menü schließen')" :title="t('Fermer', 'Close', 'Schließen')" @click="panel = null">
          ×
        </button>
      </header>
      <p v-if="showBrought && brought && broughtBy" class="brought" role="status">
        <img :src="itemUrl(brought.item)" alt="" />
        <span>
          {{
            t(
              `${title(broughtBy)} est de retour avec : ${brought.names}. C'est rangé dans le carton.`,
              `${title(broughtBy)} is back with: ${brought.names}. It is in the box.`,
              `${title(broughtBy)} ist zurück mit: ${brought.names}. Es liegt im Karton.`,
            )
          }}
          <strong v-if="brought.egg">{{ t('… et un œuf !', '… and an egg!', '… und ein Ei!') }}</strong>
        </span>
      </p>
      <BoxPanel
        v-if="panel === 'box'"
        :state="seen"
        :friends="friends"
        :give="giveItem"
        :sending="game.offering.value"
        :held="game.pendingItem.value"
        @wear="onTake"
        @fuse="(item) => game.act({ kind: 'fuse', item })"
        @toss="onToss"
      />
      <Guide v-else-if="panel === 'guide'" />
      <template v-else-if="panel === 'status' && current">
        <StatusPanel
          :key="current.id"
          :creature="current"
          :away="state.away"
          :state="state"
          :paused="settings.paused"
          @care="onCare"
          @rename="(id, nickname) => game.act({ kind: 'rename', id, nickname })"
          @pet="play(own(current.id), 'joy', 2000)"
        />
        <OutingSection
          :state="state"
          :creature="current"
          @leave="onLeave"
          @recall="game.act({ kind: 'comeback', id: current.id })"
          @wear="(accessory, slot) => game.act({ kind: 'wear', id: current!.id, accessory, slot })"
        />
        <TravelPanel v-if="!current.outing && !pending(current)" :key="current.id" :travel="travel" :id="current.id" />
      </template>
      <template v-else-if="panel === 'collection'">
        <button @click="openGuide">
          {{ t('Guide : XP, œufs et raretés', 'Guide: XP, eggs and rarities', 'Anleitung: XP, Eier, Seltenheit') }}
        </button>
        <CollectionPanel :state="seen" :waiting="waiting" :whereabouts="whereabouts" @show="game.show" @open="openCreature" />
      </template>
      <FriendsPanel
        v-else-if="panel === 'friends'"
        :state="state"
        :pending="pending"
        :code="friendCode"
        :friends="friends"
        :parcels="game.parcels.value"
        :treat="sendTreat"
        :give="giveItem"
        :give-egg="giveEgg"
        :giving="game.offering.value"
        :couriers="couriers"
        :write="sendLetter"
        :reply-to="replyTo"
        @open="game.openParcel"
        @act="game.act"
        @visit="onVisit"
      />
      <template v-else-if="panel === 'settings'">
        <SettingsPanel
          :settings="settings"
          :version="game.version.value"
          :alerts-refused="alertsRefused"
          @account="panel = 'account'"
          @update="game.updateSettings"
        />
        <ScreensPanel v-if="world" :world="world" :me="screen" @arrange="sync.arrange" />
      </template>
      <AccountPanel
        v-else-if="panel === 'account'"
        :state="state"
        :settings="settings"
        :sync-status="syncStatus"
        :outdated="game.outdated.value"
        :incoming="game.incoming.value"
        :received="game.received.value"
        @abandon="game.abandon"
        @update="game.updateSettings"
        @join="game.join"
        @dismiss="game.dismiss"
      />
      <button v-if="isGeneral(panel) && panel !== 'account'" @click="bridge.openLink(DISCORD_URL)">
        {{ t('Rejoindre le Discord', 'Join the Discord', 'Zum Discord-Server') }}
      </button>
      <button v-if="canHide && isGeneral(panel) && panel !== 'account' && state.creatures.length" class="hide" @click="toggleBox">
        {{
          !boxHidden
            ? t('Cacher le carton', 'Hide the box', 'Karton ausblenden')
            : state.treats.length
              ? t(
                  `Montrer le carton (friandises : ${state.treats.length})`,
                  `Show the box (treats: ${state.treats.length})`,
                  `Karton einblenden (Leckerlis: ${state.treats.length})`,
                )
              : t('Montrer le carton', 'Show the box', 'Karton einblenden')
        }}
      </button>
      <button v-if="canHide && isGeneral(panel) && panel !== 'account'" class="hide" @click="setHidden(true)">
        {{ t('Cacher les créatures', 'Hide the creatures', 'Kreaturen ausblenden') }}
      </button>
      <!-- Les réglages l'affichent déjà en entier. -->
      <small v-if="panel !== 'settings'" class="version">{{ versionTag(game.version.value) }}</small>
    </section>
    <section
      v-else-if="visited && !fullscreen"
      class="panel hit"
      :style="{ left: `${panelLeft}px`, ...above(monitor?.lift) }"
    >
      <header class="bar">
        <strong class="title">{{ t('Créature en visite', 'Visiting creature', 'Kreatur zu Besuch') }}</strong>
        <button class="close" :aria-label="t('Fermer le menu', 'Close menu', 'Menü schließen')" :title="t('Fermer', 'Close', 'Schließen')" @click="guest = null">
          ×
        </button>
      </header>
      <GuestPanel
        :creature="visited.creature"
        :owner="visited.owner!"
        @interact="onGuest"
        @dismiss="onDismiss"
      />
    </section>
  </main>
</template>
