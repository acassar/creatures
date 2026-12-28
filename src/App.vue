<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watchEffect } from 'vue'
import { bridge, type Region, type TrayAction } from './bridge'
import { DAILY_MEETINGS, stageFor } from './core/rules'
import { SPECIES } from './core/species'
import type { Creature as CreatureState, Need } from './core/types'
import CheatPanel from './ui/CheatPanel.vue'
import CollectionPanel from './ui/CollectionPanel.vue'
import Creature from './ui/Creature.vue'
import FriendsPanel from './ui/FriendsPanel.vue'
import PocketPanel from './ui/PocketPanel.vue'
import SettingsPanel from './ui/SettingsPanel.vue'
import StarterPanel from './ui/StarterPanel.vue'
import ScreensPanel from './ui/ScreensPanel.vue'
import StatusPanel from './ui/StatusPanel.vue'
import TravelPanel from './ui/TravelPanel.vue'
import type { AnimationName } from './ui/sprites'
import { useAlerts } from './useAlerts'
import { useGame } from './useGame'
import { useSteps } from './useSteps'
import { useTravel, type Resident } from './useTravel'
import { useWidget } from './useWidget'

type Panel = 'status' | 'collection' | 'friends' | 'settings' | 'cheats'

const game = useGame()
const { state, settings, fullscreen, ready, loadFailed, cheats, syncStatus, friendCode, friends } =
  game
const { world, floors, screen, sync } = game
const travel = useTravel(game)
const { residents } = travel
useWidget(game)
const { refused: alertsRefused } = useAlerts(game)
const { takeAlong, error: pocketError } = useSteps(game)
/** Cachées ou sous un plein écran, elles ne partent pas d'elles-mêmes. */
const STAY = { left: false, right: false }

// `?panel=cheats` ouvre un panneau directement pendant le développement.
const panel = ref<Panel | null>(new URLSearchParams(location.search).get('panel') as Panel | null)
const selected = ref(0)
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
    farewellTimer = window.setTimeout(() => (farewell.value = false), 6000)
  }
}
watchEffect(() => (game.held.value = hidden.value || panel.value !== null))
/** Ailleurs que sur le bureau, rien ne permettrait de les faire revenir. */
const canHide = bridge.device === 'desktop'
/** Par créature : le soin en cours, son numéro (pour rejouer les effets) et sa place. */
const actions = reactive<Record<number, { name: AnimationName | null; turn: number }>>({})
const positions = reactive<Record<number, number>>({})
/** Le milieu de chacune, visiteurs compris. */
const places = reactive<Record<string, number>>({})
function moved(r: Resident, x: number) {
  places[r.key] = x + 72
  if (!r.owner) positions[r.creature.id] = x
}
const timers = new Map<number, number>()
const STARTS = [0.75, 0.55, 0.35]

