<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch, watchEffect } from 'vue'
import { bridge, type Region, type TrayAction } from './bridge'
import { itemName } from './core/items'
import type { Place } from './core/outings'
import { SPECIES } from './core/species'
import type { SceneKind } from './core/scenes'
import { isHome } from './home'
import { DAILY_MEETINGS, stageFor } from './core/rules'
import { title } from './core/title'
import { t } from './i18n'
import type { Creature as CreatureState, Need } from './core/types'
import CheatPanel from './ui/CheatPanel.vue'
import CollectionPanel from './ui/CollectionPanel.vue'
import Creature from './ui/Creature.vue'
import FriendsPanel from './ui/FriendsPanel.vue'
import OutingSection from './ui/OutingSection.vue'
import GuestPanel from './ui/GuestPanel.vue'
import SettingsPanel from './ui/SettingsPanel.vue'
import StarterPanel from './ui/StarterPanel.vue'
import ScreensPanel from './ui/ScreensPanel.vue'
import StatusPanel from './ui/StatusPanel.vue'
import TravelPanel from './ui/TravelPanel.vue'
import { iconUrl, type AnimationName } from './ui/sprites'
import { useAlerts } from './useAlerts'
import { useGame } from './useGame'
import { useScenes } from './useScenes'
import { useTravel, type Resident } from './useTravel'

type Panel = 'status' | 'collection' | 'friends' | 'settings' | 'cheats'

const game = useGame()
const { state, settings, fullscreen, ready, loadFailed, cheats, syncStatus, friendCode, friends } =
  game
const { world, floors, screen, sync } = game
const travel = useTravel(game)
const { residents } = travel
const { refused: alertsRefused } = useAlerts(game)
/** Cachées ou sous un plein écran, elles ne partent pas d'elles-mêmes. */
const STAY = { left: false, right: false }

// `?panel=cheats` ouvre un panneau directement pendant le développement.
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
watch(panel, (open) => open && (guest.value = null))
/** Ailleurs que sur le bureau, rien ne permettrait de les faire revenir. */
const canHide = bridge.device === 'desktop'
/** Par créature : le soin en cours, son numéro (pour rejouer les effets) et sa place. */
const actions = reactive<Record<string, { name: AnimationName | null; turn: number }>>({})
const positions = reactive<Record<number, number>>({})
/** Le milieu de chacune, visiteurs compris. */
const lefts: Record<string, number> = {}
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

const shown = computed(() => state.value.creatures.filter((c) => c.shown))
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
/** Toutes parties en sortie : il ne reste personne à toucher pour ouvrir le menu. */
const allOut = computed(() => shown.value.length > 0 && shown.value.every((c) => c.outing))

