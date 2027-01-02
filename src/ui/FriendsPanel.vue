<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import { cleanCode, friendRefusal, type FriendRefusal } from '../core/game'
import { giftableEggs, type Parcel } from '../core/gifts'
import { itemName, precious, type ItemId } from '../core/items'
import type { Stamp } from '../core/letters'
import { MAX_FRIENDS, stageFor } from '../core/rules'
import { title } from '../core/title'
import type { Creature, GameState } from '../core/types'
import { lang, t, words } from '../i18n'
import CopyField from './CopyField.vue'
import { giftMessage, giftWarning } from './giftReply'
import LetterForm from './LetterForm.vue'
import { EGG_NAMES } from './labels'
import Portrait from './Portrait.vue'
import { iconUrl, itemUrl } from './sprites'
import type { GiftReply } from '../sync'

const props = defineProps<{
  /** Son éclosion reste à voir : elle ne part pas en visite. */
  pending?: (c: Creature) => boolean
  state: GameState
  code: string
  friends: Friend[]
  parcels: Parcel[]
  /** Envoie une créature porter une friandise à cet ami. */
  treat: (code: string) => Promise<GiftReply>
  /** Envoie un exemplaire d'un objet du carton à cet ami. */
  give: (code: string, item: ItemId) => Promise<GiftReply>
  /** Offre un de ses œufs pas encore éclos à cet ami. */
  giveEgg: (code: string, id: number) => Promise<GiftReply>
  /** Un envoi est en cours. */
  giving: boolean
  /** Les créatures libres de porter une lettre. */
  couriers: Creature[]
  /** Envoie la lettre, portée par cette créature. */
  write: (code: string, text: string, stamp: Stamp, courier: number, id: string) => Promise<GiftReply>
  /** « Répondre » sur une lettre qu'on vient de lire : à qui. */
  replyTo?: string
}>()
const emit = defineEmits<{
  act: [action: Action]
  open: [parcel: Parcel]
  visit: [id: number, code: string, minutes: number | null]
}>()

/**
 * Friandises et lettres arrivent toutes seules, portées par une créature. Une lettre
 * dont la porteuse est inconnue ici s'ouvre comme un cadeau.
 */
const gifts = computed(() =>
  props.parcels.filter((p) => p.gift.kind !== 'treat' && !(p.gift.kind === 'letter' && p.gift.courier)),
)
/** L'ami à qui l'on écrit. */
const writing = ref('')
watch(
  () => props.replyTo,
  (code) => code && (writing.value = code),
  { immediate: true },
)
/** Les plus récentes d'abord. */
const letters = computed(() => [...props.state.letters].reverse())
const canReply = (code: string) => props.state.friends.includes(code) && !!nameOf(code)
const day = (at: number) => new Date(at).toLocaleDateString(lang(), { day: 'numeric', month: 'short' })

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
  failed.value = ''
  given.value = ''
}
/** L'envoi de friandise refusé, et pourquoi. */
const failed = ref('')
const sending = ref(false)
async function sendTreat(code: string) {
  failed.value = ''
  sending.value = true
  const reply = await props.treat(code)
  sending.value = false
  if (reply.ok) return
  failed.value =
    reply.reason === 'full'
      ? t(
          'Son carton est déjà plein de friandises à recevoir.',
          'Their box already has treats on the way.',
          'In den Karton sind schon Leckerlis unterwegs.',
        )
      : t('La friandise n’est pas partie.', 'The treat was not sent.', 'Das Leckerli ging nicht raus.')
}
/** L'ami pour qui on choisit l'objet à envoyer. */
const gifting = ref('')
const chosenItem = ref<ItemId | ''>('')
const items = computed(() => Object.keys(props.state.items) as ItemId[])
/** Le résultat du dernier envoi d'objet. */
const given = ref('')
function chooseItem(code: string) {
  gifting.value = code
  chosenItem.value = ''
  sure.value = false
  given.value = ''
}
/** Un dernier exemplaire ou une grande rareté : on confirme. */
const sure = ref(false)
async function sendItem() {
  const item = chosenItem.value
  if (!item || !props.state.items[item]) return
  if (precious(props.state, item) && !sure.value) return void (sure.value = true)
  sure.value = false
  given.value = ''
  const code = gifting.value
  const reply = await props.give(code, item)
  // Entre-temps on est passé à un autre ami : ce résultat ne le concerne pas.
  if (gifting.value !== code) return
  given.value = giftMessage(reply)
  // Parti : on revient à la liste, le choix suivant se refait.
  if (reply.ok) gifting.value = ''
}
/** L'ami pour qui on choisit l'œuf à offrir. */
const egging = ref('')
const eggs = computed(() => giftableEggs(props.state))
const chosenEgg = ref(0)
/** Un œuf ne se rattrape pas : on confirme. */
const confirming = ref(false)
function chooseEgg(code: string) {
  egging.value = code
  chosenEgg.value = 0
  confirming.value = false
  given.value = ''
}
async function sendEgg() {
  if (!eggs.value.some((c) => c.id === chosenEgg.value)) return
  confirming.value = false
  given.value = ''
  const code = egging.value
  const reply = await props.giveEgg(code, chosenEgg.value)
  if (egging.value !== code) return
  given.value = giftMessage(reply, true)
  if (reply.ok) egging.value = ''
}
/** L'ami pour qui on choisit la créature à envoyer. */
const visiting = ref('')
const ownCreatures = computed(() =>
  props.state.creatures.filter((c) => c.shown && !c.outing && !props.pending?.(c)),
)
const picked = ref(0)
const pick = computed(() => ownCreatures.value.find((c) => c.id === picked.value) ?? ownCreatures.value[0])
const minutes = ref<number | ''>('')
const nameShown = (code: string) =>
  nameOf(code)?.name || t('mon ami', 'my friend', 'meinem Freund')
