<script setup lang="ts">
import { SPECIES, STARTERS } from '../core/species'
import type { Species } from '../core/types'
import Portrait from './Portrait.vue'

const emit = defineEmits<{ choose: [species: Species] }>()
</script>

<template>
  <h2>Choisis ton premier œuf</h2>
  <p>Les autres arriveront avec ton activité, environ un toutes les deux semaines.</p>
  <div class="row choices">
    <button v-for="s in STARTERS" :key="s" class="card" @click="emit('choose', s)">
      <Portrait :species="s" stage="baby" variant="common" />
      {{ SPECIES[s].name }}
    </button>
  </div>
</template>
