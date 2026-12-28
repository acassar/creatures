<script setup lang="ts">
import {
  addXp,
  forceMood,
  resetDay,
  restart,
  setGauge,
  setStage,
  setVariant,
  type Simulation,
} from '../core/cheats'
import type { GameState, Mood, Stage, Variant } from '../core/types'
import type { Game } from '../useGame'

const props = defineProps<{ game: Game }>()
const { cheats, apply, today } = props.game

const STAGES: [Stage, string][] = [['egg', 'Œuf'], ['baby', 'Bébé'], ['child', 'Enfant']]
const MOODS: [Mood, string][] = [
  ['happy', 'Joyeux'],
  ['request', 'Réclame'],
  ['bored', 'Ennui'],
  ['sulk', 'Boude'],
  ['angry', 'Fâché'],
  ['sleep', 'Dort'],
  ['celebrate', 'Fête'],
]
const VARIANTS: [Variant, string][] = [
  ['common', 'Commune'],
  ['rare', 'Rare'],
  ['epic', 'Épique'],
  ['legendary', 'Légendaire'],
]
const SIMULATIONS: [Simulation, string][] = [
  ['real', 'Activité réelle'],
  ['code', 'Coder'],
  ['game', 'Jouer'],
  ['creative', 'Créer'],
  ['music', 'Musique'],
  ['away', 'Absent'],
]

function force(m: Mood) {
  // « Dort » ne tient que si l'absence est simulée.
  cheats.value.simulation = m === 'sleep' ? 'away' : 'real'
  // La fête se décompte en temps de jeu : en accéléré elle serait invisible.
  if (m === 'celebrate') cheats.value.timeScale = 1
  apply((s: GameState) => forceMood(s, m))
}
</script>

<template>
  <h2>Mode triche</h2>
  <div class="row">
    <button @click="apply((s) => addXp(s, 100))">+100 XP</button>
    <button @click="apply((s) => addXp(s, 1000))">+1000 XP</button>
    <button @click="apply(resetDay)">Remettre le jour à zéro</button>
  </div>
  <div class="row">
    <span>Stade</span>
    <button v-for="[v, l] in STAGES" :key="v" @click="apply((s) => setStage(s, v))">{{ l }}</button>
  </div>
  <div class="row">
    <span>Humeur</span>
    <button v-for="[v, l] in MOODS" :key="v" @click="force(v)">{{ l }}</button>
  </div>
  <div class="row">
    <span>Couleurs</span>
    <button v-for="[v, l] in VARIANTS" :key="v" @click="apply((s) => setVariant(s, v))">
      {{ l }}
    </button>
  </div>
  <div class="row">
    <span>Jauges</span>
    <button @click="apply((s) => setGauge(s, 'hunger', 0))">Affamer</button>
    <button @click="apply((s) => setGauge(s, 'play', 0))">Envie de jouer</button>
    <button @click="apply((s) => setGauge(setGauge(s, 'hunger', 100), 'play', 100))">
      Remplir
    </button>
  </div>
  <label>
    Vitesse du temps
    <select v-model.number="cheats.timeScale">
      <option :value="1">Normale</option>
      <option :value="60">× 60 (1 min par seconde)</option>
      <option :value="600">× 600 (10 min par seconde)</option>
    </select>
  </label>
  <label>
    Simuler
    <select v-model="cheats.simulation">
      <option v-for="[v, l] in SIMULATIONS" :key="v" :value="v">{{ l }}</option>
    </select>
  </label>
  <label class="check">
    <input v-model="cheats.ignoreDailyCap" type="checkbox" /> Sans plafond d'XP par jour
  </label>
  <button @click="apply(() => restart(today()))">Repartir de l'œuf</button>
</template>
