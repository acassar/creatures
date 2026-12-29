<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import type { Gift } from '../core/game'
import type { GameState } from '../core/types'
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
  <h2>Amis</h2>
  <p v-if="!code" class="note">
    Les amis passent par le serveur : active d'abord la synchro dans Réglages.
  </p>
  <template v-else>
    <label>
      Mon pseudo
      <input v-model="name" maxlength="20" @change="emit('act', { kind: 'name', name })" />
    </label>
    <MeetPanel :meeting="meeting" :open="open" :join="join" @met="emit('met', $event)" />
    <CopyField label="Mon code d'ami, à leur donner" :value="code" />
    <label>Code d'un ami <input v-model="added" maxlength="12" @keyup.enter="add" /></label>
    <button :disabled="!valid" @click="add">Ajouter</button>
    <div v-for="f in state.friends" :key="f" class="row">
      <span class="friend">
        {{ nameOf(f) ? nameOf(f)!.name || 'Ami sans pseudo' : `${f} : en attente` }}
      </span>
      <button @click="remove(f)">{{ removing === f ? 'Confirmer ?' : 'Retirer' }}</button>
    </div>
    <p class="note">
      Quand vous vous êtes ajoutés tous les deux, envoyez-vous vos créatures depuis l'onglet
      Compagnon (« Envoyer vers »). Ils voient ton pseudo et l'apparence de tes créatures affichées, rien d'autre.
    </p>
  </template>
</template>