// Une rencontre par jour et par ami : la règle du jeu refuse les suivantes.
const meeting = window.setInterval(() => {
  const { away, day, creatures } = state.value
  if (settings.value.paused || away || !creatures.some((c) => c.shown && stageFor(c.xp) !== 'egg')) return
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

/** Le moniteur sur lequel poser les panneaux, et sa place dans la fenêtre. */
const monitor = computed(() => {
  const x = positions[current.value?.id ?? 0]
  return travel.floor(x === undefined ? window.innerWidth * 0.75 : x + 72)
})
const above = (lift = 0) => ({ marginBottom: `${lift}px`, maxHeight: `calc(100% - ${lift + 16}px)` })
/** Ce qui se pose au bord droit de la fenêtre. */
const atRight = computed(() => above(travel.floor(window.innerWidth)?.lift))
// À côté de la créature, pour ne pas cacher ses réactions.
const panelLeft = computed(() => {
  const min = monitor.value?.left ?? 0
  const width = monitor.value?.width ?? window.innerWidth
  const x = positions[current.value?.id ?? 0] ?? min + width * 0.75
  const before = x - 372
  const side = before >= min + 8 ? before : x + 176
  return Math.max(min + 8, Math.min(side, min + width - 348))
})

function play(id: number, name: AnimationName, ms: number) {
  actions[id] = { name, turn: (actions[id]?.turn ?? 0) + 1 }
  window.clearTimeout(timers.get(id))
  timers.set(
    id,
    window.setTimeout(() => (actions[id]!.name = null), ms),
  )
}
function onCare(need: Need) {
  const id = current.value!.id
  game.care(id, need)
  play(id, need === 'hunger' ? 'eat' : 'play', 4000)
}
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
  if (e.key === 'Escape') panel.value = null
}
function select(c: CreatureState) {
  if (panel.value === 'status' && current.value?.id === c.id) panel.value = null
  else {
    selected.value = c.id
    // Le panneau de triche reste ouvert : il suit la créature choisie.
    if (panel.value !== 'cheats') panel.value = 'status'
    if (stageFor(c.xp) !== 'egg') play(c.id, 'joy', 900)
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
onMounted(() => {
  void bridge.onTray(onTray)
  window.addEventListener('keydown', onKey)
  regionTimer = window.setInterval(sendRegions, 100)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  window.clearInterval(regionTimer)
  window.clearTimeout(farewellTimer)
})
</script>

<template>
  <div v-if="loadFailed" class="panel hit error" :style="atRight">
    Impossible de lire la sauvegarde. Rien n'a été modifié : quitte depuis l'icône près de
    l'horloge, puis relance.
  </div>
  <div v-if="farewell && !fullscreen" class="toast" :style="atRight" role="status">
    À tout à l'heure ! Pour les faire revenir : icône près de l'horloge, « Afficher / cacher ».
  </div>
  <!-- v-show : les créatures gardent leur place pendant le plein écran, ou cachées. -->
  <main v-if="ready" v-show="!fullscreen && !hidden">
    <Creature
      v-for="(r, i) in residents"
      v-show="!travel.covered(places[r.key])"
      :key="r.key"
      :creature="r.creature"
      :away="!r.owner && !r.creature.pocket && state.away"
      :start="STARTS[i % STARTS.length]!"
      :action="r.owner ? null : (actions[r.creature.id]?.name ?? null)"
      :turn="r.owner ? 0 : (actions[r.creature.id]?.turn ?? 0)"
      :paused="!r.owner && settings.paused"
      :owner="r.owner"
      :floors="floors"
      :bounds="travel.bounds(r)"
      :neighbors="hidden || fullscreen ? STAY : travel.neighbors(r)"
      :leave-to="travel.leaveTo(r)"
      :enter="r.enter"
      :exit="r.exit"
      @select="r.owner || select(r.creature)"
      @move="moved(r, $event)"
      @edge="r.owner || travel.cross(r.creature.id, $event)"
      @drag="onDrag"
    />
    <button v-if="allAway && !panel" class="hit elsewhere" @click="panel = 'status'">
      Elles sont ailleurs
    </button>
    <section v-if="!state.creatures.length && !panel && !fullscreen" class="panel hit starter" :style="atRight">
      <StarterPanel @start="game.start" @join="panel = 'settings'" />
    </section>
    <section
      v-else-if="panel && !fullscreen"
      class="panel hit"
      :style="{ left: `${panelLeft}px`, ...above(monitor?.lift) }"
    >
      <header class="bar">
        <nav class="tabs">
          <button :aria-pressed="panel === 'status'" @click="panel = 'status'">
            Compagnon
          </button>
          <button :aria-pressed="panel === 'collection'" @click="panel = 'collection'">
            Collection
          </button>
          <button :aria-pressed="panel === 'friends'" @click="panel = 'friends'">
            Amis
          </button>
          <button :aria-pressed="panel === 'settings'" @click="panel = 'settings'">
            Réglages
          </button>
        </nav>
        <button class="close" aria-label="Fermer le menu" title="Fermer" @click="panel = null">
          ×
        </button>
      </header>
      <template v-if="panel === 'status' && current">
        <StatusPanel
          :creature="current"
          :away="!current.pocket && state.away"
          :paused="settings.paused"
          @care="onCare"
          @pet="play(current.id, 'joy', 2000)"
        />
        <label v-if="shown.length > 1">
          Compagnon choisi
          <select
            :value="current.id"
            @change="selected = Number(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="c in shown" :key="c.id" :value="c.id">
              {{ stageFor(c.xp) === 'egg' ? 'Œuf' : SPECIES[c.species].name }} n° {{ c.id }} ·
              {{ travel.status(c.id).place }}
            </option>
          </select>
        </label>
        <PocketPanel
          :creature="current"
          :synced="syncStatus !== 'off'"
          :step-xp="state.day.date === game.today() ? state.day.stepXp : 0"
          :error="pocketError"
          @take="takeAlong"
        />
        <TravelPanel v-if="!current.pocket" :key="current.id" :travel="travel" :id="current.id" />
      </template>
      <CollectionPanel v-else-if="panel === 'collection'" :state="state" @show="game.show" />
      <FriendsPanel
        v-else-if="panel === 'friends'"
        :state="state"
        :code="friendCode"
        :friends="friends"
        :meeting="game.meeting.value"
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
      />
      <button v-if="canHide" class="hide" @click="setHidden(true)">Cacher les créatures</button>
    </section>
  </main>
</template>
