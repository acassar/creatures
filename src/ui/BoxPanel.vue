<script setup lang="ts">
import { computed, ref } from 'vue'
import { isAccessory, itemName, type AccessoryId, type ItemId } from '../core/items'
import { stageFor } from '../core/rules'
import { title } from '../core/title'
import type { Creature, GameState } from '../core/types'
import { t } from '../i18n'
import { itemUrl } from './sprites'

/** Les trouvailles des sorties, rangées dans le carton. */
const props = defineProps<{ state: GameState }>()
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
  <div v-for="i in items" :key="i.id" class="row">
    <img class="thing" :src="itemUrl(i.id)" alt="" />
    <span class="friend">{{ itemName(i.id) }}<template v-if="i.count > 1"> × {{ i.count }}</template></span>
    <button v-if="isAccessory(i.id)" :disabled="!taker" @click="emit('wear', taker!.id, i.id)">
      {{ t('Mettre', 'Wear', 'Anziehen') }}
    </button>
  </div>
</template>
