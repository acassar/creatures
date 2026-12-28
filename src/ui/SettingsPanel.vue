<script setup lang="ts">
import { ref } from 'vue'
import type { Demand, Settings } from '../core/types'

const props = defineProps<{ settings: Settings }>()
const emit = defineEmits<{ update: [patch: Partial<Settings>] }>()

const games = ref(props.settings.games.join('\n'))
function saveGames() {
  emit('update', {
    games: games.value
      .split('\n')
      .map((g) => g.trim())
      .filter(Boolean),
  })
}
</script>

<template>
  <h2>Réglages</h2>
  <label>
    Exigence
    <select
      :value="settings.demand"
      @change="emit('update', { demand: ($event.target as HTMLSelectElement).value as Demand })"
    >
      <option value="calm">Calme (environ 1 demande par jour)</option>
      <option value="normal">Normal (environ 3)</option>
      <option value="demanding">Exigeant (environ 6)</option>
    </select>
  </label>
  <label class="check">
    <input
      type="checkbox"
      :checked="settings.paused"
      @change="emit('update', { paused: ($event.target as HTMLInputElement).checked })"
    />
    Mettre la détection en pause
  </label>
  <label>
    <span>Mes jeux en plus (un nom de programme par ligne, ex. <code>jeu.exe</code>)</span>
    <textarea v-model="games" rows="4" @change="saveGames" />
  </label>
  <p class="note">
    Seul le nom du programme au premier plan est lu, puis oublié. Rien ne quitte ce PC.
  </p>
</template>
