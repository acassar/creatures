<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Gift } from '../core/game'
import type { Met, MeetReply } from '../sync'

const props = defineProps<{
  meeting: Met | null
  open: (gift: Gift) => Promise<MeetReply>
  join: (code: string, gift: Gift) => Promise<MeetReply>
}>()
const emit = defineEmits<{ met: [met: Met] }>()

const GIFTS: Record<Gift, string> = { hello: 'un salut', treat: 'une friandise', ball: 'une balle' }
const ERRORS = {
  unknown: 'Ce code ne marche pas : demandes-en un nouveau.',
  'slow-down': 'Trop d’essais : attends quelques minutes.',
  gone: 'La personne n’est plus là : refaites un code.',
  offline: 'Le serveur ne répond pas (est-il à jour ?).',
}

const gift = ref<Gift>('hello')
const mine = ref('')
const theirs = ref('')
const error = ref('')
const valid = computed(() => /^\d{4}$/.test(theirs.value.trim()))

async function show() {
  const reply = await props.open(gift.value)
  mine.value = reply.code ?? ''
  error.value = reply.ok ? '' : ERRORS[reply.reason!]
}
async function enter() {
  if (!valid.value) return
  const reply = await props.join(theirs.value.trim(), gift.value)
  error.value = reply.ok ? '' : ERRORS[reply.reason!]
  if (reply.met) {
    theirs.value = ''
    emit('met', reply.met)
  }
}
/** La rencontre a eu lieu : mon code ne sert plus. */
watch(
  () => props.meeting,
  () => (mine.value = ''),
)
</script>

<template>
  <h3>Rencontre côte à côte</h3>
  <label>
    Ce que j'offre
    <select v-model="gift">
      <option v-for="(name, key) in GIFTS" :key="key" :value="key">{{ name }}</option>
    </select>
  </label>
  <button @click="show">Montrer un code</button>
  <p v-if="mine" class="meet-code">{{ mine }}</p>
  <label>Ou taper le sien <input v-model="theirs" inputmode="numeric" maxlength="4" @keyup.enter="enter" /></label>
  <button :disabled="!valid" @click="enter">Rencontrer</button>
  <p v-if="error" class="note">{{ error }}</p>
  <p v-else-if="meeting" class="note" role="status">
    Rencontre avec {{ meeting.name || 'un ami' }} : tu reçois {{ GIFTS[meeting.gift] }}.
  </p>
</template>
