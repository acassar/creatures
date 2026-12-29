<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { ACCESSORIES, SOUVENIRS, itemName, type AccessoryId, type ItemId } from '../core/items'
import { PLACES, type Place } from '../core/outings'
import { t } from '../i18n'
import { stageFor } from '../core/rules'
import type { Creature, GameState } from '../core/types'
import { itemUrl } from './sprites'

/** Envoyer la créature en sortie, l'habiller, et voir ce qu'elle a rapporté. */
const props = defineProps<{ state: GameState; creature: Creature }>()
const emit = defineEmits<{
  leave: [place: Place]
  recall: []
  wear: [accessory: AccessoryId | null]
}>()

const places = Object.entries(PLACES) as [Place, (typeof PLACES)[Place]][]
const now = ref(Date.now())
const clock = window.setInterval(() => (now.value = Date.now()), 1000)
onUnmounted(() => window.clearInterval(clock))

const remaining = computed(() => {
  const outing = props.creature.outing
  if (!outing) return ''
  // L'horloge locale a jusqu'à une seconde de retard sur le départ.
  const left = Math.min(outing.until - now.value, PLACES[outing.place].hours * 3_600_000)
  const minutes = Math.max(1, Math.ceil(left / 60_000))
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`
})
const owned = computed(() =>
  (Object.keys(ACCESSORIES) as AccessoryId[]).filter(
    (a) => props.state.items[a] || props.creature.wearing === a,
  ),
)
const bag = computed(() =>
  (Object.keys({ ...ACCESSORIES, ...SOUVENIRS }) as ItemId[]).flatMap((id) => {
    const count = props.state.items[id]
    return count ? [{ id, count }] : []
  }),
)
</script>

<template>
  <template v-if="stageFor(creature.xp) !== 'egg'">
    <h3>{{ t('Sortie', 'Outing', 'Ausflug') }}</h3>
    <template v-if="creature.outing">
      <p class="note">
        {{
          t(
            `Partie ${PLACES[creature.outing.place].where}, retour dans ${remaining}.`,
            `Out ${PLACES[creature.outing.place].where}, back in ${remaining}.`,
            `Unterwegs ${PLACES[creature.outing.place].where}, zurück in ${remaining}.`,
          )
        }}
      </p>
      <div class="row">
        <button @click="emit('recall')">
          {{ t('La rappeler (les mains vides)', 'Call back (empty-handed)', 'Zurückrufen (mit leeren Händen)') }}
        </button>
      </div>
    </template>
    <template v-else>
      <p class="note">
        {{
          t(
            'Elle revient avec un souvenir, parfois un accessoire.',
            'It comes back with a souvenir, sometimes an accessory.',
            'Sie kommt mit einem Andenken zurück, manchmal mit einem Accessoire.',
          )
        }}
      </p>
      <div class="care">
        <button v-for="[id, p] in places" :key="id" @click="emit('leave', id)">
          {{ p.name }}<small>{{ p.hours }} h</small>
        </button>
      </div>
    </template>
    <label v-if="owned.length">
      {{ t('Accessoire porté', 'Accessory worn', 'Getragenes Accessoire') }}
      <select
        :value="creature.wearing ?? ''"
        @change="
          emit('wear', (($event.target as HTMLSelectElement).value || null) as AccessoryId | null)
        "
      >
        <option value="">{{ t('Aucun', 'None', 'Keines') }}</option>
        <option v-for="a in owned" :key="a" :value="a">{{ ACCESSORIES[a].name }}</option>
      </select>
    </label>
  </template>
  <template v-if="bag.length">
    <h3>{{ t('Trouvailles', 'Finds', 'Fundstücke') }}</h3>
    <ul class="bag">
      <li v-for="i in bag" :key="i.id">
        <img :src="itemUrl(i.id)" alt="" />{{ itemName(i.id)
        }}<template v-if="i.count > 1"> × {{ i.count }}</template>
      </li>
    </ul>
  </template>
</template>
