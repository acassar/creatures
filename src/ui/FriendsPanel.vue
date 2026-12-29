<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import { cleanCode, friendRefusal, type FriendRefusal } from '../core/game'
import { canOpen, type Parcel } from '../core/gifts'
import { itemName } from '../core/items'
import { MAX_FRIENDS } from '../core/rules'
import type { GameState } from '../core/types'
import { t, words } from '../i18n'
import CopyField from './CopyField.vue'

const props = defineProps<{
  state: GameState
  code: string
  friends: Friend[]
  parcels: Parcel[]
}>()
const emit = defineEmits<{ act: [action: Action]; open: [parcel: Parcel] }>()

// Un brouillon local : lié à `state.name`, le champ serait réécrit à chaque
// battement du jeu, pendant qu'on tape.
const name = ref(props.state.name)
watch(
  () => props.state.name,
  (next) => (name.value = next),
)
const added = ref('')
const refused = ref<FriendRefusal | null>(null)
watch(added, () => (refused.value = null))
const REFUSALS = words({
  invalid: [
    'Code invalide : 12 caractères, chiffres et lettres de a à f.',
    'Invalid code: 12 characters, digits and letters from a to f.',
    'Ungültiger Code: 12 Zeichen, Ziffern und Buchstaben von a bis f.',
  ],
  own: ['C’est ton propre code.', 'That is your own code.', 'Das ist dein eigener Code.'],
  duplicate: [
    'Cet ami est déjà dans ta liste.',
    'This friend is already on your list.',
    'Diese Person ist schon in deiner Liste.',
  ],
  full: [
    `Limite atteinte : ${MAX_FRIENDS} amis.`,
    `Limit reached: ${MAX_FRIENDS} friends.`,
    `Limit erreicht: ${MAX_FRIENDS} Freunde.`,
  ],
})
function add() {
  const code = cleanCode(added.value)
  if (!code) return
  refused.value = friendRefusal(props.state.friends, props.code, code)
  if (refused.value) return
  emit('act', { kind: 'friend', code, friend: true })
  added.value = ''
}
/** L'ami dont les actions sont dépliées : un seul à la fois. */
const options = ref('')
const adding = ref(false)
function toggle(code: string) {
  options.value = options.value === code ? '' : code
  removing.value = ''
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

function label({ gift }: Parcel) {
  if (gift.kind === 'item') {
    const name = itemName(gift.item)
    return t(`un objet : ${name}`, `an item: ${name}`, `einen Gegenstand: ${name}`)
  }
  return gift.kind === 'egg'
    ? t('un œuf', 'an egg', 'ein Ei')
    : t('une friandise', 'a treat', 'ein Leckerli')
}
const waitingFor = (p: Parcel) =>
  p.gift.kind === 'egg'
    ? t('Tes dix places sont prises.', 'Your ten spots are taken.', 'Deine zehn Plätze sind belegt.')
    : t('Attends qu’une créature éclose.', 'Wait for a creature to hatch.', 'Warte, bis eine Kreatur schlüpft.')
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
    <template v-if="parcels.length">
      <h3>{{ t('Cadeaux reçus', 'Gifts received', 'Erhaltene Geschenke') }}</h3>
      <div v-for="p in parcels" :key="p.id" class="row">
        <span class="friend">{{
            t(
              `${p.name || 'Un ami'} t’offre ${label(p)}`,
              `${p.name || 'A friend'} gives you ${label(p)}`,
              `${p.name || 'Ein Freund'} schenkt dir ${label(p)}`,
            )
          }}</span>
        <button v-if="canOpen(state, p.gift)" @click="emit('open', p)">{{ t('Ouvrir', 'Open', 'Öffnen') }}</button>
        <span v-else class="note">{{ waitingFor(p) }}</span>
      </div>
    </template>
    <label>
      {{ t('Mon pseudo', 'My nickname', 'Mein Spitzname') }}
      <input v-model="name" maxlength="20" @change="emit('act', { kind: 'name', name })" />
    </label>
    <template v-for="f in state.friends" :key="f">
      <div class="row">
        <span class="friend">
          {{
            nameOf(f)
              ? nameOf(f)!.name || t('Ami sans pseudo', 'Friend without a nickname', 'Freund ohne Spitznamen')
              : `${f} : ${t('en attente', 'pending', 'ausstehend')}`
          }}
        </span>
        <span v-if="nameOf(f)?.online !== undefined" class="presence" :class="{ online: nameOf(f)!.online }">
          {{ nameOf(f)!.online ? t('en ligne', 'online', 'online') : t('absent', 'offline', 'offline') }}
        </span>
        <button :aria-expanded="options === f" @click="toggle(f)">{{ t('Options', 'Options', 'Optionen') }}</button>
      </div>
      <div v-if="options === f" class="row actions">
        <button @click="remove(f)">{{ removing === f ? t('Confirmer ?', 'Confirm?', 'Bestätigen?') : t('Retirer', 'Remove', 'Entfernen') }}</button>
      </div>
    </template>
    <button :aria-expanded="adding" @click="adding = !adding">{{ t('Ajouter un ami', 'Add a friend', 'Freund hinzufügen') }}</button>
    <template v-if="adding">
      <CopyField :label="t(&quot;Mon code d'ami, à leur donner&quot;, 'My friend code, to give them', 'Mein Freundescode zum Weitergeben')" :value="code" />
      <label>{{ t("Code d'un ami", 'A friend’s code', 'Code eines Freundes') }} <input v-model="added" autocapitalize="none" autocomplete="off" spellcheck="false" @keyup.enter="add" /></label>
      <button :disabled="!cleanCode(added)" @click="add">{{ t('Ajouter', 'Add', 'Hinzufügen') }}</button>
      <p v-if="refused" class="note" role="alert">{{ REFUSALS[refused] }}</p>
      <p class="note">
        {{
          t(
            "Quand vous vous êtes ajoutés tous les deux, envoyez-vous vos créatures depuis l'onglet Compagnon (« Envoyer vers »). Ils voient ton pseudo, l'apparence de tes créatures affichées et si ton appli est ouverte, rien d'autre.",
            'Once you have both added each other, send your creatures from the Companion tab (“Send to”). They see your nickname, how your shown creatures look and whether your app is open, nothing else.',
            'Wenn ihr euch gegenseitig hinzugefügt habt, schickt euch eure Kreaturen über den Tab „Gefährte“ („Ziel“). Die anderen sehen nur deinen Spitznamen, das Aussehen deiner angezeigten Kreaturen und ob deine App geöffnet ist.',
          )
        }}
      </p>
    </template>
  </template>
</template>
