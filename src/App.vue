<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { bridge, type Region, type TrayAction } from './bridge'
import { visitorCreature } from './core/friends'
import { DAILY_MEETINGS, stageFor } from './core/rules'
import type { Creature as CreatureState, Need } from './core/types'
import CheatPanel from './ui/CheatPanel.vue'
import CollectionPanel from './ui/CollectionPanel.vue'
import Creature from './ui/Creature.vue'
import FriendsPanel from './ui/FriendsPanel.vue'
import SettingsPanel from './ui/SettingsPanel.vue'
import StarterPanel from './ui/StarterPanel.vue'
import StatusPanel from './ui/StatusPanel.vue'
import type { AnimationName } from './ui/sprites'
import { useGame } from './useGame'

type Panel = 'status' | 'collection' | 'friends' | 'settings' | 'cheats'

const game = useGame()
const { state, settings, fullscreen, ready, loadFailed, cheats, syncStatus, friendCode, friends } =
  game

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
/** Ailleurs que sur le bureau, rien ne permettrait de les faire revenir. */
const canHide = bridge.device === 'desktop'
/** Par créature : le soin en cours, son numéro (pour rejouer les effets) et sa place. */
const actions = reactive<Record<number, { name: AnimationName | null; turn: number }>>({})
const positions = reactive<Record<number, number>>({})
const timers = new Map<number, number>()
const STARTS = [0.75, 0.55, 0.35]

const met = (code: string) => state.value.day.met.includes(code)
/** La première créature de chaque ami vient en visite. */
const visitors = computed(() =>
  friends.value
    .flatMap((f, i) => {
      const creature = f.creatures[0] && visitorCreature(-1 - i, f.creatures[0])
      return creature ? [{ code: f.code, name: f.name || 'Ami', creature }] : []
    })
    // Trois à la fois : d'abord les amis pas encore rencontrés aujourd'hui.
    .sort((a, b) => Number(met(a.code)) - Number(met(b.code)))
    .slice(0, 3),
)
// Une rencontre par jour et par ami : la règle du jeu refuse les suivantes.
const meeting = window.setInterval(() => {
  const { away, day, creatures } = state.value
  if (settings.value.paused || away || !creatures.some((c) => c.shown && stageFor(c.xp) !== 'egg')) return
  const next = visitors.value.find((v) => !day.met.includes(v.code))
  if (next && day.met.length < DAILY_MEETINGS) game.act({ kind: 'meet', code: next.code })
}, 20_000)
onUnmounted(() => window.clearInterval(meeting))

const shown = computed(() => state.value.creatures.filter((c) => c.shown))
/** Celle dont on a ouvert le panneau, ou la première affichée. */
const current = computed<CreatureState | undefined>(
  () => shown.value.find((c) => c.id === selected.value) ?? shown.value[0],
)

// À côté de la créature, pour ne pas cacher ses réactions.
const panelLeft = computed(() => {
  const x = positions[current.value?.id ?? 0] ?? window.innerWidth * 0.75
  const before = x - 372
  const side = before >= 8 ? before : x + 176
  return Math.max(8, Math.min(side, window.innerWidth - 348))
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
  <div v-if="loadFailed" class="panel hit error">
    Impossible de lire la sauvegarde. Rien n'a été modifié : quitte depuis l'icône près de
    l'horloge, puis relance.
  </div>
  <div v-if="farewell && !fullscreen" class="toast" role="status">
    À tout à l'heure ! Pour les faire revenir : icône près de l'horloge, « Afficher / cacher ».
  </div>
  <!-- v-show : les créatures gardent leur place pendant le plein écran, ou cachées. -->
  <main v-if="ready" v-show="!fullscreen && !hidden">
    <Creature
      v-for="(c, i) in shown"
      :key="c.id"
      :creature="c"
      :away="state.away"
      :start="STARTS[i]!"
      :action="actions[c.id]?.name ?? null"
      :turn="actions[c.id]?.turn ?? 0"
      :paused="settings.paused"
      @select="select(c)"
      @move="positions[c.id] = $event"
      @drag="onDrag"
    />
    <Creature
      v-for="(v, i) in visitors"
      :key="v.code"
      :creature="v.creature"
      :away="false"
      :start="0.15 + i * 0.12"
      :action="null"
      :turn="0"
      :paused="false"
      :owner="v.name"
      @drag="onDrag"
    />
    <section v-if="!state.creatures.length && !panel && !fullscreen" class="panel hit starter">
      <StarterPanel @choose="game.choose" @join="panel = 'settings'" />
    </section>
    <section v-else-if="panel && !fullscreen" class="panel hit" :style="{ left: `${panelLeft}px` }">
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
          :away="state.away"
          :paused="settings.paused"
          @care="onCare"
          @pet="play(current.id, 'joy', 2000)"
        />
      </template>
      <CollectionPanel v-else-if="panel === 'collection'" :state="state" @show="game.show" />
      <FriendsPanel
        v-else-if="panel === 'friends'"
        :state="state"
        :code="friendCode"
        :friends="friends"
        @act="game.act"
      />
      <SettingsPanel
        v-else-if="panel === 'settings'"
        :settings="settings"
        :sync-status="syncStatus"
        @update="game.updateSettings"
      />
      <CheatPanel
        v-else-if="panel === 'cheats' && cheats.enabled"
        :game="game"
        :target="current?.id ?? 0"
      />
      <button v-if="canHide" class="hide" @click="setHidden(true)">Cacher les créatures</button>
    </section>
  </main>
</template>
