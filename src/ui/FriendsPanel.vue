<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import type { Gift } from '../core/game'
import { localDate } from '../core/game'
import { canOpen, giftableEggs, treatedToday, type Offer, type Parcel } from '../core/gifts'
import { itemName, type ItemId } from '../core/items'
import type { GameState } from '../core/types'
import type { GiftReply, Met, MeetReply } from '../sync'
import CopyField from './CopyField.vue'
import MeetPanel from './MeetPanel.vue'

const props = defineProps<{
  state: GameState
  code: string
  friends: Friend[]
  meeting: Met | null
  parcels: Parcel[]
  offer: (code: string, choice: Offer) => Promise<GiftReply>
  offering: boolean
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

/** Le moins avancé part le premier. */
const egg = computed(() => [...giftableEggs(props.state)].sort((a, b) => a.xp - b.xp)[0])
const items = computed(() => Object.keys(props.state.items) as ItemId[])
/** Un œuf ne se rattrape pas : on confirme. */
const confirming = ref('')
const sent = ref('')
const ERRORS = {
  'not-friend': 'Vous n’êtes plus amis des deux côtés.',
  full: 'Assez de cadeaux l’attendent déjà.',
  invalid: 'Ce cadeau ne peut pas partir.',
  storage: 'Le serveur n’a pas pu le garder.',
  offline: 'Le serveur ne répond pas (est-il à jour ?).',
}
async function send(code: string, choice: Offer) {
  confirming.value = ''
  const reply = await props.offer(code, choice)
  sent.value = reply.ok ? 'Cadeau envoyé.' : ERRORS[reply.reason!]
}
function offerItem(code: string, event: Event) {
  const select = event.target as HTMLSelectElement
  const item = select.value as ItemId
  select.value = ''
  if (item) void send(code, { kind: 'item', item })
}
function label({ gift }: Parcel) {
  if (gift.kind === 'item') return `un objet : ${itemName(gift.item)}`
  return gift.kind === 'egg' ? 'un œuf' : 'une friandise'
}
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
    <CopyField label="Mon code d'ami, à leur donner" :value="code" />
    <label>Code d'un ami <input v-model="added" maxlength="12" @keyup.enter="add" /></label>
    <button :disabled="!valid" @click="add">Ajouter</button>
    <div v-for="f in state.friends" :key="f" class="row">
      <span class="friend">
        {{ nameOf(f) ? nameOf(f)!.name || 'Ami sans pseudo' : `${f} : en attente` }}
      </span>
      <button @click="remove(f)">{{ removing === f ? 'Confirmer ?' : 'Retirer' }}</button>
      <template v-if="nameOf(f)">
        <button
          :disabled="offering || treatedToday(state, f, localDate(new Date()))"
          title="Une par jour et par ami"
          @click="send(f, { kind: 'treat' })"
        >
          Offrir une friandise
        </button>
        <button v-if="egg && confirming !== f" :disabled="offering" @click="confirming = f">
          Offrir un œuf
        </button>
        <button v-else-if="egg" :disabled="offering" @click="send(f, { kind: 'egg', id: egg.id })">
          Confirmer : l’œuf part pour de bon
        </button>
        <select
          v-if="items.length"
          :disabled="offering"
          aria-label="Offrir un objet"
          @change="offerItem(f, $event)"
        >
          <option value="">Offrir un objet…</option>
          <option v-for="id in items" :key="id" :value="id">
            {{ itemName(id) }} ({{ state.items[id] }})
          </option>
        </select>
      </template>
    </div>
    <p v-if="sent" class="note" role="status">{{ sent }}</p>
    <p class="note">
      Quand vous vous êtes ajoutés tous les deux, envoyez-vous vos créatures depuis l'onglet
      Compagnon (« Envoyer vers »). Ils voient ton pseudo et l'apparence de tes créatures affichées, rien d'autre.
    </p>
  </template>
</template>
