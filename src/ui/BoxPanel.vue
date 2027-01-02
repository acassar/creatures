<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Friend } from '../core/friends'
import { pulls, type Sample, type ToyId } from '../core/toy'
import { fusable } from '../core/fusion'
import {
  isAccessory,
  itemName,
  itemRarity,
  precious,
  type AccessoryId,
  type ItemId,
  type ObjectId,
} from '../core/items'
import { FUSION_COUNT } from '../core/rules'
import { stageFor } from '../core/rules'
import { title } from '../core/title'
import type { Creature, GameState } from '../core/types'
import { t } from '../i18n'
import type { GiftReply } from '../sync'
import Fusion from './Fusion.vue'
import { giftMessage, giftWarning } from './giftReply'
import { itemTier } from './labels'
import { iconUrl, itemUrl } from './sprites'

/** Les trouvailles des sorties, rangées dans le carton. */
const props = defineProps<{
  state: GameState
  friends: Friend[]
  /** Envoie un exemplaire de l'objet à cet ami. */
  give: (code: string, item: ItemId) => Promise<GiftReply>
  /** Un envoi est en cours. */
  sending: boolean
  /** L'objet d'un envoi resté sans réponse. */
  held: ItemId | null
}>()
const emit = defineEmits<{
  wear: [id: number, accessory: AccessoryId]
  fuse: [item: ObjectId]
  /** L'objet est tiré hors de la liste : il suit le pointeur et se lance. */
  toss: [item: ToyId, e: PointerEvent, from: Sample]
}>()

