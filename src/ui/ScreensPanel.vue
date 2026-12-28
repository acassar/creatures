<script setup lang="ts">
import { screenName, type World } from '../core/world'

const props = defineProps<{ world: World; me: string }>()
const emit = defineEmits<{ arrange: [screens: string[]] }>()

function move(index: number, by: number) {
  const ids = props.world.screens.map((s) => s.id)
  ;[ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!]
  emit('arrange', ids)
}
</script>

<template>
  <h3>Écrans, de gauche à droite</h3>
  <div v-for="(s, i) in world.screens" :key="s.id" class="row">
    <button aria-label="Vers la gauche" :disabled="i === 0" @click="move(i, -1)">◀</button>
    <span>{{ screenName(world.screens, s.id) }}{{ s.id === me ? ' (cet écran)' : '' }}</span>
    <button
      aria-label="Vers la droite"
      :disabled="i === world.screens.length - 1"
      @click="move(i, 1)"
    >
      ▶
    </button>
  </div>
  <p class="note">Les créatures passent d'un écran à son voisin par les bords.</p>
</template>
