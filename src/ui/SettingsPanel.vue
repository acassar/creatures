<script setup lang="ts">
import qrcode from 'qrcode-generator'
import { computed, ref, watch } from 'vue'
import { bridge } from '../bridge'
import { newSyncKey, splitSyncLink } from '../core/link'
import type { Alerts, Demand, Settings } from '../core/types'
import { MIN_KEY_LENGTH, type SyncStatus } from '../sync'
import CopyField from './CopyField.vue'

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
// La page se crée son code seule : le champ doit le montrer.
watch(
  () => `${props.settings.sync.url} ${props.settings.sync.key}`,
  () => {
    url.value = props.settings.sync.url
    key.value = props.settings.sync.key
  },
)
function generate() {
  key.value = newSyncKey()
}
/** La page du téléphone ne détecte rien : ni pause, ni liste de jeux. */
const phoneOnly = bridge.device === 'phone'
const phone = computed(
  () => `${props.settings.sync.url.replace(/\/+$/, '')}/#code=${encodeURIComponent(props.settings.sync.key)}`,
)
/** Le même lien à scanner : rien à recopier sur le téléphone. */
const showQr = ref(false)
const qr = computed(() => {
  const code = qrcode(0, 'M')
  code.addData(phone.value)
  code.make()
  return code.createDataURL(4, 16)
})
const linked = computed(() => !!props.settings.sync.url && !!props.settings.sync.key)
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
  <label v-if="!phoneOnly" class="check">
    <input
      type="checkbox"
      :checked="settings.paused"
      @change="emit('update', { paused: ($event.target as HTMLInputElement).checked })"
    />
    Mettre la détection en pause
  </label>
  <label v-if="!phoneOnly">
    <span>Mes jeux en plus (un nom de programme par ligne, ex. <code>jeu.exe</code>)</span>
    <textarea v-model="games" rows="3" @change="saveGames" />
  </label>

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
    <p v-if="alertsRefused" class="note">Le téléphone les bloque : autorise-les dans les réglages du site.</p>
    <p v-else-if="settings.alerts !== 'off' && !settings.sync.key" class="note">
      Elles ont besoin de la synchro (le serveur).
    </p>
  </template>

  <h3>Synchro entre appareils</h3>
  <p class="note" role="status">{{ STATUS[syncStatus] }}</p>
  <template v-if="linked">
    <CopyField
      :label="phoneOnly ? 'Lien de ta partie (à garder pour la retrouver)' : 'Adresse à ouvrir sur le téléphone'"
      :value="phone"
    />
    <template v-if="!phoneOnly">
      <button :aria-expanded="showQr" @click="showQr = !showQr">
        {{ showQr ? 'Masquer le QR code' : 'QR code pour le téléphone' }}
      </button>
      <img v-if="showQr" class="qr" :src="qr" alt="QR code de l'adresse à ouvrir sur le téléphone" />
    </template>
  </template>
  <!-- Sur la page, la synchro se règle seule : les champs ne servent qu'à changer de partie. -->
  <component :is="phoneOnly ? 'details' : 'div'" class="group" :open="!linked || undefined">
    <summary v-if="phoneOnly">Reprendre une autre partie</summary>
    <label>Adresse du serveur <input v-model="url" type="url" placeholder="https://…" @change="paste" /></label>
    <p v-if="phoneOnly" class="note">
      Pour reprendre une partie, colle ici son lien : il remplit aussi le code.
    </p>
    <label>Code de synchro (le même partout) <input v-model="key" type="text" /></label>
    <div class="row">
      <button @click="generate">Créer un code</button>
      <button @click="saveSync">Connecter</button>
    </div>
    <p v-if="short" class="note">Le code doit faire au moins {{ MIN_KEY_LENGTH }} caractères.</p>
  </component>
  <p v-if="!phoneOnly" class="note">
    Seul le nom du programme au premier plan est lu, puis oublié. La synchro n'envoie que l'état des
    créatures et une catégorie d'activité.
  </p>
  <p class="note">Version {{ version }}</p>
</template>
