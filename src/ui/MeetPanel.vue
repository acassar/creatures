<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Gift } from '../core/game'
import { t, words } from '../i18n'
import type { Met, MeetReply } from '../sync'

const props = defineProps<{
  meeting: Met | null
  open: (gift: Gift) => Promise<MeetReply>
  join: (code: string, gift: Gift) => Promise<MeetReply>
}>()
const emit = defineEmits<{ met: [met: Met] }>()

const GIFTS = words<Gift>({
  hello: ['un salut', 'a hello', 'ein Hallo'],
  treat: ['une friandise', 'a treat', 'ein Leckerli'],
  ball: ['une balle', 'a ball', 'einen Ball'],
})
const ERRORS = words({
  unknown: [
    'Ce code ne marche pas : demandes-en un nouveau.',
    'This code does not work: ask for a new one.',
    'Dieser Code geht nicht: Frag nach einem neuen.',
  ],
  'slow-down': [
    'Trop d’essais : attends quelques minutes.',
    'Too many tries: wait a few minutes.',
    'Zu viele Versuche: Warte ein paar Minuten.',
  ],
  gone: [
    'La personne n’est plus là : refaites un code.',
    'The other person has left: make a new code.',
    'Die Person ist nicht mehr da: Erstellt einen neuen Code.',
  ],
  offline: [
    'Le serveur ne répond pas (est-il à jour ?).',
    'The server is not responding (is it up to date?).',
    'Der Server antwortet nicht (ist er aktuell?).',
  ],
})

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
  <h3>{{ t('Rencontre côte à côte', 'Meet side by side', 'Treffen vor Ort') }}</h3>
  <label>
    {{ t("Ce que j'offre", 'My gift', 'Mein Geschenk') }}
    <select v-model="gift">
      <option v-for="(name, key) in GIFTS" :key="key" :value="key">{{ name }}</option>
    </select>
  </label>
  <button @click="show">{{ t('Montrer un code', 'Show a code', 'Code zeigen') }}</button>
  <p v-if="mine" class="meet-code">{{ mine }}</p>
  <label>{{ t('Ou taper le sien', 'Or type theirs', 'Oder den anderen eintippen') }} <input v-model="theirs" inputmode="numeric" maxlength="4" @keyup.enter="enter" /></label>
  <button :disabled="!valid" @click="enter">{{ t('Rencontrer', 'Meet', 'Treffen') }}</button>
  <p v-if="error" class="note">{{ error }}</p>
  <p v-else-if="meeting" class="note" role="status">
    {{
      t(
        `Rencontre avec ${meeting.name || 'un ami'} : tu reçois ${GIFTS[meeting.gift]}.`,
        `You met ${meeting.name || 'a friend'}: you get ${GIFTS[meeting.gift]}.`,
        `Du hast ${meeting.name || 'einen Freund'} getroffen und bekommst ${GIFTS[meeting.gift]}.`,
      )
    }}
  </p>
</template>
