<script setup lang="ts">
import { computed, ref } from 'vue'
import { t } from '../i18n'
import type { Travel } from '../useTravel'

const props = defineProps<{ travel: Travel; id: number }>()

const status = computed(() => props.travel.status(props.id))
const chosen = ref('')
const to = computed(
  () => chosen.value || (props.travel.targets.value.find((d) => !d.absent)?.to ?? props.travel.targets.value[0]?.to ?? ''),
)
/** Chez un ami absent, rien ne part. */
const absent = computed(() => !!props.travel.targets.value.find((d) => d.to === to.value)?.absent)
const minutes = ref<number | ''>('')
function send() {
  if (absent.value) return
  const duration = typeof minutes.value === 'number' && minutes.value > 0 ? minutes.value : null
  props.travel.send(props.id, to.value, duration)
}
</script>

<template>
  <template v-if="travel.targets.value.length || status.order || status.away">
    <h3>{{ t('Voyage', 'Travel', 'Reisen') }}</h3>
    <p class="note">
      {{ status.place }}<template v-if="status.order">
        · {{ t('ordre :', 'order:', 'Befehl:') }} {{ status.order }},
        {{
          status.minutes === null
            ? t("jusqu'à nouvel ordre", 'until further notice', 'bis auf Weiteres')
            : t(`encore ${status.minutes} min`, `${status.minutes} min left`, `noch ${status.minutes} Min.`)
        }}
      </template>
    </p>
    <label v-if="travel.targets.value.length">
      {{ t('Envoyer vers', 'Send to', 'Ziel') }}
      <select :value="to" @change="chosen = ($event.target as HTMLSelectElement).value">
        <option v-for="d in travel.targets.value" :key="d.to" :value="d.to" :disabled="d.absent">{{ d.label }}</option>
      </select>
    </label>
    <label v-if="travel.targets.value.length">
      {{
        t(
          "Pendant combien de minutes (vide : jusqu'à nouvel ordre)",
          'For how many minutes (empty: until further notice)',
          'Für wie viele Minuten (leer: bis auf Weiteres)',
        )
      }}
      <input v-model.number="minutes" type="number" min="1" max="43200" placeholder="∞" />
    </label>
    <div class="row">
      <button v-if="travel.targets.value.length" :disabled="absent" @click="send">{{ t('Envoyer', 'Send', 'Losschicken') }}</button>
      <button v-if="status.order || status.away" @click="travel.recall(id)">
        {{ t('Rappeler ici', 'Call back here', 'Hierher rufen') }}
      </button>
    </div>
  </template>
</template>
