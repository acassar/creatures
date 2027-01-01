<script setup lang="ts">
import { reactive } from 'vue'
import { ALERT_MAX } from '../core/rules'
import { ALERT_KINDS, type AlertKind, type Alerts } from '../core/types'
import { t, words } from '../i18n'

/** Quoi et combien : un nombre par sujet et par jour. */
const props = defineProps<{ alerts: Alerts }>()
const emit = defineEmits<{ update: [alerts: Alerts] }>()

const TITLES = words<AlertKind>({
  letters: ['Lettres', 'Letters', 'Briefe'],
  attention: ['Attention', 'Attention', 'Aufmerksamkeit'],
  friends: ['Amis', 'Friends', 'Freunde'],
  news: ['Grandes nouvelles', 'Big news', 'Große Neuigkeiten'],
})
const HINTS = words<AlertKind>({
  letters: ['une lettre arrive', 'a letter arrives', 'ein Brief kommt an'],
  attention: ['faim, envie de jouer', 'hunger, wanting to play', 'Hunger, Lust zu spielen'],
  friends: ['cadeaux reçus', 'gifts received', 'erhaltene Geschenke'],
  news: ['œuf, éclosion, nouvel âge', 'egg, hatching, new age', 'Ei, Schlüpfen, neues Alter'],
})

const PRESETS = [0, 1, 3]
/** Les sujets dont on tape le nombre soi-même. */
const free = reactive(new Set<AlertKind>(ALERT_KINDS.filter((k) => !PRESETS.includes(props.alerts[k]))))

function set(kind: AlertKind, n: number) {
  emit('update', { ...props.alerts, [kind]: Math.max(0, Math.min(ALERT_MAX, Math.floor(n) || 0)) })
}
function choose(kind: AlertKind, value: string) {
  if (value !== 'free') {
    free.delete(kind)
    return set(kind, Number(value))
  }
  free.add(kind)
  if (!props.alerts[kind]) set(kind, 5)
}
</script>

<template>
  <h3>{{ t('Notifications', 'Notifications', 'Benachrichtigungen') }}</h3>
  <div v-for="k in ALERT_KINDS" :key="k" class="alert-row">
    <span>
      {{ TITLES[k] }}
      <small class="note">{{ HINTS[k] }}</small>
    </span>
    <select
      :aria-label="TITLES[k]"
      :value="free.has(k) ? 'free' : String(alerts[k])"
      @change="choose(k, ($event.target as HTMLSelectElement).value)"
    >
      <option value="0">{{ t('Aucune', 'None', 'Keine') }}</option>
      <option value="1">{{ t('1 par jour', '1 a day', '1 am Tag') }}</option>
      <option value="3">{{ t('3 par jour', '3 a day', '3 am Tag') }}</option>
      <option value="free">{{ t('Libre…', 'Custom…', 'Eigene Zahl…') }}</option>
    </select>
    <input
      v-if="free.has(k)"
      type="number"
      min="1"
      :max="ALERT_MAX"
      :aria-label="t(`${TITLES[k]} : nombre par jour`, `${TITLES[k]}: number a day`, `${TITLES[k]}: Anzahl am Tag`)"
      :value="alerts[k]"
      @change="set(k, Math.max(1, Number(($event.target as HTMLInputElement).value)))"
    />
  </div>
  <p class="note">
    {{ t('Entre 9 h et 21 h, page fermée.', 'Between 9 am and 9 pm, page closed.', 'Zwischen 9 und 21 Uhr, bei geschlossener Seite.') }}
  </p>
</template>
