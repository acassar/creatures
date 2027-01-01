<script setup lang="ts">
import qrcode from 'qrcode-generator'
import { computed, ref, watch } from 'vue'
import { bridge } from '../bridge'
import { newSyncKey, splitSyncLink } from '../core/link'
import { choice, setLang, t, words } from '../i18n'
import type { Alerts, Demand, Settings } from '../core/types'
import { MIN_KEY_LENGTH, type SyncStatus } from '../sync'
import AccountSection from './AccountSection.vue'
import CopyField from './CopyField.vue'

const props = defineProps<{
  settings: Settings
  syncStatus: SyncStatus
  version: string
  alertsRefused: boolean
  /** Une partie est commencée sur cet appareil. */
  hasGame: boolean
}>()
const emit = defineEmits<{ update: [patch: Partial<Settings>]; resume: [key: string] }>()

const STATUS = words<SyncStatus>({
  off: ['Synchro désactivée.', 'Sync is off.', 'Synchronisierung ist aus.'],
  connecting: ['Connexion au serveur…', 'Connecting to the server…', 'Verbindung zum Server…'],
  leader: [
    'Connecté. Cet appareil fait vivre les créatures.',
    'Connected. This device runs the creatures.',
    'Verbunden. Dieses Gerät lässt die Kreaturen leben.',
  ],
  follower: [
    'Connecté. Un autre appareil fait vivre les créatures.',
    'Connected. Another device runs the creatures.',
    'Verbunden. Ein anderes Gerät lässt die Kreaturen leben.',
  ],
  refused: [
    'Le serveur refuse la connexion (code invalide ou serveur plein). Nouvel essai bientôt.',
    'The server refused the connection (invalid code or server full). Retrying soon.',
    'Der Server lehnt die Verbindung ab (ungültiger Code oder Server voll). Neuer Versuch in Kürze.',
  ],
})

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
  <h2>{{ t('Réglages', 'Settings', 'Einstellungen') }}</h2>
  <label>
    {{ t('Langue', 'Language', 'Sprache') }}
    <select :value="choice()" @change="setLang(($event.target as HTMLSelectElement).value)">
      <option value="">{{ t('Celle de l’appareil', 'Same as the device', 'Wie das Gerät') }}</option>
      <option value="fr">Français</option>
      <option value="en">English</option>
      <option value="de">Deutsch</option>
    </select>
  </label>
  <label>
    {{ t('Exigence', 'Neediness', 'Anspruch') }}
    <select
      :value="settings.demand"
      @change="emit('update', { demand: ($event.target as HTMLSelectElement).value as Demand })"
    >
      <option value="calm">{{ t('Calme (environ 2 demandes par jour)', 'Calm (about 2 requests a day)', 'Ruhig (etwa 2 Bitten am Tag)') }}</option>
      <option value="normal">{{ t('Normal (environ 6)', 'Normal (about 6)', 'Normal (etwa 6)') }}</option>
      <option value="demanding">{{ t('Exigeant (environ 11)', 'Demanding (about 11)', 'Anspruchsvoll (etwa 11)') }}</option>
    </select>
  </label>
  <label v-if="!phoneOnly" class="check">
    <input
      type="checkbox"
      :checked="settings.paused"
      @change="emit('update', { paused: ($event.target as HTMLInputElement).checked })"
    />
    {{ t('Mettre la détection en pause', 'Pause detection', 'Erkennung pausieren') }}
  </label>
  <label v-if="!phoneOnly">
    <span>
      {{ t('Mes jeux en plus (un nom de programme par ligne, ex.', 'My extra games (one program name per line, e.g.', 'Meine weiteren Spiele (ein Programmname pro Zeile, z. B.') }}
      <code>{{ t('jeu.exe', 'game.exe', 'spiel.exe') }}</code>)
    </span>
    <textarea v-model="games" rows="3" @change="saveGames" />
  </label>

  <template v-if="bridge.alerts">
    <label>
      {{ t('Notifications', 'Notifications', 'Benachrichtigungen') }}
      <select
        :value="settings.alerts"
        @change="setAlerts(($event.target as HTMLSelectElement).value as Alerts)"
      >
        <option value="off">{{ t('Aucune', 'None', 'Keine') }}</option>
        <option value="rare">{{ t('Au plus 1 par jour', 'At most 1 a day', 'Höchstens 1 am Tag') }}</option>
        <option value="often">{{ t('Au plus 3 par jour', 'At most 3 a day', 'Höchstens 3 am Tag') }}</option>
      </select>
    </label>
    <p v-if="alertsRefused" class="note">
      {{ t('Le téléphone les bloque : autorise-les dans les réglages du site.', 'The phone blocks them: allow them in the site settings.', 'Das Handy blockiert sie: Erlaube sie in den Website-Einstellungen.') }}
    </p>
    <p v-else-if="settings.alerts !== 'off' && !settings.sync.key" class="note">
      {{ t('Elles ont besoin de la synchro (le serveur).', 'They need sync (the server).', 'Sie brauchen die Synchronisierung (den Server).') }}
    </p>
  </template>

  <AccountSection :url="settings.sync.url" :sync-key="settings.sync.key" :has-game="hasGame" @resume="emit('resume', $event)" />

  <h3>{{ t('Synchro entre appareils', 'Sync between devices', 'Synchronisierung zwischen Geräten') }}</h3>
  <p class="note" role="status">{{ STATUS[syncStatus] }}</p>
  <template v-if="linked">
    <CopyField
      :label="
        phoneOnly
          ? t('Lien de ta partie (à garder pour la retrouver)', 'Link to your game (keep it to get it back)', 'Link zu deinem Spiel (aufbewahren, um es wiederzufinden)')
          : t('Adresse à ouvrir sur le téléphone', 'Address to open on your phone', 'Adresse zum Öffnen auf dem Handy')
      "
      :value="phone"
    />
    <template v-if="!phoneOnly">
      <button :aria-expanded="showQr" @click="showQr = !showQr">
        {{ showQr ? t('Masquer le QR code', 'Hide the QR code', 'QR-Code ausblenden') : t('QR code pour le téléphone', 'QR code for the phone', 'QR-Code für das Handy') }}
      </button>
      <img v-if="showQr" class="qr" :src="qr" :alt="t(&quot;QR code de l'adresse à ouvrir sur le téléphone&quot;, 'QR code of the address to open on your phone', 'QR-Code der Adresse für das Handy')" />
    </template>
  </template>
  <!-- Sur la page, la synchro se règle seule : les champs ne servent qu'à changer de partie. -->
  <component :is="phoneOnly ? 'details' : 'div'" class="group" :open="!linked || undefined">
    <summary v-if="phoneOnly">{{ t('Reprendre une autre partie', 'Resume another game', 'Ein anderes Spiel fortsetzen') }}</summary>
    <label>{{ t('Adresse du serveur', 'Server address', 'Serveradresse') }} <input v-model="url" type="url" placeholder="https://…" @change="paste" /></label>
    <p v-if="phoneOnly" class="note">
      {{ t('Pour reprendre une partie, colle ici son lien : il remplit aussi le code.', 'To resume a game, paste its link here: it fills in the code too.', 'Um ein Spiel fortzusetzen, füge hier seinen Link ein: Er füllt auch den Code aus.') }}
    </p>
    <label>{{ t('Code de synchro (le même partout)', 'Sync code (the same everywhere)', 'Sync-Code (überall derselbe)') }} <input v-model="key" type="text" /></label>
    <div class="row">
      <button @click="generate">{{ t('Créer un code', 'Create a code', 'Code erstellen') }}</button>
      <button @click="saveSync">{{ t('Connecter', 'Connect', 'Verbinden') }}</button>
    </div>
    <p v-if="short" class="note">
    {{ t(`Le code doit faire au moins ${MIN_KEY_LENGTH} caractères.`, `The code must be at least ${MIN_KEY_LENGTH} characters long.`, `Der Code muss mindestens ${MIN_KEY_LENGTH} Zeichen lang sein.`) }}
  </p>
  </component>
  <p v-if="!phoneOnly" class="note">
    {{
      t(
        "Seul le nom du programme au premier plan est lu, puis oublié. La synchro n'envoie que l'état des créatures et une catégorie d'activité.",
        'Only the name of the program in front is read, then forgotten. Sync only sends the state of the creatures and an activity category.',
        'Nur der Name des Programms im Vordergrund wird gelesen und dann vergessen. Die Synchronisierung sendet nur den Zustand der Kreaturen und eine Aktivitätskategorie.',
      )
    }}
  </p>
  <p class="note">{{ t('Version', 'Version', 'Version') }} {{ version }}</p>
</template>
