<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { mood } from '../core/game'
import { t } from '../i18n'
import { PLACES } from '../core/outings'
import { MAX_NAME, STAGES as ORDER, STAGE_XP, stageFor, visibleAptitudes } from '../core/rules'
import { SPECIES } from '../core/species'
import { fixedName, givenName, title } from '../core/title'
import type { Creature, Need } from '../core/types'
import { APTITUDES, MOODS, STAGES, VARIANTS } from './labels'
import Portrait from './Portrait.vue'
import { iconUrl } from './sprites'

const props = defineProps<{
  creature: Creature
  away: boolean
  paused: boolean
  /** Partie sans PC, sur le téléphone. */
  solo: boolean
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
    return props.solo
      ? t("L'œuf éclot bientôt, reste avec lui", 'The egg hatches soon, stay with it', 'Das Ei schlüpft bald, bleib bei ihm')
      : t("L'œuf éclot avec ton activité", 'The egg hatches as you stay active', 'Das Ei schlüpft durch deine Aktivität')
  }
  return MOODS[mood(props.creature, props.away)]
})
const xp = computed(() => Math.floor(props.creature.xp))
const percent = (value: number, max = 100) => `${Math.min(100, Math.max(0, (value / max) * 100))}%`
const gauges = computed(() => [
  { label: t('Satiété', 'Fullness', 'Sättigung'), value: props.creature.gauges.hunger },
  { label: t('Amusement', 'Fun', 'Spaß'), value: props.creature.gauges.play },
])
</script>

<template>
  <div class="hero" :class="stage !== 'egg' && `rarity-${creature.variant}`">
    <div class="frame">
      <Portrait :species="creature.species" :stage="stage" :variant="creature.variant" :shell="creature.shell" />
    </div>
    <div>
      <h2>{{ title(creature) }}</h2>
      <p v-if="stage !== 'egg'" class="chips">
        <span v-if="givenName(creature)" class="chip">{{ SPECIES[creature.species].name }}</span>
        <span class="chip">{{ STAGES[stage] }}</span>
        <span class="chip tint">{{ t('Variante', 'Variant', 'Variante') }} {{ VARIANTS[creature.variant] }}</span>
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
  <details v-if="solo">
    <summary>{{ t("Comment gagner de l'XP ?", 'How to earn XP?', 'Wie bekommt man XP?') }}</summary>
    <p class="note">
    {{
      t(
        'Passe la voir : 60 XP toutes les 2 heures, plus 1 XP par minute passée avec elle (240 par jour au plus), et 10 XP quand tu réponds à une demande.',
        'Drop by: 60 XP every 2 hours, plus 1 XP per minute spent together (240 a day at most), and 10 XP when you answer a request.',
        'Schau vorbei: 60 XP alle 2 Stunden, dazu 1 XP pro gemeinsamer Minute (höchstens 240 am Tag) und 10 XP, wenn du auf eine Bitte reagierst.',
      )
    }}
    </p>
  </details>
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
      <button @click="emit('care', 'play')">
        <img :src="iconUrl('ball')" alt="" />{{ t('Lancer la balle', 'Throw the ball', 'Ball werfen') }}
      </button>
      <button @click="emit('pet')"><img :src="iconUrl('heart')" alt="" />{{ t('Caresser', 'Pet', 'Streicheln') }}</button>
    </div>
  </template>
</template>
