<script setup lang="ts">
/** L'accueil de la première connexion : un pseudo, puis un œuf parmi trois. */
import { computed, ref, watch } from 'vue'
import { cleanName } from '../core/game'
import { MAX_NAME } from '../core/rules'
import type { Shell } from '../core/types'
import { t, words } from '../i18n'
import { eggUrl } from './sprites'

const props = defineProps<{ solo: boolean; name: string }>()
const emit = defineEmits<{
  start: [name: string, shell: Shell]
  join: []
  /** Une saisie est en cours : une relance la ferait perdre. */
  busy: [busy: boolean]
}>()

const LABELS = words({
  1: ['Œuf rond', 'Round egg', 'Rundes Ei'],
  2: ['Œuf élancé', 'Tall egg', 'Schlankes Ei'],
  3: ['Œuf pointu', 'Pointed egg', 'Spitzes Ei'],
})
const EGGS = [1, 2, 3] as const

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
  <h2>{{ t('Bienvenue !', 'Welcome!', 'Willkommen!') }}</h2>
  <label>
    {{ t('Ton pseudo (tes amis le verront)', 'Your nickname (your friends will see it)', 'Dein Spitzname (deine Freunde sehen ihn)') }}
    <input v-model="pseudo" :maxlength="MAX_NAME" autocomplete="nickname" @keydown.enter="start" />
  </label>
  <p>
    {{
      t(
        "Choisis ton œuf. Ce qu'il y a dedans reste une surprise.",
        'Choose your egg. What is inside stays a surprise.',
        'Wähle dein Ei. Was drin ist, bleibt eine Überraschung.',
      )
    }}
  </p>
  <div class="eggs" role="group" :aria-label="t('Choix de l’œuf', 'Egg choice', 'Eiauswahl')">
    <button
      v-for="shell in EGGS"
      :key="shell"
      type="button"
      :aria-pressed="chosen === shell"
      @click="chosen = shell"
    >
      <span class="portrait" :style="{ backgroundImage: `url('${eggUrl(shell)}')` }" />
      {{ LABELS[shell] }}
    </button>
  </div>
  <p class="note">
    <template v-if="solo">
      {{
        t(
          'Il éclot après une minute avec toi, puis elle grandit à chacune de tes visites.',
          'It hatches after a minute with you, then your creature grows with every visit.',
          'Es schlüpft nach einer Minute mit dir, dann wächst deine Kreatur bei jedem Besuch.',
        )
      }}
    </template>
    <template v-else>
      {{
        t(
          'Les autres arriveront avec ton activité, environ un toutes les deux semaines.',
          'More will arrive as you stay active, about one every two weeks.',
          'Weitere kommen durch deine Aktivität, etwa eines alle zwei Wochen.',
        )
      }}
    </template>
  </p>
  <button :disabled="!ready" @click="start">{{ t('Adopter cet œuf', 'Adopt this egg', 'Dieses Ei adoptieren') }}</button>
  <button @click="emit('join')">
    {{ t("J'ai déjà une partie sur un autre appareil", 'I already have a game on another device', 'Ich habe schon ein Spiel auf einem anderen Gerät') }}
  </button>
</template>
