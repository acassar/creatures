<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Travel } from '../useTravel'

const props = defineProps<{ travel: Travel; id: number }>()

const status = computed(() => props.travel.status(props.id))
const chosen = ref('')
const to = computed(() => chosen.value || (props.travel.targets.value[0]?.to ?? ''))
const minutes = ref<number | ''>('')
function send() {
  const duration = typeof minutes.value === 'number' && minutes.value > 0 ? minutes.value : null
  props.travel.send(props.id, to.value, duration)
}
</script>

<template>
  <template v-if="travel.targets.value.length || status.order || status.away">
    <h3>Voyage</h3>
    <p class="note">
      {{ status.place }}<template v-if="status.order">
        · ordre : {{ status.order }},
        {{ status.minutes === null ? "jusqu'à nouvel ordre" : `encore ${status.minutes} min` }}
      </template>
    </p>
    <label v-if="travel.targets.value.length">
      Envoyer vers
      <select :value="to" @change="chosen = ($event.target as HTMLSelectElement).value">
        <option v-for="t in travel.targets.value" :key="t.to" :value="t.to">{{ t.label }}</option>
      </select>
    </label>
    <label v-if="travel.targets.value.length">
      Pendant combien de minutes (vide : jusqu'à nouvel ordre)
      <input v-model.number="minutes" type="number" min="1" max="43200" placeholder="∞" />
    </label>
    <div class="row">
      <button v-if="travel.targets.value.length" @click="send">Envoyer</button>
      <button v-if="status.order || status.away" @click="travel.recall(id)">Rappeler ici</button>
    </div>
  </template>
</template>
