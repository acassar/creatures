<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { STAMPS, letterText, type Stamp } from '../core/letters'
import { LETTER_MAX, stageFor } from '../core/rules'
import { title } from '../core/title'
import type { Creature } from '../core/types'
import { t, words } from '../i18n'
import type { GiftReply } from '../sync'
import Portrait from './Portrait.vue'
import { iconUrl } from './sprites'

/** Écrire une lettre : le mot, le timbre et la créature qui la portera. */
const props = defineProps<{
  /** Pseudo du destinataire. */
  to: string
  /** Les créatures libres : sans elles, la lettre ne part pas. */
  couriers: Creature[]
  send: (text: string, stamp: Stamp, courier: number, id: string) => Promise<GiftReply>
  sending: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const STAMP_NAMES = words<Stamp>({
  heart: ['Cœur', 'Heart', 'Herz'],
  star: ['Étoile', 'Star', 'Stern'],
  paw: ['Patte', 'Paw', 'Pfote'],
  sun: ['Soleil', 'Sun', 'Sonne'],
  flower: ['Fleur', 'Flower', 'Blume'],
  moon: ['Lune', 'Moon', 'Mond'],
})

const text = ref('')
const stamp = ref<Stamp>('heart')
const picked = ref(0)
const courier = computed(() => props.couriers.find((c) => c.id === picked.value) ?? props.couriers[0])

/** Le même numéro tant que rien ne change : un renvoi n'arrive pas deux fois. */
let id = ''
// La porteuse ne compte pas : elle peut changer seule, et c'est la même lettre.
watch([text, stamp], () => (id = ''))
function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

const result = ref('')
async function post() {
  const word = letterText(text.value)
  if (!word || !courier.value) return
  result.value = ''
  const reply = await props.send(word, stamp.value, courier.value.id, (id ||= newId()))
  if (reply.ok) return emit('close')
  result.value =
    reply.reason === 'full'
      ? t('Assez de cadeaux l’attendent déjà.', 'Enough gifts are already waiting for them.', 'Es warten schon genug Geschenke.')
      : reply.reason === 'not-friend'
        ? t('Vous n’êtes plus amis des deux côtés.', 'You are no longer friends on both sides.', 'Ihr seid nicht mehr auf beiden Seiten befreundet.')
        : reply.reason === 'unconfirmed' || reply.reason === 'offline'
          ? t(
              'Le serveur ne répond pas. Tu peux réessayer : elle n’arrivera pas deux fois.',
              'The server is not responding. You can try again: it will not arrive twice.',
              'Der Server antwortet nicht. Versuch es noch einmal: Er kommt nicht doppelt an.',
            )
          : t('La lettre n’est pas partie.', 'The letter was not sent.', 'Der Brief ging nicht raus.')
}
</script>

<template>
  <h3>{{ t(`Lettre pour ${to}`, `Letter to ${to}`, `Brief an ${to}`) }}</h3>
  <label>
    {{ t('Ton mot', 'Your note', 'Deine Nachricht') }}
    <textarea v-model="text" class="letter" rows="4" :maxlength="LETTER_MAX" />
    <small class="note">{{ text.length }} / {{ LETTER_MAX }}</small>
  </label>
  <div class="stamps" role="group" :aria-label="t('Timbre', 'Stamp', 'Briefmarke')">
    <button v-for="s in STAMPS" :key="s" :aria-pressed="s === stamp" :title="STAMP_NAMES[s]" @click="stamp = s">
      <img class="stamp" :src="iconUrl(`stamp-${s}`)" :alt="STAMP_NAMES[s]" />
    </button>
  </div>
  <fieldset v-if="couriers.length" class="destinations">
    <legend>{{ t('Qui la porte', 'Who carries it', 'Wer trägt ihn') }}</legend>
    <div>
      <label v-for="c in couriers" :key="c.id">
        <input type="radio" name="courier" :checked="c.id === courier?.id" @change="picked = c.id" />
        <Portrait :species="c.species" :stage="stageFor(c.xp)" :variant="c.variant" :shell="c.shell" :egg="c.egg" />
        {{ title(c) }}
      </label>
    </div>
  </fieldset>
  <p v-else class="note" role="status">
    {{
      t(
        'Aucune créature libre : il en faut une pour porter la lettre.',
        'No free creature: you need one to carry the letter.',
        'Keine freie Kreatur: Eine muss den Brief tragen.',
      )
    }}
  </p>
  <div class="row">
    <button :disabled="!letterText(text) || !courier || sending" @click="post">
      {{ t('Envoyer', 'Send', 'Losschicken') }}
    </button>
    <button :disabled="sending" @click="emit('close')">{{ t('Retour', 'Back', 'Zurück') }}</button>
  </div>
  <p v-if="result" class="note" role="alert">{{ result }}</p>
</template>
