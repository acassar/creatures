<script setup lang="ts">
import { computed, ref } from 'vue'
import { bridge } from '../bridge'
import { splitSyncLink } from '../core/link'
import type { Alerts, Demand, Settings } from '../core/types'
import { MIN_KEY_LENGTH, type SyncStatus } from '../sync'

const props = defineProps<{
  settings: Settings
  syncStatus: SyncStatus
  version: string
  alertsRefused: boolean
}>()
const emit = defineEmits<{ update: [patch: Partial<Settings>] }>()

const STATUS: Record<SyncStatus, string> = {
  off: 'Synchro désactivée.',
  connecting: 'Connexion au serveur…',
  leader: 'Connecté. Cet appareil fait vivre les créatures.',
  follower: 'Connecté. Un autre appareil fait vivre les créatures.',
  refused: 'Le serveur refuse la connexion (code invalide ou serveur plein). Nouvel essai bientôt.',
}

const pinned = ref('')
async function pinWidget() {
  if (!(await bridge.widget!.pin())) {
    pinned.value = "Ajoute-le à la main : appui long sur l'accueil, puis Widgets, puis Créature."
  }
}

function setAlerts(alerts: Alerts) {
  if (alerts !== 'off') bridge.askAlerts?.()
  emit('update', { alerts })
}

const games = ref(props.settings.games.join('\n'))
function saveGames() {
  emit('update', {
    games: games.value
      .split('\n')
      .map((g) => g.trim())
      .filter(Boolean),
  })
}

const url = ref(props.settings.sync.url)
const key = ref(props.settings.sync.key)
function generate() {
  const bytes = crypto.getRandomValues(new Uint8Array(20))
  key.value = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
const phone = computed(
  () => `${props.settings.sync.url.replace(/\/+$/, '')}/#code=${encodeURIComponent(props.settings.sync.key)}`,
)
const short = computed(() => key.value.trim() !== '' && key.value.trim().length < MIN_KEY_LENGTH)
/** Coller l'adresse complète copiée sur le PC remplit aussi le code. */
function paste() {
  const link = splitSyncLink(url.value)
  if (!link) return
  url.value = link.url
  key.value = link.key
}
function saveSync() {
  paste()
  if (short.value) return
  emit('update', { sync: { url: url.value.trim(), key: key.value.trim() } })
}
</script>

<template>
  <h2>Réglages</h2>
  <label>
    Exigence
    <select
      :value="settings.demand"
      @change="emit('update', { demand: ($event.target as HTMLSelectElement).value as Demand })"
    >
      <option value="calm">Calme (environ 1 demande par jour)</option>
      <option value="normal">Normal (environ 3)</option>
      <option value="demanding">Exigeant (environ 6)</option>
    </select>
  </label>
  <label v-if="!bridge.mobile" class="check">
    <input
      type="checkbox"
      :checked="settings.paused"
      @change="emit('update', { paused: ($event.target as HTMLInputElement).checked })"
    />
    Mettre la détection en pause
  </label>
  <label v-if="!bridge.mobile">
    <span>Mes jeux en plus (un nom de programme par ligne, ex. <code>jeu.exe</code>)</span>
    <textarea v-model="games" rows="3" @change="saveGames" />
  </label>

  <template v-if="bridge.widget">
    <button @click="pinWidget">Ajouter le widget à l'accueil</button>
    <p v-if="pinned" class="note">{{ pinned }}</p>
  </template>
  <template v-if="bridge.alerts">
    <label>
      Notifications
      <select
        :value="settings.alerts"
        @change="setAlerts(($event.target as HTMLSelectElement).value as Alerts)"
      >
        <option value="off">Aucune</option>
        <option value="rare">Au plus 1 par jour</option>
        <option value="often">Au plus 3 par jour</option>
      </select>
    </label>
    <p v-if="alertsRefused" class="note">Le téléphone les bloque : autorise-les dans les réglages du site ou de l'appli.</p>
    <p v-else-if="settings.alerts !== 'off' && !settings.sync.key" class="note">
      Elles ont besoin de la synchro : appli fermée, rien ne change sans le PC.
    </p>
  </template>

  <h3>Synchro entre appareils</h3>
  <label>Adresse du serveur <input v-model="url" type="url" placeholder="https://…" @change="paste" /></label>
  <p v-if="bridge.mobile" class="note">
    Tu peux y coller l'adresse « à ouvrir sur le téléphone » du PC : elle remplit aussi le code.
  </p>
  <label>Code de synchro (le même partout) <input v-model="key" type="text" /></label>
  <div class="row">
    <button @click="generate">Créer un code</button>
    <button @click="saveSync">Connecter</button>
  </div>
  <p v-if="short" class="note">Le code doit faire au moins {{ MIN_KEY_LENGTH }} caractères.</p>
  <p class="note">{{ STATUS[syncStatus] }}</p>
  <label v-if="!bridge.mobile && settings.sync.url && settings.sync.key">
    Adresse à ouvrir sur le téléphone
    <input :value="phone" type="text" readonly @focus="($event.target as HTMLInputElement).select()" />
  </label>
  <p v-if="!bridge.mobile" class="note">
    Seul le nom du programme au premier plan est lu, puis oublié. La synchro n'envoie que l'état des
    créatures et une catégorie d'activité.
  </p>
  <p class="note">Version {{ version }}</p>
</template>
