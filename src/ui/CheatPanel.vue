<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  addXp,
  endOutings,
  forceMood,
  resetDay,
  restart,
  setGauge,
  setSpecies,
  setStage,
  setVariant,
  toggleAptitude,
  type Simulation,
} from '../core/cheats'
import { addEgg } from '../core/game'
import { STAGES as ORDER } from '../core/rules'
import { SCENES, type SceneKind } from '../core/scenes'
import { ALL_SPECIES, SPECIES } from '../core/species'
import { TEMPERS } from '../core/temper'
import type { Aptitude, GameState, Mood, Species, Variant } from '../core/types'
import type { Game } from '../useGame'
import { APTITUDES, MOODS, SCENE_NAMES, STAGES, VARIANTS } from './labels'

const props = defineProps<{ game: Game; target: number }>()
const emit = defineEmits<{ restarted: []; scene: [kind: SceneKind] }>()
const { cheats, apply, today, following, state } = props.game

const creature = computed(() => state.value.creatures.find((c) => c.id === props.target))
const moods = Object.entries(MOODS) as [Mood, string][]
const variants = Object.entries(VARIANTS) as [Variant, string][]
const aptitudes = Object.entries(APTITUDES) as [Aptitude, string][]
const SIMULATIONS: [Simulation, string][] = [
  ['real', 'Activité réelle'],
  ['code', 'Coder'],
  ['game', 'Jouer'],
  ['creative', 'Créer'],
  ['music', 'Musique'],
  ['away', 'Absent'],
]

/** Applique une triche à la créature choisie. */
const cheat = (change: (s: GameState, id: number) => GameState) =>
  apply((s) => change(s, props.target))

/** La partie est perdue : on demande confirmation dans le panneau. */
const confirming = ref(false)
function newParty() {
  // Les identifiants repartent à 1 : les ordres de voyage en cours ne doivent pas suivre.
  for (const c of state.value.creatures) props.game.sync.recall(c.id)
  apply((s) => restart(s, today()))
  // Le menu se ferme pour laisser place au premier œuf.
  emit('restarted')
}

function force(m: Mood) {
  // « Dort » ne tient que si l'absence est simulée.
  cheats.value.simulation = m === 'sleep' ? 'away' : 'real'
  // La fête et les humeurs du moment se décomptent en temps de jeu : en accéléré
  // elles passeraient trop vite.
  if (m === 'celebrate' || TEMPERS.some((t) => t === m)) cheats.value.timeScale = 1
  cheat((s, id) => forceMood(s, id, m))
}
</script>

<template>
  <h2>Mode triche</h2>
  <p v-if="following">Un autre appareil mène : triche depuis celui-là.</p>
  <template v-else>
    <p v-if="creature" class="note">
      Cible : {{ creature.nickname || SPECIES[creature.species].name }} n° {{ creature.id }} (clique sur une autre pour
      changer).
    </p>
    <div class="row">
      <button @click="cheat((s, id) => addXp(s, id, 100))">+100 XP</button>
      <button @click="cheat((s, id) => addXp(s, id, 1000))">+1000 XP</button>
      <button @click="apply((s) => addEgg(s))">Nouvel œuf</button>
      <button @click="apply(resetDay)">Remettre le jour à zéro</button>
      <button @click="apply(endOutings)">Retour de sortie</button>
    </div>
    <div class="row">
      <span>Âge</span>
      <button v-for="v in ORDER" :key="v" @click="cheat((s, id) => setStage(s, id, v))">
        {{ STAGES[v] }}
      </button>
    </div>
    <label>
      Espèce
      <select
        :value="creature?.species"
        @change="
          cheat((s, id) =>
            setSpecies(s, id, ($event.target as HTMLSelectElement).value as Species),
          )
        "
      >
        <option v-for="s in ALL_SPECIES" :key="s" :value="s">{{ SPECIES[s].name }}</option>
      </select>
    </label>
    <div class="row">
      <span>Couleurs</span>
      <button v-for="[v, l] in variants" :key="v" @click="cheat((s, id) => setVariant(s, id, v))">
        {{ l }}
      </button>
    </div>
    <div class="row">
      <span>Aptitudes</span>
      <button v-for="[v, l] in aptitudes" :key="v" @click="cheat((s, id) => toggleAptitude(s, id, v))">
        {{ l }}
      </button>
    </div>
    <div class="row">
      <span>Humeur</span>
      <button v-for="[v, l] in moods" :key="v" @click="force(v)">{{ l }}</button>
    </div>
    <div class="row">
      <span>Scène</span>
      <button v-for="k in SCENES" :key="k" @click="emit('scene', k)">{{ SCENE_NAMES[k] }}</button>
    </div>
    <p class="note">Il faut deux créatures écloses et de bonne humeur à l'écran.</p>
    <div class="row">
      <span>Jauges</span>
      <button @click="cheat((s, id) => setGauge(s, id, 'hunger', 0))">Affamer</button>
      <button @click="cheat((s, id) => setGauge(s, id, 'play', 0))">Envie de jouer</button>
      <button
        @click="cheat((s, id) => setGauge(setGauge(s, id, 'hunger', 100), id, 'play', 100))"
      >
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
    <button v-if="!confirming" @click="confirming = true">Nouvelle partie…</button>
    <template v-else>
      <p>
        Toutes les créatures et leur progression seront effacées, sans retour possible. Un nouvel œuf
        sera tiré au sort.
      </p>
      <div class="row">
        <button @click="newParty">Effacer et recommencer</button>
        <button @click="confirming = false">Annuler</button>
      </div>
    </template>
  </template>
</template>
