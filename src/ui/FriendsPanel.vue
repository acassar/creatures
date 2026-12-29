<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import type { Gift } from '../core/game'
import type { GameState } from '../core/types'
import { t } from '../i18n'
import type { Met, MeetReply } from '../sync'
import CopyField from './CopyField.vue'
import MeetPanel from './MeetPanel.vue'

const props = defineProps<{
  state: GameState
  code: string
  friends: Friend[]
  meeting: Met | null
  open: (gift: Gift) => Promise<MeetReply>
  join: (code: string, gift: Gift) => Promise<MeetReply>
}>()
const emit = defineEmits<{ act: [action: Action]; met: [met: Met] }>()

// Un brouillon local : lié à `state.name`, le champ serait réécrit à chaque
// battement du jeu, pendant qu'on tape.
const name = ref(props.state.name)
watch(
  () => props.state.name,
  (next) => (name.value = next),
)
const added = ref('')
const valid = computed(() => /^[0-9a-f]{12}$/.test(added.value.trim()))
function add() {
  if (!valid.value || added.value.trim() === props.code) return
  emit('act', { kind: 'friend', code: added.value.trim(), friend: true })
  added.value = ''
}
/** Retirer un ami demande un second clic. */
const removing = ref('')
let timer: number | undefined
function remove(code: string) {
  window.clearTimeout(timer)
  if (removing.value !== code) {
    removing.value = code
    timer = window.setTimeout(() => (removing.value = ''), 4000)
    return
  }
  removing.value = ''
  emit('act', { kind: 'friend', code, friend: false })
}
onUnmounted(() => window.clearTimeout(timer))
const nameOf = (code: string) => props.friends.find((f) => f.code === code)
</script>

<template>
  <h2>{{ t('Amis', 'Friends', 'Freunde') }}</h2>
  <p v-if="!code" class="note">
    {{
      t(
        "Les amis passent par le serveur : active d'abord la synchro dans Réglages.",
        'Friends go through the server: first turn on sync in Settings.',
        'Freunde laufen über den Server: Aktiviere zuerst die Synchronisierung in den Einstellungen.',
      )
    }}
  </p>
  <template v-else>
    <label>
      {{ t('Mon pseudo', 'My nickname', 'Mein Spitzname') }}
      <input v-model="name" maxlength="20" @change="emit('act', { kind: 'name', name })" />
    </label>
    <MeetPanel :meeting="meeting" :open="open" :join="join" @met="emit('met', $event)" />
    <CopyField :label="t(&quot;Mon code d'ami, à leur donner&quot;, 'My friend code, to give them', 'Mein Freundescode zum Weitergeben')" :value="code" />
    <label>{{ t("Code d'un ami", 'A friend’s code', 'Code eines Freundes') }} <input v-model="added" maxlength="12" @keyup.enter="add" /></label>
    <button :disabled="!valid" @click="add">{{ t('Ajouter', 'Add', 'Hinzufügen') }}</button>
    <div v-for="f in state.friends" :key="f" class="row">
      <span class="friend">
        {{
          nameOf(f)
            ? nameOf(f)!.name || t('Ami sans pseudo', 'Friend without a nickname', 'Freund ohne Spitznamen')
            : `${f} : ${t('en attente', 'pending', 'ausstehend')}`
        }}
      </span>
      <button @click="remove(f)">{{ removing === f ? t('Confirmer ?', 'Confirm?', 'Bestätigen?') : t('Retirer', 'Remove', 'Entfernen') }}</button>
    </div>
    <p class="note">
      {{
        t(
          "Quand vous vous êtes ajoutés tous les deux, envoyez-vous vos créatures depuis l'onglet Compagnon (« Envoyer vers »). Ils voient ton pseudo et l'apparence de tes créatures affichées, rien d'autre.",
          'Once you have both added each other, send your creatures from the Companion tab (“Send to”). They see your nickname and how your shown creatures look, nothing else.',
          'Wenn ihr euch gegenseitig hinzugefügt habt, schickt euch eure Kreaturen über den Tab „Gefährte“ („Schicken nach“). Die anderen sehen nur deinen Spitznamen und das Aussehen deiner angezeigten Kreaturen.',
        )
      }}
    </p>
  </template>
</template>
