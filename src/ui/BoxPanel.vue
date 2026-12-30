<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Friend } from '../core/friends'
import { isAccessory, itemName, type AccessoryId, type ItemId } from '../core/items'
import { stageFor } from '../core/rules'
import { title } from '../core/title'
import type { Creature, GameState } from '../core/types'
import { t } from '../i18n'
import type { GiftReply } from '../sync'
import { giftMessage } from './giftReply'
import { itemUrl } from './sprites'

/** Les trouvailles des sorties, rangées dans le carton. */
const props = defineProps<{
  state: GameState
  friends: Friend[]
  /** Envoie un exemplaire de l'objet à cet ami. */
  give: (code: string, item: ItemId) => Promise<GiftReply>
  /** Un envoi est en cours. */
  sending: boolean
}>()
const emit = defineEmits<{
  wear: [id: number, accessory: AccessoryId]
}>()

/** Celles qui peuvent venir se servir. */
const takers = computed(() =>
  props.state.creatures.filter((c) => c.shown && !c.outing && stageFor(c.xp) !== 'egg'),
)
const chosen = ref(0)
const taker = computed<Creature | undefined>(
  () => takers.value.find((c) => c.id === chosen.value) ?? takers.value[0],
)
const items = computed(() =>
  (Object.entries(props.state.items) as [ItemId, number][]).map(([id, count]) => ({ id, count })),
)

/** L'objet touché : la liste des amis à qui l'envoyer se déplie dessous. */
const open = ref<ItemId | null>(null)
/** Les amis des deux côtés, les seuls à pouvoir recevoir. */
const receivers = computed(() => props.friends.filter((f) => props.state.friends.includes(f.code)))
const result = ref('')
function toggle(id: ItemId) {
  open.value = open.value === id ? null : id
  result.value = ''
}
async function send(code: string, id: ItemId) {
  result.value = ''
  const reply = await props.give(code, id)
  result.value = giftMessage(reply)
  if (reply.ok) open.value = null
}
</script>

<template>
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
        'Le carton est vide. Les trouvailles des sorties et les friandises des amis arrivent ici.',
        'The box is empty. Finds from outings and treats from friends end up here.',
        'Der Karton ist leer. Fundstücke von Ausflügen und Leckerlis von Freunden landen hier.',
      )
    }}
  </p>
  <label v-if="takers.length > 1">
    {{ t('Qui se sert', 'Who takes it', 'Wer bedient sich') }}
    <select :value="taker?.id" @change="chosen = Number(($event.target as HTMLSelectElement).value)">
      <option v-for="c in takers" :key="c.id" :value="c.id">{{ title(c) }}</option>
    </select>
  </label>
  <template v-for="i in items" :key="i.id">
    <div class="row">
      <button class="pick" :aria-expanded="open === i.id" @click="toggle(i.id)">
        <img class="thing" :src="itemUrl(i.id)" alt="" />
        <span>{{ itemName(i.id) }}<template v-if="i.count > 1"> × {{ i.count }}</template></span>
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
            'Ajoute un ami (touche une créature, onglet Amis) pour lui envoyer cet objet.',
            'Add a friend (tap a creature, Friends tab) to send them this item.',
            'Füge einen Freund hinzu (Kreatur antippen, Tab „Freunde“), um ihm das zu schicken.',
          )
        }}
      </p>
      <button v-for="f in receivers" :key="f.code" :disabled="sending" @click="send(f.code, i.id)">
        {{ f.name || t('Ami sans pseudo', 'Friend without a nickname', 'Freund ohne Spitznamen') }}
      </button>
    </div>
  </template>
  <p v-if="result" class="note" role="status">{{ result }}</p>
</template>
