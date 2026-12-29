<script setup lang="ts">
defineProps<{ solo: boolean }>()
const emit = defineEmits<{ start: []; join: [] }>()
</script>

<template>
  <h2>Ton premier œuf</h2>
  <p>
    Il est tiré au sort, rare ou pas : tu découvriras qui en sort.
    <template v-if="solo">
      Il éclot après une minute avec toi, puis elle grandit à chacune de tes visites.
    </template>
    <template v-else>Les autres arriveront avec ton activité, environ un toutes les deux semaines.</template>
  </p>
  <button @click="emit('start')">Recevoir mon œuf</button>
  <button @click="emit('join')">J'ai déjà une partie sur un autre appareil</button>
</template>
