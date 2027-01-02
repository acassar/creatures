<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dayFor, localDate, mood } from '../core/game'
import { t } from '../i18n'
import { PLACES } from '../core/outings'
import {
  DAILY_BONUS_XP,
  MAX_NAME,
  STAGES as ORDER,
  STAGE_XP,
  stageFor,
  visibleAptitudes,
} from '../core/rules'
import { SPECIES } from '../core/species'
import { fixedName, givenName, title } from '../core/title'
import type { Creature, GameState, Need } from '../core/types'
import { APTITUDES, EGG_NAMES, MOODS, STAGES, colorLabel } from './labels'
import DayXp from './DayXp.vue'
import Portrait from './Portrait.vue'
import { iconUrl } from './sprites'

const props = defineProps<{
  creature: Creature
  away: boolean
  paused: boolean
  /** La partie, pour les gains du jour. */
  state: GameState
}>()
const emit = defineEmits<{ care: [need: Need]; pet: []; rename: [id: number, nickname: string] }>()

// Un brouillon local, comme le pseudo : lié à la partie, le champ serait réécrit
// pendant qu'on tape.
const draft = ref(props.creature.nickname)
watch(
  () => props.creature.nickname,
  (next) => (draft.value = next),
)
function commit() {
  emit('rename', props.creature.id, draft.value)
  // Le nom est nettoyé : des espaces seuls ne changent rien, le champ doit le montrer.
  draft.value = props.creature.nickname
}

const stage = computed(() => stageFor(props.creature.xp))
const next = computed(() => ORDER[ORDER.indexOf(stage.value) + 1])
const goal = computed(() => (next.value ? STAGE_XP[next.value] : null))
const aptitudes = computed(() => visibleAptitudes(props.creature).map((a) => APTITUDES[a]))
const status = computed(() => {
  if (props.paused) return t('Détection en pause', 'Detection paused', 'Erkennung pausiert')
  if (props.creature.outing) {
    const { where } = PLACES[props.creature.outing.place]
    return t(`En sortie ${where}`, `Out ${where}`, `Unterwegs ${where}`)
  }
  if (stage.value === 'egg') {
    return t(
      "L'œuf éclot tout seul, dans l'heure",
      'The egg hatches on its own within an hour',
      'Das Ei schlüpft von selbst, innerhalb einer Stunde',
    )
  }
  return MOODS[mood(props.creature, props.away, Date.now())]
})
const xp = computed(() => Math.floor(props.creature.xp))
const earned = computed(() => {
  const { care, outings, friends } = dayFor(props.state, localDate(new Date())).xp
  return care + outings + friends
})
const percent = (value: number, max = 100) => `${Math.min(100, Math.max(0, (value / max) * 100))}%`
const gauges = computed(() => [
  { label: t('Satiété', 'Fullness', 'Sättigung'), value: props.creature.gauges.hunger },
  { label: t('Amusement', 'Fun', 'Spaß'), value: props.creature.gauges.play },
])
</script>

<template>
  <div class="hero" :class="`rarity-${stage === 'egg' ? creature.egg : creature.variant}`">
    <div class="frame">
      <Portrait :species="creature.species" :stage="stage" :variant="creature.variant" :shell="creature.shell" :egg="creature.egg" />
    </div>
    <div>
      <h2>{{ title(creature) }}</h2>
      <p v-if="stage === 'egg'" class="chips">
        <span class="chip tint">{{ EGG_NAMES[creature.egg] }}</span>
      </p>
      <p v-else class="chips">
        <span v-if="givenName(creature)" class="chip">{{ SPECIES[creature.species].name }}</span>
        <span class="chip">{{ STAGES[stage] }}</span>
        <span class="chip tint">{{ colorLabel(creature.species, creature.variant) }}</span>
        <span v-for="a in aptitudes" :key="a" class="chip">{{ a }}</span>
      </p>
      <p class="status">{{ status }}</p>
    </div>
  </div>

  <label v-if="!fixedName(creature)">
    {{ t('Son nom', 'Name', 'Name') }}
    <input
      v-model="draft"
      :maxlength="MAX_NAME"
      :placeholder="stage === 'egg' ? t('Pas encore de nom', 'No name yet', 'Noch kein Name') : SPECIES[creature.species].name"
      @change="commit"
    />
  </label>

  <div class="gauge xp">
    <span>XP</span>
    <span>{{ xp }}<template v-if="goal"> / {{ goal }}</template></span>
    <div
      v-if="goal"
      class="track"
      role="meter"
      aria-label="XP"
      :aria-valuenow="xp"
      :aria-valuemax="goal"
    >
      <i :style="{ width: percent(creature.xp, goal) }" />
    </div>
  </div>
  <template v-if="stage !== 'egg'">
    <div v-for="g in gauges" :key="g.label" class="gauge" :class="{ low: g.value < 30 }">
      <span>{{ g.label }}</span>
      <span>{{ Math.round(g.value) }} %</span>
      <div
        class="track"
        role="meter"
        :aria-label="g.label"
        :aria-valuenow="Math.round(g.value)"
        aria-valuemax="100"
      >
        <i :style="{ width: percent(g.value) }" />
      </div>
    </div>
    <div v-if="!creature.outing" class="care">
      <button @click="emit('care', 'hunger')"><img :src="iconUrl('apple')" alt="" />{{ t('Nourrir', 'Feed', 'Füttern') }}</button>
      <button @click="emit('pet')"><img :src="iconUrl('heart')" alt="" />{{ t('Caresser', 'Pet', 'Streicheln') }}</button>
    </div>
    <p v-if="!creature.outing" class="note">
      {{
        t(
          'Pour l’amuser, lance la balle ou un objet du carton.',
          'To cheer it up, throw the ball or an item from the box.',
          'Wirf zum Spielen den Ball oder einen Gegenstand aus dem Karton.',
        )
      }}
    </p>
  </template>
  <details class="day">
    <summary>
      {{ t('Gains du jour', 'Today’s XP', 'XP heute') }} : {{ earned }} / {{ DAILY_BONUS_XP }} XP
      <span v-if="earned >= DAILY_BONUS_XP">✓</span>
    </summary>
    <DayXp :state="state" />
  </details>
  <div class="track day" aria-hidden="true">
    <i :style="{ width: percent(earned, DAILY_BONUS_XP) }" />
  </div>
</template>
