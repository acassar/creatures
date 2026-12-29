<script setup lang="ts">
/** L'accueil de la première connexion : un pseudo, puis un œuf parmi trois. */
import { computed, ref, watch } from 'vue'
import { cleanName } from '../core/game'
import { MAX_NAME } from '../core/rules'
import type { Shell } from '../core/types'
import { eggUrl } from './sprites'

const props = defineProps<{ solo: boolean; name: string }>()
const emit = defineEmits<{
  start: [name: string, shell: Shell]
  join: []
  /** Une saisie est en cours : une relance la ferait perdre. */
  busy: [busy: boolean]
}>()

const EGGS: { shell: Shell; label: string }[] = [
  { shell: 1, label: 'Œuf rond' },
  { shell: 2, label: 'Œuf élancé' },
  { shell: 3, label: 'Œuf pointu' },
]

const pseudo = ref(props.name)
// Le pseudo d'une partie déjà commencée peut arriver après l'affichage.
watch(
  () => props.name,
  (name) => (pseudo.value ||= name),
)
const chosen = ref<Shell | null>(null)
watch([pseudo, chosen], () => emit('busy', pseudo.value !== props.name || chosen.value !== null))
const ready = computed(() => !!cleanName(pseudo.value) && chosen.value !== null)

function start() {
  if (ready.value) emit('start', cleanName(pseudo.value), chosen.value!)
}
</script>

<template>
  <h2>Bienvenue !</h2>
  <label>
    Ton pseudo (tes amis le verront)
    <input v-model="pseudo" :maxlength="MAX_NAME" autocomplete="nickname" @keydown.enter="start" />
  </label>
  <p>Choisis ton œuf. Ce qu'il y a dedans reste une surprise.</p>
  <div class="eggs" role="group" aria-label="Choix de l'œuf">
    <button
      v-for="egg in EGGS"
      :key="egg.shell"
      type="button"
      :aria-pressed="chosen === egg.shell"
      @click="chosen = egg.shell"
    >
      <span class="portrait" :style="{ backgroundImage: `url('${eggUrl(egg.shell)}')` }" />
      {{ egg.label }}
    </button>
  </div>
  <p class="note">
    <template v-if="solo">
      Il éclot après une minute avec toi, puis elle grandit à chacune de tes visites.
    </template>
    <template v-else>Les autres arriveront avec ton activité, environ un toutes les deux semaines.</template>
  </p>
  <button :disabled="!ready" @click="start">Adopter cet œuf</button>
  <button @click="emit('join')">J'ai déjà une partie sur un autre appareil</button>
</template>
