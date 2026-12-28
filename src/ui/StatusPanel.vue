<script setup lang="ts">
import { computed } from 'vue'
import { mood } from '../core/game'
import { STAGES as ORDER, STAGE_XP, stageFor, visibleAptitudes } from '../core/rules'
import { SPECIES } from '../core/species'
import type { Creature, Need } from '../core/types'
import { APTITUDES, MOODS, STAGES, VARIANTS } from './labels'

const props = defineProps<{ creature: Creature; away: boolean; paused: boolean }>()
const emit = defineEmits<{ care: [need: Need]; pet: [] }>()

const stage = computed(() => stageFor(props.creature.xp))
const next = computed(() => ORDER[ORDER.indexOf(stage.value) + 1])
const goal = computed(() => (next.value ? STAGE_XP[next.value] : null))
const aptitudes = computed(() => visibleAptitudes(props.creature).map((a) => APTITUDES[a]))
</script>

<template>
  <h2 v-if="stage === 'egg'">Un œuf mystérieux</h2>
  <h2 v-else>
    {{ SPECIES[creature.species].name }} · {{ STAGES[stage] }}
    <small>· variante {{ VARIANTS[creature.variant] }}</small>
  </h2>
  <p v-if="paused">Détection en pause.</p>
  <p v-else-if="stage === 'egg'">L'œuf éclot avec ton activité.</p>
  <p v-else>{{ MOODS[mood(creature, away)] }}</p>
  <p v-if="aptitudes.length">{{ aptitudes.join(' · ') }}</p>

  <label>
    XP {{ Math.floor(creature.xp) }}<template v-if="goal"> / {{ goal }}</template>
    <meter v-if="goal" :value="Math.min(creature.xp, goal)" :max="goal" />
  </label>
  <template v-if="stage !== 'egg'">
    <label>Faim <meter :value="creature.gauges.hunger" max="100" low="30" optimum="100" /></label>
    <label
      >Envie de jouer <meter :value="creature.gauges.play" max="100" low="30" optimum="100"
    /></label>
    <div class="row">
      <button @click="emit('care', 'hunger')">Nourrir</button>
      <button @click="emit('care', 'play')">Lancer la balle</button>
      <button @click="emit('pet')">Caresser</button>
    </div>
  </template>
</template>
