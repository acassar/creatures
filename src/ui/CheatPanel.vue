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
import { t, words } from '../i18n'
import { STAGES as ORDER } from '../core/rules'
import { SCENES, type SceneKind } from '../core/scenes'
import { ALL_SPECIES, SPECIES } from '../core/species'
import { forceSmell } from './smellCheat'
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
const SIMULATIONS = Object.entries(
  words<Simulation>({
    real: ['Activité réelle', 'Real activity', 'Echte Aktivität'],
    code: ['Coder', 'Coding', 'Programmieren'],
    game: ['Jouer', 'Playing', 'Spielen'],
    creative: ['Créer', 'Creating', 'Gestalten'],
    music: ['Musique', 'Music', 'Musik'],
    away: ['Absent', 'Away', 'Abwesend'],
  }),
) as [Simulation, string][]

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
  <h2>{{ t('Mode triche', 'Cheat mode', 'Schummelmodus') }}</h2>
  <p v-if="following">{{ t('Un autre appareil mène : triche depuis celui-là.', 'Another device is in charge: cheat from that one.', 'Ein anderes Gerät führt: Schummle von dort aus.') }}</p>
  <template v-else>
    <p v-if="creature" class="note">
      {{
        t(
          `Cible : ${creature.nickname || SPECIES[creature.species].name} n° ${creature.id} (clique sur une autre pour changer).`,
          `Target: ${creature.nickname || SPECIES[creature.species].name} no. ${creature.id} (click another one to switch).`,
          `Ziel: ${creature.nickname || SPECIES[creature.species].name} Nr. ${creature.id} (klicke eine andere an, um zu wechseln).`,
        )
      }}
    </p>
    <div class="row">
      <button @click="cheat((s, id) => addXp(s, id, 100))">+100 XP</button>
      <button @click="cheat((s, id) => addXp(s, id, 1000))">+1000 XP</button>
      <button @click="apply((s) => addEgg(s))">{{ t('Nouvel œuf', 'New egg', 'Neues Ei') }}</button>
      <button @click="apply(resetDay)">{{ t('Remettre le jour à zéro', 'Reset the day', 'Tag zurücksetzen') }}</button>
      <button @click="apply(endOutings)">{{ t('Retour de sortie', 'End the outing', 'Ausflug beenden') }}</button>
    </div>
    <div class="row">
      <span>{{ t('Âge', 'Age', 'Alter') }}</span>
      <button v-for="v in ORDER" :key="v" @click="cheat((s, id) => setStage(s, id, v))">
        {{ STAGES[v] }}
      </button>
    </div>
    <label>
      {{ t('Espèce', 'Species', 'Art') }}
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
      <span>{{ t('Couleurs', 'Colours', 'Farben') }}</span>
      <button v-for="[v, l] in variants" :key="v" @click="cheat((s, id) => setVariant(s, id, v))">
        {{ l }}
      </button>
    </div>
    <div v-if="creature && SPECIES[creature.species].smelly" class="row">
      <span>{{ t('Odeurs', 'Smells', 'Gerüche') }}</span>
      <button @click="forceSmell(creature.id, 'poop')">{{ t('Crotte', 'Poop', 'Häufchen') }}</button>
      <button @click="forceSmell(creature.id, 'flies')">{{ t('Mouches', 'Flies', 'Fliegen') }}</button>
    </div>
    <div class="row">
      <span>{{ t('Aptitudes', 'Skills', 'Fähigkeiten') }}</span>
      <button v-for="[v, l] in aptitudes" :key="v" @click="cheat((s, id) => toggleAptitude(s, id, v))">
        {{ l }}
      </button>
    </div>
    <div class="row">
      <span>{{ t('Humeur', 'Mood', 'Stimmung') }}</span>
      <button v-for="[v, l] in moods" :key="v" @click="force(v)">{{ l }}</button>
    </div>
    <div class="row">
      <span>{{ t('Scène', 'Scene', 'Szene') }}</span>
      <button v-for="k in SCENES" :key="k" @click="emit('scene', k)">{{ SCENE_NAMES[k] }}</button>
    </div>
    <p class="note">{{ t("Il faut deux créatures écloses et de bonne humeur à l'écran.", 'Needs two hatched, cheerful creatures on screen.', 'Braucht zwei geschlüpfte, gut gelaunte Kreaturen auf dem Bildschirm.') }}</p>
    <div class="row">
      <span>{{ t('Jauges', 'Gauges', 'Anzeigen') }}</span>
      <button @click="cheat((s, id) => setGauge(s, id, 'hunger', 0))">{{ t('Affamer', 'Make hungry', 'Aushungern') }}</button>
      <button @click="cheat((s, id) => setGauge(s, id, 'play', 0))">{{ t('Envie de jouer', 'Make playful', 'Spiellust wecken') }}</button>
      <button
        @click="cheat((s, id) => setGauge(setGauge(s, id, 'hunger', 100), id, 'play', 100))"
      >
        {{ t('Remplir', 'Fill up', 'Auffüllen') }}
      </button>
    </div>
    <label>
      {{ t('Vitesse du temps', 'Time speed', 'Zeitraffer') }}
      <select v-model.number="cheats.timeScale">
        <option :value="1">{{ t('Normale', 'Normal', 'Normal') }}</option>
        <option :value="60">{{ t('× 60 (1 min par seconde)', '× 60 (1 min per second)', '× 60 (1 Min. pro Sekunde)') }}</option>
        <option :value="600">{{ t('× 600 (10 min par seconde)', '× 600 (10 min per second)', '× 600 (10 Min. pro Sekunde)') }}</option>
      </select>
    </label>
    <label>
      {{ t('Simuler', 'Simulate', 'Simulieren') }}
      <select v-model="cheats.simulation">
        <option v-for="[v, l] in SIMULATIONS" :key="v" :value="v">{{ l }}</option>
      </select>
    </label>
    <label class="check">
      <input v-model="cheats.ignoreDailyCap" type="checkbox" /> {{ t("Sans plafond d'XP par jour", 'No daily XP cap', 'Kein tägliches XP-Limit') }}
    </label>
    <button v-if="!confirming" @click="confirming = true">{{ t('Nouvelle partie…', 'New game…', 'Neues Spiel…') }}</button>
    <template v-else>
      <p>
        {{
          t(
            'Toutes les créatures et leur progression seront effacées, sans retour possible. Un nouvel œuf sera tiré au sort.',
            'All creatures and their progress will be erased for good. A new egg will be drawn at random.',
            'Alle Kreaturen und ihr Fortschritt werden unwiderruflich gelöscht. Ein neues Ei wird ausgelost.',
          )
        }}
      </p>
      <div class="row">
        <button @click="newParty">{{ t('Effacer et recommencer', 'Erase and start over', 'Löschen und neu anfangen') }}</button>
        <button @click="confirming = false">{{ t('Annuler', 'Cancel', 'Abbrechen') }}</button>
      </div>
    </template>
  </template>
</template>
