<script setup lang="ts">
import { computed, ref } from 'vue'
import { t } from '../i18n'
import type { Travel } from '../useTravel'

const props = defineProps<{ travel: Travel; id: number }>()

const status = computed(() => props.travel.status(props.id))
const chosen = ref('')
/** Le choix tant qu'il est proposé, sinon la première destination présente. */
const to = computed(() => {
  const all = props.travel.targets.value
  return (all.find((d) => d.to === chosen.value) ?? all.find((d) => !d.absent) ?? all[0])?.to ?? ''
})
/** Chez un ami absent, elle part quand même et l'attend. */
const absent = computed(() => !!props.travel.targets.value.find((d) => d.to === to.value)?.absent)
const minutes = ref<number | ''>('')
function send() {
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
    <!-- Pas de <select> : sa liste, dessinée hors de la page, est coupée quand elle est longue. -->
    <fieldset v-if="travel.targets.value.length" class="destinations">
      <legend>{{ t('Envoyer vers', 'Send to', 'Ziel') }}</legend>
      <div>
        <label v-for="d in travel.targets.value" :key="d.to">
          <input
            type="radio"
            :name="`destination-${id}`"
            :value="d.to"
            :checked="d.to === to"
            @change="chosen = d.to"
          />
          {{ d.label }}
        </label>
      </div>
    </fieldset>
    <p v-if="absent" class="note">
      {{ t('Absent : elle l’attendra chez lui.', 'Offline: your creature will wait there.', 'Offline: Deine Kreatur wartet dort.') }}
    </p>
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
      <button v-if="travel.targets.value.length" @click="send">{{ t('Envoyer', 'Send', 'Losschicken') }}</button>
      <button v-if="status.order || status.away" @click="travel.recall(id)">
        {{ t('Rappeler ici', 'Call back here', 'Hierher rufen') }}
      </button>
    </div>
  </template>
</template>