// Le retour d'une sortie s'annonce une fois par appareil, même page rouverte.
const FOUND_KEY = 'creatures-found'
const seenFound = ref(Number(localStorage.getItem(FOUND_KEY)) || 0)
const news = computed(() => {
  const found = state.value.found
  if (!found || found.at === seenFound.value) return null
  const creature = state.value.creatures.find((c) => c.id === found.id)
  return creature ? { creature, item: found.item, at: found.at } : null
})
function openNews() {
  const { creature, at } = news.value!
  seenFound.value = at
  localStorage.setItem(FOUND_KEY, String(at))
  if (creature.shown) selected.value = creature.id
  guest.value = null
  panel.value = 'status'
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

const own = (id: number) => `own-${id}`
const scenes = useScenes({
  residents,
  xs: lefts,
  free: (r) =>
    !actions[r.key]?.name &&
    !dragging.value &&
    !hidden.value &&
    !fullscreen.value &&
    !travel.covered(places[r.key]) &&
    !travel.leaveTo(r) &&
    (!!r.owner || !settings.value.paused),
  // Un écran en plein écran à côté : on ne le traverse pas pour se rejoindre.
  area: (r) =>
    travel.bounds(r) ??
    (floors.value.some((f) => f.covered) ? (travel.floor((lefts[r.key] ?? 0) + 72) ?? null) : null),
  away: computed(() => state.value.away),
  quiet: () => panel.value !== null || guest.value !== null,
})
const { cues, ball } = scenes
/** Mode triche : le menu se ferme pour laisser voir la scène. */
function onScene(kind: SceneKind) {
  panel.value = null
  // Le temps que la joie du clic retombe.
  window.setTimeout(() => scenes.force(kind), 1000)
}
function play(key: string, name: AnimationName, ms: number) {
  actions[key] = { name, turn: (actions[key]?.turn ?? 0) + 1 }
  window.clearTimeout(timers.get(key))
  timers.set(
    key,
    window.setTimeout(() => (actions[key]!.name = null), ms),
  )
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
    cheats: t('Mode triche', 'Cheat mode', 'Schummelmodus'),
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
  else if (tray === 'show') setHidden(false)
  else if (tray === 'settings' || cheats.value.enabled) {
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
    // Le panneau de triche reste ouvert : il suit la créature choisie.
    if (panel.value !== 'cheats') panel.value = 'status'
    if (stageFor(c.xp) !== 'egg') play(own(c.id), 'joy', 900)
  }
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
const menuOpen = computed(() => panel.value !== null || guest.value !== null)
function closeMenu() {
  // Un champ en cours de saisie est validé avant de disparaître.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  panel.value = null
  guest.value = null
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
  window.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('popstate', closeMenu)
  void bridge.onTray(onTray)
  window.addEventListener('keydown', onKey)
  regionTimer = window.setInterval(sendRegions, 100)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', onPointerDown)
  window.removeEventListener('popstate', closeMenu)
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
    <Creature
      v-for="(r, i) in residents"
      v-show="!travel.covered(places[r.key])"
      :key="r.key"
      :creature="r.creature"
      :away="!r.owner && state.away"
      :start="STARTS[i % STARTS.length]!"
      :action="actions[r.key]?.name ?? null"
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
      @select="open(r)"
      @move="moved(r, $event)"
      @edge="r.owner || travel.cross(r.creature.id, $event)"
      @drag="onDrag"
    />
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
      v-if="game.parcels.value.length && !panel && !visited"
      class="hit elsewhere gift"
      :style="atRight"
      @click="panel = 'friends'"
    >
      {{ t("Un cadeau t'attend", 'A gift is waiting for you', 'Ein Geschenk wartet auf dich') }}
    </button>
    <button v-if="news && !panel" class="hit toast" :style="atRight" @click="openNews">
      {{
        t(
          `${news.creature.nickname || SPECIES[news.creature.species].name} est de retour avec : ${itemName(news.item)}`,
          `${news.creature.nickname || SPECIES[news.creature.species].name} is back with: ${itemName(news.item)}`,
          `${news.creature.nickname || SPECIES[news.creature.species].name} ist zurück mit: ${itemName(news.item)}`,
        )
      }}
    </button>
    <button v-else-if="(allOut || allAway) && !panel" class="hit elsewhere" @click="panel = 'status'">
      {{ allOut ? t('En sortie', 'Out on a trip', 'Unterwegs') : t('Elles sont ailleurs', 'They are elsewhere', 'Sie sind woanders') }}
    </button>
    <section v-if="!state.creatures.length && !panel && !visited && !fullscreen" class="panel hit starter" :style="atRight">
      <StarterPanel
        :solo="game.solo.value"
        :name="state.name"
        @start="game.start"
        @busy="choosing = $event"
        @join="panel = 'settings'"
      />
    </section>
    <section
      v-else-if="panel && !fullscreen"
      class="panel hit"
      :style="{ left: `${panelLeft}px`, ...above(monitor?.lift) }"
    >
      <header class="bar">
        <nav class="tabs">
          <button :aria-pressed="panel === 'status'" @click="panel = 'status'">
            {{ t('Compagnon', 'Companion', 'Gefährte') }}
          </button>
          <button :aria-pressed="panel === 'collection'" @click="panel = 'collection'">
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
      <template v-if="panel === 'status' && current">
        <StatusPanel
          :key="current.id"
          :creature="current"
          :away="state.away"
          :solo="game.solo.value"
          :paused="settings.paused"
          @care="onCare"
          @rename="(id, nickname) => game.act({ kind: 'rename', id, nickname })"
          @pet="play(own(current.id), 'joy', 2000)"
        />
        <label v-if="shown.length > 1">
          {{ t('Compagnon choisi', 'Selected companion', 'Gewählter Gefährte') }}
          <select
            :value="current.id"
            @change="selected = Number(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="c in shown" :key="c.id" :value="c.id">
              {{ c.nickname || `${stageFor(c.xp) === 'egg' ? t('Œuf', 'Egg', 'Ei') : title(c)} ${t('n°', 'no.', 'Nr.')} ${c.id}` }} ·
              {{ c.outing ? t('En sortie', 'Out on a trip', 'Unterwegs') : travel.status(c.id).place }}
            </option>
          </select>
        </label>
        <OutingSection
          :state="state"
          :creature="current"
          @leave="onLeave"
          @recall="game.act({ kind: 'comeback', id: current.id })"
          @wear="(accessory) => game.act({ kind: 'wear', id: current!.id, accessory })"
        />
        <TravelPanel v-if="!current.outing" :key="current.id" :travel="travel" :id="current.id" />
      </template>
      <CollectionPanel v-else-if="panel === 'collection'" :state="state" @show="game.show" />
      <FriendsPanel
        v-else-if="panel === 'friends'"
        :state="state"
        :code="friendCode"
        :friends="friends"
        :meeting="game.meeting.value"
        :parcels="game.parcels.value"
        :offer="game.offer"
        :offering="game.offering.value"
        @open="game.openParcel"
        :open="sync.meetOpen"
        :join="sync.meetJoin"
        @act="game.act"
        @met="game.greeted"
      />
      <template v-else-if="panel === 'settings'">
        <SettingsPanel
          :settings="settings"
          :sync-status="syncStatus"
          :version="game.version.value"
          :alerts-refused="alertsRefused"
          @update="game.updateSettings"
        />
        <ScreensPanel v-if="world" :world="world" :me="screen" @arrange="sync.arrange" />
      </template>
      <CheatPanel
        v-else-if="panel === 'cheats' && cheats.enabled"
        :game="game"
        :target="current?.id ?? 0"
        @restarted="panel = null"
        @scene="onScene"
      />
      <button v-if="canHide" class="hide" @click="setHidden(true)">
        {{ t('Cacher les créatures', 'Hide the creatures', 'Kreaturen ausblenden') }}
      </button>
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
