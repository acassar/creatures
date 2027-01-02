<script setup lang="ts">
import { computed, ref } from 'vue'
import { bridge } from '../bridge'
import { choice, setLang, t } from '../i18n'
import type { Alerts, Demand, Settings } from '../core/types'
import { setSound, soundOn } from '../sound'
import AlertsSection from './AlertsSection.vue'

const props = defineProps<{
  settings: Settings
  version: string
  alertsRefused: boolean
}>()
const emit = defineEmits<{ update: [patch: Partial<Settings>]; account: [] }>()

const alerting = computed(() => Object.values(props.settings.alerts).some((n) => n > 0))
function setAlerts(alerts: Alerts) {
  if (Object.values(alerts).some((n) => n > 0)) bridge.askAlerts?.()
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
/** La page du téléphone ne détecte rien : ni pause, ni liste de jeux. */
const phoneOnly = bridge.device === 'phone'
</script>

<template>
  <h2>{{ t('Réglages', 'Settings', 'Einstellungen') }}</h2>
  <button class="primary" @click="emit('account')">👤 {{ t('Mon compte', 'My account', 'Mein Konto') }}</button>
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
  <label class="check">
    <input type="checkbox" :checked="soundOn" @change="setSound(($event.target as HTMLInputElement).checked)" />
    {{ t('Sons', 'Sounds', 'Töne') }}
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
    <AlertsSection :alerts="settings.alerts" @update="setAlerts" />
    <p v-if="alertsRefused" class="note">
      {{ t('Le téléphone les bloque : autorise-les dans les réglages du site.', 'The phone blocks them: allow them in the site settings.', 'Das Handy blockiert sie: Erlaube sie in den Website-Einstellungen.') }}
    </p>
    <p v-else-if="alerting && !settings.sync.key" class="note">
      {{ t('Elles ont besoin de la synchro (le serveur).', 'They need sync (the server).', 'Sie brauchen die Synchronisierung (den Server).') }}
    </p>
  </template>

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
