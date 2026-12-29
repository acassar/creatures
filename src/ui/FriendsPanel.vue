<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import type { Gift } from '../core/game'
import { cleanCode, friendRefusal, localDate, type FriendRefusal } from '../core/game'
import { canOpen, giftableEggs, treatedToday, type Offer, type Parcel } from '../core/gifts'
import { itemName, type ItemId } from '../core/items'
import { MAX_FRIENDS } from '../core/rules'
import type { GameState } from '../core/types'
import { t, words } from '../i18n'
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
const ERRORS = words({
  'not-friend': [
    'Vous n’êtes plus amis des deux côtés.',
    'You are no longer friends on both sides.',
    'Ihr seid nicht mehr auf beiden Seiten befreundet.',
  ],
  full: [
    'Assez de cadeaux l’attendent déjà.',
    'Enough gifts are already waiting for them.',
    'Es warten schon genug Geschenke.',
  ],
  invalid: ['Ce cadeau ne peut pas partir.', 'This gift cannot be sent.', 'Dieses Geschenk kann nicht verschickt werden.'],
  storage: ['Le serveur n’a pas pu le garder.', 'The server could not keep it.', 'Der Server konnte es nicht speichern.'],
  offline: [
    'Le serveur ne répond pas (est-il à jour ?).',
    'The server is not responding (is it up to date?).',
    'Der Server antwortet nicht (ist er aktuell?).',
  ],
})
async function send(code: string, choice: Offer) {
  confirming.value = ''
  const reply = await props.offer(code, choice)
  sent.value = reply.ok ? t('Cadeau envoyé.', 'Gift sent.', 'Geschenk verschickt.') : ERRORS[reply.reason!]
}
function offerItem(code: string, event: Event) {
  const select = event.target as HTMLSelectElement
  const item = select.value as ItemId
  select.value = ''
  if (item) void send(code, { kind: 'item', item })
}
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
    <MeetPanel :meeting="meeting" :open="open" :join="join" @met="emit('met', $event)" />
    <CopyField :label="t(&quot;Mon code d'ami, à leur donner&quot;, 'My friend code, to give them', 'Mein Freundescode zum Weitergeben')" :value="code" />
    <label>{{ t("Code d'un ami", 'A friend’s code', 'Code eines Freundes') }} <input v-model="added" autocapitalize="none" autocomplete="off" spellcheck="false" @keyup.enter="add" /></label>
    <button :disabled="!cleanCode(added)" @click="add">{{ t('Ajouter', 'Add', 'Hinzufügen') }}</button>
    <p v-if="refused" class="note" role="alert">{{ REFUSALS[refused] }}</p>
    <div v-for="f in state.friends" :key="f" class="row">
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
      <button @click="remove(f)">{{ removing === f ? t('Confirmer ?', 'Confirm?', 'Bestätigen?') : t('Retirer', 'Remove', 'Entfernen') }}</button>
      <template v-if="nameOf(f)">
        <button
          :disabled="offering || treatedToday(state, f, localDate(new Date()))"
          :title="t('Une par jour et par ami', 'One per day and per friend', 'Eins pro Tag und Freund')"
          @click="send(f, { kind: 'treat' })"
        >
          {{ t('Offrir une friandise', 'Give a treat', 'Leckerli schenken') }}
        </button>
        <button v-if="egg && confirming !== f" :disabled="offering" @click="confirming = f">
          {{ t('Offrir un œuf', 'Give an egg', 'Ei schenken') }}
        </button>
        <button v-else-if="egg" :disabled="offering" @click="send(f, { kind: 'egg', id: egg.id })">
          {{ t('Confirmer : l’œuf part pour de bon', 'Confirm: the egg leaves for good', 'Bestätigen: Das Ei geht für immer') }}
        </button>
        <select
          v-if="items.length"
          :disabled="offering"
          :aria-label="t('Offrir un objet', 'Give an item', 'Gegenstand schenken')"
          @change="offerItem(f, $event)"
        >
          <option value="">{{ t('Offrir un objet…', 'Give an item…', 'Gegenstand schenken…') }}</option>
          <option v-for="id in items" :key="id" :value="id">
            {{ itemName(id) }} ({{ state.items[id] }})
          </option>
        </select>
      </template>
    </div>
    <p v-if="sent" class="note" role="status">{{ sent }}</p>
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
