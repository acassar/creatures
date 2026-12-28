<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { bridge, type Region, type TrayAction } from './bridge'
import { stageFor } from './core/rules'
import type { Need } from './core/types'
import CheatPanel from './ui/CheatPanel.vue'
import Creature from './ui/Creature.vue'
import SettingsPanel from './ui/SettingsPanel.vue'
import StatusPanel from './ui/StatusPanel.vue'
import type { AnimationName } from './ui/sprites'
import { useGame } from './useGame'

type Panel = 'status' | 'settings' | 'cheats'

const game = useGame()
const { state, settings, fullscreen, ready, loadFailed, cheats } = game

// `?panel=cheats` ouvre un panneau directement pendant le développement.
const panel = ref<Panel | null>(new URLSearchParams(location.search).get('panel') as Panel | null)
const action = ref<AnimationName | null>(null)
const creatureX = ref(0)
const dragging = ref(false)
let actionTimer: number | undefined
const turn = ref(0)

// À côté de la créature, pour ne pas cacher ses réactions.
const panelLeft = computed(() => {
  const before = creatureX.value - 372
  const side = before >= 8 ? before : creatureX.value + 176
  return Math.max(8, Math.min(side, window.innerWidth - 348))
})

function play(name: AnimationName, ms: number) {
  action.value = name
  turn.value++
  window.clearTimeout(actionTimer)
  actionTimer = window.setTimeout(() => (action.value = null), ms)
}
function onCare(need: Need) {
  game.care(need)
  play(need === 'hunger' ? 'eat' : 'play', 4000)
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
  else if (tray === 'settings' || cheats.value.enabled) panel.value = tray
}
function select() {
  if (panel.value) panel.value = null
  else {
    panel.value = 'status'
    if (stageFor(state.value.xp) !== 'egg') play('joy', 900)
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
  regionTimer = window.setInterval(sendRegions, 100)
})
onUnmounted(() => window.clearInterval(regionTimer))
</script>

<template>
  <div v-if="loadFailed" class="panel hit error">
    Impossible de lire la sauvegarde. Rien n'a été modifié : quitte depuis l'icône près de
    l'horloge, puis relance.
  </div>
  <!-- v-show : la créature garde sa place pendant le plein écran. -->
  <main v-if="ready" v-show="!fullscreen">
    <Creature
      :state="state"
      :action="action"
      :turn="turn"
      :paused="settings.paused"
      @select="select"
      @move="creatureX = $event"
      @drag="onDrag"
    />
    <section v-if="panel && !fullscreen" class="panel hit" :style="{ left: `${panelLeft}px` }">
      <button class="close" aria-label="Fermer" @click="panel = null">×</button>
      <StatusPanel
        v-if="panel === 'status'"
        :state="state"
        :paused="settings.paused"
        @care="onCare"
        @pet="play('joy', 2000)"
      />
      <SettingsPanel
        v-else-if="panel === 'settings'"
        :settings="settings"
        @update="game.updateSettings"
      />
      <CheatPanel v-else-if="cheats.enabled" :game="game" />
    </section>
  </main>
</template>
