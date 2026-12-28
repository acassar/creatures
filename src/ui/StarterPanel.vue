<script setup lang="ts">
const emit = defineEmits<{ start: []; join: [] }>()
</script>

<template>
  <h2>Ton premier œuf</h2>
  <p>
    Il est tiré au sort, rare ou pas : tu découvriras qui en sort. Les autres arriveront avec ton
    activité, environ un toutes les deux semaines.
  </p>
  <button @click="emit('start')">Recevoir mon œuf</button>
  <button @click="emit('join')">J'ai déjà une partie sur un autre appareil</button>
</template>