/** Après « für », l'allemand veut un autre cas. */
const nameFor = (code: string) => nameOf(code)?.name || t('mon ami', 'my friend', 'meinen Freund')
function sendCreature() {
  if (!pick.value) return
  const duration = typeof minutes.value === 'number' && minutes.value > 0 ? minutes.value : null
  emit('visit', pick.value.id, visiting.value, duration)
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
  if (gift.kind === 'welcome') return t('un œuf rare', 'a rare egg', 'ein seltenes Ei')
  if (gift.kind === 'letter') return t('une lettre', 'a letter', 'einen Brief')
  return gift.kind === 'egg'
    ? t('un œuf', 'an egg', 'ein Ei')
    : t('une friandise', 'a treat', 'ein Leckerli')
}
</script>

<template>
  <h2>{{ t('Amis', 'Friends', 'Freunde') }}</h2>
  <p v-if="!code" class="note">
    {{
      t(
        "Les amis passent par le serveur : active d'abord la sauvegarde en ligne dans Réglages › Mon compte.",
        'Friends go through the server: first turn on online saving in Settings › My account.',
        'Freunde laufen über den Server: Aktiviere zuerst die Online-Sicherung unter Einstellungen › Mein Konto.',
      )
    }}
  </p>
  <LetterForm
    v-else-if="writing"
    :key="writing"
    :to="nameFor(writing)"
    :couriers="couriers"
    :send="(text, stamp, courier, id) => write(writing, text, stamp, courier, id)"
    :sending="giving"
    @close="writing = ''"
  />
  <template v-else-if="gifting">
    <h3>{{ t(`Objet pour ${nameFor(gifting)}`, `Item for ${nameFor(gifting)}`, `Gegenstand für ${nameFor(gifting)}`) }}</h3>
    <fieldset v-if="items.length" class="destinations">
      <legend>{{ t('Quel objet', 'Which item', 'Welcher Gegenstand') }}</legend>
      <div>
        <label v-for="id in items" :key="id">
          <input v-model="chosenItem" type="radio" name="item" :value="id" @change="sure = false" />
          <img class="thing" :src="itemUrl(id)" alt="" />
          {{ itemName(id) }} × {{ state.items[id] }}
        </label>
      </div>
    </fieldset>
    <p v-else class="note">
      {{
        t(
          'Le carton n’a aucun objet : les sorties en rapportent.',
          'There are no items in the box: outings bring some back.',
          'Im Karton liegt nichts: Ausflüge bringen Sachen mit.',
        )
      }}
    </p>
    <p v-if="sure && chosenItem" class="note">{{ giftWarning(state, chosenItem) }}</p>
    <div class="row">
      <button :disabled="!chosenItem || !state.items[chosenItem] || giving" @click="sendItem">
        {{ sure ? t('Envoyer quand même', 'Send anyway', 'Trotzdem schicken') : t('Envoyer', 'Send', 'Losschicken') }}
      </button>
      <button :disabled="giving" @click="gifting = ''">{{ t('Retour', 'Back', 'Zurück') }}</button>
    </div>
    <p v-if="given" class="note" role="status">{{ given }}</p>
  </template>
  <template v-else-if="egging">
    <h3>{{ t(`Œuf pour ${nameFor(egging)}`, `Egg for ${nameFor(egging)}`, `Ei für ${nameFor(egging)}`) }}</h3>
    <fieldset v-if="eggs.length" class="destinations">
      <legend>{{ t('Quel œuf', 'Which egg', 'Welches Ei') }}</legend>
      <div>
        <label v-for="c in eggs" :key="c.id">
          <input v-model="chosenEgg" type="radio" name="egg" :value="c.id" @change="confirming = false" />
          <Portrait :species="c.species" stage="egg" :variant="c.variant" :shell="c.shell" :egg="c.egg" />
          {{ EGG_NAMES[c.egg] }}
        </label>
      </div>
    </fieldset>
    <p v-else class="note">
      {{
        t(
          'Aucun œuf à offrir : il faut un œuf pas encore éclos, et une autre créature qui reste chez toi.',
          'No egg to give: you need an unhatched egg, and another creature staying with you.',
          'Kein Ei zum Verschenken: Du brauchst ein nicht geschlüpftes Ei und eine weitere Kreatur, die bei dir bleibt.',
        )
      }}
    </p>
    <div class="row">
      <button :disabled="!eggs.some((c) => c.id === chosenEgg) || giving || confirming" @click="confirming = true">
        {{ t('Offrir', 'Give', 'Schenken') }}
      </button>
      <button :disabled="giving" @click="egging = ''">{{ t('Retour', 'Back', 'Zurück') }}</button>
    </div>
    <button v-if="confirming && eggs.some((c) => c.id === chosenEgg)" :disabled="giving" @click="sendEgg">
      {{ t('Confirmer : l’œuf part pour de bon', 'Confirm: the egg leaves for good', 'Bestätigen: Das Ei geht für immer') }}
    </button>
    <p v-if="given" class="note" role="status">{{ given }}</p>
  </template>
  <template v-else-if="visiting">
    <h3>{{ t(`Envoyer chez ${nameShown(visiting)}`, `Send to ${nameShown(visiting)}`, `Zu ${nameShown(visiting)} schicken`) }}</h3>
    <fieldset v-if="ownCreatures.length" class="destinations">
      <legend>{{ t('Quelle créature', 'Which creature', 'Welche Kreatur') }}</legend>
      <div>
        <label v-for="c in ownCreatures" :key="c.id">
          <input type="radio" name="visitor" :checked="c.id === pick?.id" @change="picked = c.id" />
          <Portrait :species="c.species" :stage="stageFor(c.xp)" :variant="c.variant" :shell="c.shell" :egg="c.egg" />
          {{ stageFor(c.xp) === 'egg' ? t('Œuf', 'Egg', 'Ei') : title(c) }}
        </label>
      </div>
    </fieldset>
    <p v-else class="note">
      {{ t('Aucune créature disponible.', 'No creature available.', 'Keine Kreatur verfügbar.') }}
    </p>
    <label>
      {{
        t(
          "Pendant combien de minutes (vide : jusqu'à nouvel ordre)",
          'For how many minutes (empty: until further notice)',
          'Für wie viele Minuten (leer: bis auf Weiteres)',
        )
      }}
      <input v-model.number="minutes" type="number" min="1" max="43200" placeholder="∞" />
    </label>
    <p v-if="nameOf(visiting)?.online === false" class="note">
      {{ t('Absent : elle l’attendra chez lui.', 'Offline: your creature will wait there.', 'Offline: Deine Kreatur wartet dort.') }}
    </p>
    <div class="row">
      <button :disabled="!pick" @click="sendCreature">
        {{ t('Envoyer', 'Send', 'Losschicken') }}
      </button>
      <button @click="visiting = ''">{{ t('Retour', 'Back', 'Zurück') }}</button>
    </div>
  </template>
  <template v-else>
    <template v-if="gifts.length">
      <h3>{{ t('Cadeaux reçus', 'Gifts received', 'Erhaltene Geschenke') }}</h3>
      <div v-for="p in gifts" :key="p.id" class="row">
        <span class="friend">{{
            t(
              `${p.name || 'Un ami'} t’offre ${label(p)}`,
              `${p.name || 'A friend'} gives you ${label(p)}`,
              `${p.name || 'Ein Freund'} schenkt dir ${label(p)}`,
            )
          }}</span>
        <button @click="emit('open', p)">{{ t('Ouvrir', 'Open', 'Öffnen') }}</button>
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
        <template v-if="nameOf(f)">
          <button @click="writing = f">
            {{ t('Écrire une lettre', 'Write a letter', 'Brief schreiben') }}
          </button>
          <button :disabled="sending || giving" @click="sendTreat(f)">
            {{ t('Envoyer une friandise', 'Send a treat', 'Leckerli schicken') }}
          </button>
          <button @click="chooseItem(f)">
            {{ t('Envoyer un objet', 'Send an item', 'Gegenstand schicken') }}
          </button>
          <button @click="chooseEgg(f)">
            {{ t('Offrir un œuf', 'Give an egg', 'Ei schenken') }}
          </button>
          <button @click="visiting = f">
            {{ t('Envoyer ma créature', 'Send my creature', 'Meine Kreatur schicken') }}
          </button>
        </template>
        <button @click="remove(f)">{{ removing === f ? t('Confirmer ?', 'Confirm?', 'Bestätigen?') : t('Retirer', 'Remove', 'Entfernen') }}</button>
      </div>
      <p v-if="options === f && failed" class="note" role="alert">{{ failed }}</p>
      <p v-if="options === f && given" class="note" role="status">{{ given }}</p>
    </template>
    <details v-if="letters.length" class="group">
      <summary>{{ t('Boîte à lettres', 'Mailbox', 'Briefkasten') }} ({{ letters.length }})</summary>
      <div v-for="l in letters" :key="l.id">
        <p class="note">{{ l.name || t('Ami', 'Friend', 'Freund') }} · {{ day(l.at) }}</p>
        <p class="letter-paper">
          <span>{{ l.text }}</span><img class="stamp" :src="iconUrl(`stamp-${l.stamp}`)" alt="" />
        </p>
        <button v-if="canReply(l.from)" @click="writing = l.from">{{ t('Répondre', 'Reply', 'Antworten') }}</button>
      </div>
    </details>
    <button :aria-expanded="adding" @click="adding = !adding">{{ t('Ajouter un ami', 'Add a friend', 'Freund hinzufügen') }}</button>
    <template v-if="adding">
      <p>
        {{
          t(
            'Il faut échanger vos codes : chacun copie le sien, l’envoie à l’autre et colle celui qu’il reçoit. Tant qu’un seul des deux l’a fait, vous n’êtes pas encore amis.',
            'You need to swap codes: each of you copies your own, sends it to the other and pastes the one you get. Until you have both done it, you are not friends yet.',
            'Ihr müsst eure Codes tauschen: Jeder kopiert seinen eigenen, schickt ihn dem anderen und fügt den erhaltenen ein. Erst wenn ihr beide das getan habt, seid ihr befreundet.',
          )
        }}
      </p>
      <CopyField :label="t(&quot;Mon code d'ami, à leur donner&quot;, 'My friend code, to give them', 'Mein Freundescode zum Weitergeben')" :value="code" />
      <label>{{ t("Code d'un ami", 'A friend’s code', 'Code eines Freundes') }} <input v-model="added" autocapitalize="none" autocomplete="off" spellcheck="false" @keyup.enter="add" /></label>
      <button :disabled="!cleanCode(added)" @click="add">{{ t('Ajouter', 'Add', 'Hinzufügen') }}</button>
      <p v-if="refused" class="note" role="alert">{{ REFUSALS[refused] }}</p>
      <p class="note">
        {{
          t(
            "Une fois amis, envoyez-vous des lettres, des friandises, des objets, des œufs et des créatures (bouton « Options »). Ils voient ton pseudo, l'apparence et le nom de tes créatures affichées et si ton appli est ouverte, rien d'autre.",
            'Once you are friends, send each other letters, treats, items, eggs and creatures (“Options” button). They see your nickname, how your shown creatures look, their names and whether your app is open, nothing else.',
            'Sobald ihr befreundet seid, schickt euch Briefe, Leckerlis, Gegenstände, Eier und Kreaturen (Knopf „Optionen“). Die anderen sehen nur deinen Spitznamen, das Aussehen und die Namen deiner angezeigten Kreaturen und ob deine App geöffnet ist.',
          )
        }}
      </p>
    </template>
  </template>
</template>
