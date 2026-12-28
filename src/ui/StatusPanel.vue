<script setup lang="ts">
import { computed } from 'vue'
import { mood } from '../core/game'
import { STAGE_XP, stageFor } from '../core/rules'
import type { GameState, Mood, Need, Stage, Variant } from '../core/types'

const props = defineProps<{ state: GameState; paused: boolean }>()
const emit = defineEmits<{ care: [need: Need]; pet: [] }>()

const MOODS: Record<Mood, string> = {
  happy: 'Joyeux',
  request: 'Réclame',
  bored: "S'ennuie",
  sulk: 'Boude',
  angry: 'Fâché',
  sleep: 'Dort',
  celebrate: 'Fait la fête',
}
const STAGES: Record<Stage, string> = { egg: 'Œuf', baby: 'Bébé', child: 'Enfant' }
const VARIANTS: Record<Variant, string> = {
  common: 'commune',
  rare: 'rare',
  epic: 'épique',
  legendary: 'légendaire',
}

const stage = computed(() => stageFor(props.state.xp))
const goal = computed(() => (stage.value === 'egg' ? STAGE_XP.baby : STAGE_XP.child))
</script>

<template>
  <h2>
    {{ STAGES[stage] }}
    <small v-if="state.variant">· variante {{ VARIANTS[state.variant] }}</small>
  </h2>
  <p v-if="paused">Détection en pause.</p>
  <p v-else-if="stage !== 'egg'">{{ MOODS[mood(state)] }}</p>
  <p v-else>L'œuf éclot avec ton activité.</p>

  <label>
    XP {{ Math.floor(state.xp) }}<template v-if="stage !== 'child'"> / {{ goal }}</template>
    <meter :value="Math.min(state.xp, goal)" :max="goal" />
  </label>
  <template v-if="stage !== 'egg'">
    <label>Faim <meter :value="state.gauges.hunger" max="100" low="30" optimum="100" /></label>
    <label>Envie de jouer <meter :value="state.gauges.play" max="100" low="30" optimum="100" /></label>
    <div class="row">
      <button @click="emit('care', 'hunger')">Nourrir</button>
      <button @click="emit('care', 'play')">Lancer la balle</button>
      <button @click="emit('pet')">Caresser</button>
    </div>
  </template>
</template>
