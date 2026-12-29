<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import type { Gift } from '../core/game'
import { localDate } from '../core/game'
import { canOpen, giftableEggs, treatedToday, type Parcel } from '../core/gifts'
import type { GameState } from '../core/types'
import type { GiftReply, Met, MeetReply } from '../sync'
import MeetPanel from './MeetPanel.vue'

const props = defineProps<{
  state: GameState
  code: string
  friends: Friend[]
  meeting: Met | null
  parcels: Parcel[]
  offer: (code: string, egg: number | null) => Promise<GiftReply>
  open: (gift: Gift) => Promise<MeetReply>
  join: (code: string, gift: Gift) => Promise<MeetReply>
}>()
const emit = defineEmits<{ act: [action: Action]; met: [met: Met]; open: [parcel: Parcel] }>()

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
const nameOf = (code: string) => props.friends.find((f) => f.code === code)

const eggs = computed(() => giftableEggs(props.state))
const sending = ref(false)
const sent = ref('')
const ERRORS = {
  'not-friend': 'Vous n’êtes plus amis des deux côtés.',
  full: 'Assez de cadeaux l’attendent déjà.',
  invalid: 'Ce cadeau ne peut pas partir.',
  storage: 'Le serveur n’a pas pu le garder.',
  offline: 'Le serveur ne répond pas (est-il à jour ?).',
}
async function send(code: string, egg: number | null) {
  if (sending.value) return
  sending.value = true
  const reply = await props.offer(code, egg)
  sent.value = reply.ok ? (egg === null ? 'Friandise envoyée.' : 'Œuf envoyé.') : ERRORS[reply.reason!]
  sending.value = false
}
const label = (p: Parcel) => (p.gift.kind === 'egg' ? 'un œuf' : 'une friandise')
const waitingFor = (p: Parcel) =>
  p.gift.kind === 'egg' ? 'Tes dix places sont prises.' : 'Attends qu’une créature éclose.'
</script>

<template>
  <h2>Amis</h2>
  <p v-if="!code" class="note">
    Les amis passent par le serveur : active d'abord la synchro dans Réglages.
  </p>
  <template v-else>
    <template v-if="parcels.length">
      <h3>Cadeaux reçus</h3>
      <div v-for="p in parcels" :key="p.id" class="row">
        <span class="friend">{{ p.name || 'Un ami' }} t’offre {{ label(p) }}</span>
        <button v-if="canOpen(state, p.gift)" @click="emit('open', p)">Ouvrir</button>
        <span v-else class="note">{{ waitingFor(p) }}</span>
      </div>
    </template>
    <label>
      Mon pseudo
      <input v-model="name" maxlength="20" @change="emit('act', { kind: 'name', name })" />
    </label>
    <MeetPanel :meeting="meeting" :open="open" :join="join" @met="emit('met', $event)" />
    <label>
      Mon code d'ami, à leur donner
      <input :value="code" readonly @focus="($event.target as HTMLInputElement).select()" />
    </label>
    <label>Code d'un ami <input v-model="added" maxlength="12" @keyup.enter="add" /></label>
    <button :disabled="!valid" @click="add">Ajouter</button>
    <div v-for="f in state.friends" :key="f" class="row">
      <span class="friend">
        {{ nameOf(f) ? nameOf(f)!.name || 'Ami sans pseudo' : `${f} : en attente` }}
      </span>
      <button @click="emit('act', { kind: 'friend', code: f, friend: false })">Retirer</button>
      <template v-if="nameOf(f)">
        <button
          :disabled="sending || treatedToday(state, f, localDate(new Date()))"
          title="Une par jour et par ami"
          @click="send(f, null)"
        >
          Offrir une friandise
        </button>
        <button v-if="eggs.length" :disabled="sending" @click="send(f, eggs[0]!.id)">
          Offrir un œuf
        </button>
      </template>
    </div>
    <p v-if="sent" class="note" role="status">{{ sent }}</p>
    <p class="note">
      Quand vous vous êtes ajoutés tous les deux, envoyez-vous vos créatures depuis l'onglet
      Compagnon (« Envoyer vers »). Ils voient ton pseudo et l'apparence de tes créatures affichées, rien d'autre.
    </p>
  </template>
</template>
