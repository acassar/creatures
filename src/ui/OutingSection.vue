<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { ACCESSORIES, SLOTS, type AccessoryId, type Slot } from '../core/items'
import { outAlready, PLACES, type Place } from '../core/outings'
import { title } from '../core/title'
import { t } from '../i18n'
import { itemTier, SLOT_NAMES } from './labels'
import { OUTING_XP, stageFor } from '../core/rules'
import type { Creature, GameState } from '../core/types'

/** Envoyer la créature en sortie et l'habiller ; ses trouvailles vont au carton. */
const props = defineProps<{ state: GameState; creature: Creature }>()
const emit = defineEmits<{
  leave: [place: Place]
  recall: []
  wear: [accessory: AccessoryId | null, slot: Slot]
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
/** Une autre créature dehors : celle-ci attend son retour. */
const other = computed(() => (props.creature.outing ? undefined : outAlready(props.state)))
/** Par emplacement, ce qu'elle peut y porter ; ceux où l'on n'a rien sont cachés. */
const wardrobe = computed(() =>
  SLOTS.map((slot) => ({
    slot,
    owned: (Object.keys(ACCESSORIES) as AccessoryId[]).filter(
      (a) => ACCESSORIES[a].slot === slot && (props.state.items[a] || props.creature.outfit[slot] === a),
    ),
  })).filter((w) => w.owned.length),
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
    <p v-else-if="other" class="note">
      {{
        t(
          `Une seule sortie à la fois : ${title(other)} est déjà dehors.`,
          `One outing at a time: ${title(other)} is already out.`,
          `Nur ein Ausflug auf einmal: ${title(other)} ist schon unterwegs.`,
        )
      }}
    </p>
    <template v-else>
      <p class="note">
        {{
          t(
            'Elle revient avec un souvenir, parfois un cosmétique, très rarement un œuf.',
            'It comes back with a souvenir, sometimes a cosmetic, very rarely an egg.',
            'Sie kommt mit einem Andenken zurück, manchmal mit einem Kosmetik, ganz selten mit einem Ei.',
          )
        }}
      </p>
      <div class="care">
        <button v-for="[id, p] in places" :key="id" @click="emit('leave', id)">
          {{ p.name }}<small>{{ p.hours }} h · {{ OUTING_XP[id] }} XP</small>
        </button>
        <!-- D'autres lieux se préparent : rien à toucher encore. -->
        <button disabled>?<small>{{ t('Bientôt', 'Soon', 'Bald') }}</small></button>
      </div>
    </template>
    <label v-for="w in wardrobe" :key="w.slot">
      {{ SLOT_NAMES[w.slot] }}
      <select
        :value="creature.outfit[w.slot] ?? ''"
        @change="
          emit('wear', (($event.target as HTMLSelectElement).value || null) as AccessoryId | null, w.slot)
        "
      >
        <option value="">{{ t('Rien', 'Nothing', 'Nichts') }}</option>
        <option v-for="a in w.owned" :key="a" :value="a">{{ ACCESSORIES[a].name }} · {{ itemTier(a) }}</option>
      </select>
    </label>
  </template>
</template>