/** Celles qui peuvent venir se servir. */
const takers = computed(() =>
  props.state.creatures.filter((c) => c.shown && !c.outing && stageFor(c.xp) !== 'egg'),
)
const chosen = ref(0)
const taker = computed<Creature | undefined>(
  () => takers.value.find((c) => c.id === chosen.value) ?? takers.value[0],
)
/** La fusion demandée d'ici, puis son animation : la liste attend qu'elle surgisse. */
// Sans réponse du meneur, la demande expire : une fusion faite ailleurs ne s'anime pas ici.
const ASK_MS = 10_000
let asked: { item: ObjectId; until: number } | null = null
const show = ref<{ from: ObjectId; to: ItemId; at: number; revealed: boolean } | null>(null)
function fuse(item: ObjectId) {
  asked = { item, until: Date.now() + ASK_MS }
  emit('fuse', item)
}
watch(
  () => props.state.fused?.at,
  (at) => {
    const from = asked && Date.now() < asked.until ? asked.item : null
    asked = null
    if (!at || !from || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    show.value = { from, to: props.state.fused!.item, at, revealed: false }
  },
)
const items = computed(() => {
  const hidden = show.value?.revealed === false ? show.value.to : null
  return (Object.entries(props.state.items) as [ItemId, number][])
    .map(([id, count]) => ({ id, count: id === hidden ? count - 1 : count }))
    .filter((i) => i.count > 0)
})

/** L'objet touché : la liste des amis à qui l'envoyer se déplie dessous. */
const open = ref<ItemId | null>(null)
/** Les amis des deux côtés, les seuls à pouvoir recevoir. */
const receivers = computed(() => props.friends.filter((f) => props.state.friends.includes(f.code)))
const result = ref('')
/** Un geste qui a lancé l'objet n'est pas un toucher. */
let tossed = false
function down(id: ToyId, e: PointerEvent) {
  tossed = false
  if (e.button !== 0) return
  const from = { x: e.clientX, y: e.clientY, at: performance.now() }
  const move = (to: PointerEvent) => {
    if (to.pointerId !== e.pointerId) return
    const dx = to.clientX - e.clientX
    const dy = to.clientY - e.clientY
    if (Math.hypot(dx, dy) < 8) return
    stop()
    if (!pulls(dx, dy, e.pointerType)) return
    tossed = true
    emit('toss', id, to, from)
  }
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}
function toggle(id: ItemId) {
  if (tossed) return void (tossed = false)
  open.value = open.value === id ? null : id
  result.value = ''
  confirming.value = ''
}
/** L'ami choisi pour un don à confirmer. */
const confirming = ref('')
/** La trouvaille de la dernière fusion faite depuis ce carton. */
// L'heure de la fusion est celle du meneur : on la compare à elle-même, pas à la nôtre.
const before = props.state.fused?.at
const fused = computed(() => (props.state.fused?.at !== before ? (props.state.fused?.item ?? null) : null))
async function send(code: string, id: ItemId) {
  if (precious(props.state, id) && confirming.value !== code) return void (confirming.value = code)
  confirming.value = ''
  result.value = ''
  const reply = await props.give(code, id)
  result.value = giftMessage(reply)
  if (reply.ok) open.value = null
}
</script>

<template>
  <div class="row">
    <button class="pick" @pointerdown="down('ball', $event)">
      <img class="thing" :src="iconUrl('ball')" alt="" draggable="false" />
      <span>{{ t('Balle', 'Ball', 'Ball') }}</span>
    </button>
  </div>
  <p class="note">
    {{
      t(
        'Tire la balle ou un objet de côté, hors du carton, pour le lancer : jouer les amuse, surtout si tu changes de jouet.',
        'Drag the ball or an item sideways out of the box to throw it: playing cheers them up, all the more if you switch toys.',
        'Zieh den Ball oder einen Gegenstand seitlich aus dem Karton und wirf ihn: Spielen macht Spaß, erst recht mit wechselndem Spielzeug.',
      )
    }}
  </p>
  <p v-if="state.treats.length" class="note">
    {{
      t(
        'Une friandise attend qu’une créature soit là et libre pour la manger.',
        'A treat is waiting for a creature to be here and free to eat it.',
        'Ein Leckerli wartet, bis eine Kreatur da ist und Zeit hat, es zu essen.',
      )
    }}
  </p>
  <p v-else-if="!items.length" class="note">
    {{
      t(
        'Les trouvailles des sorties et les friandises des amis arrivent aussi ici.',
        'Finds from outings and treats from friends end up here too.',
        'Fundstücke von Ausflügen und Leckerlis von Freunden landen auch hier.',
      )
    }}
  </p>
  <p v-if="items.length" class="note">
    {{
      t(
        `${FUSION_COUNT} objets identiques se fusionnent en une trouvaille plus rare.`,
        `${FUSION_COUNT} identical items fuse into a rarer find.`,
        `${FUSION_COUNT} gleiche Gegenstände verschmelzen zu einem selteneren Fund.`,
      )
    }}
  </p>
  <Fusion
    v-if="show"
    :key="show.at"
    :from="show.from"
    :to="show.to"
    @reveal="show.revealed = true"
    @done="show = null"
  />
  <p v-if="fused && show?.revealed !== false" class="brought" role="status">
    <img :src="itemUrl(fused)" alt="" />
    <span>
      {{
        t(
          `La fusion a donné : ${itemName(fused)} (${itemTier(fused)}).`,
          `The fusion gave: ${itemName(fused)} (${itemTier(fused)}).`,
          `Die Verschmelzung ergab: ${itemName(fused)} (${itemTier(fused)}).`,
        )
      }}
    </span>
  </p>
  <label v-if="takers.length > 1">
    {{ t('Qui se sert', 'Who takes it', 'Wer bedient sich') }}
    <select :value="taker?.id" @change="chosen = Number(($event.target as HTMLSelectElement).value)">
      <option v-for="c in takers" :key="c.id" :value="c.id">{{ title(c) }}</option>
    </select>
  </label>
  <template v-for="i in items" :key="i.id">
    <div class="row">
      <button class="pick" :aria-expanded="open === i.id" @pointerdown="down(i.id, $event)" @click="toggle(i.id)">
        <img class="thing" :src="itemUrl(i.id)" alt="" draggable="false" />
        <span>
          {{ itemName(i.id) }}<template v-if="i.count > 1"> × {{ i.count }}</template>
          <small :class="['tier', `rarity-${itemRarity(i.id)}`]">{{ itemTier(i.id) }}</small>
        </span>
      </button>
      <button v-if="fusable(state, i.id, held)" :disabled="sending || !!show" @click="fuse(i.id as ObjectId)">
        {{ t(`Fusionner ${FUSION_COUNT}`, `Fuse ${FUSION_COUNT}`, `${FUSION_COUNT} verschmelzen`) }}
      </button>
      <button v-if="isAccessory(i.id)" :disabled="!taker || sending" @click="emit('wear', taker!.id, i.id)">
        {{ t('Mettre', 'Wear', 'Anziehen') }}
      </button>
    </div>
    <div v-if="open === i.id" class="row actions">
      <span v-if="receivers.length" class="note">{{ t('Envoyer à', 'Send to', 'Schicken an') }}</span>
      <p v-else-if="state.friends.length" class="note">
        {{
          t(
            'Aucun ami ne peut le recevoir pour l’instant (ajout en attente, ou serveur injoignable).',
            'No friend can receive it right now (request pending, or server unreachable).',
            'Gerade kann es kein Freund bekommen (Anfrage offen oder Server nicht erreichbar).',
          )
        }}
      </p>
      <p v-else class="note">
        {{
          t(
            'Ajoute un ami (menu général, onglet Amis) pour lui envoyer cet objet.',
            'Add a friend (main menu, Friends tab) to send them this item.',
            'Füge einen Freund hinzu (Hauptmenü, Tab „Freunde“), um ihm das zu schicken.',
          )
        }}
      </p>
      <button v-for="f in receivers" :key="f.code" :disabled="sending" @click="send(f.code, i.id)">
        {{ f.name || t('Ami sans pseudo', 'Friend without a nickname', 'Freund ohne Spitznamen') }}
      </button>
      <template v-if="confirming">
        <p class="note">{{ giftWarning(state, i.id) }}</p>
        <button :disabled="sending" @click="send(confirming, i.id)">
          {{ t('Envoyer quand même', 'Send anyway', 'Trotzdem schicken') }}
        </button>
        <button @click="confirming = ''">{{ t('Garder', 'Keep it', 'Behalten') }}</button>
      </template>
    </div>
  </template>
  <p v-if="result" class="note" role="status">{{ result }}</p>
</template>
