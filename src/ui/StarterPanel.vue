<script setup lang="ts">
/** L'accueil de la première connexion : un pseudo, puis un œuf parmi trois. */
import { computed, ref, watch } from 'vue'
import { cleanName } from '../core/game'
import { MAX_NAME } from '../core/rules'
import type { Shell, Variant } from '../core/types'
import { t, words } from '../i18n'
import AccountSection from './AccountSection.vue'
import { EGG_TIERS } from './labels'
import { eggUrl } from './sprites'

/** `starters` : la rareté de chacun des trois œufs, une fois tirée. */
const props = defineProps<{ starters: Variant[]; name: string; url: string; syncKey: string }>()
const emit = defineEmits<{
  start: [name: string, shell: Shell]
  join: []
  resume: [key: string]
  discord: []
  /** Une saisie est en cours : une relance la ferait perdre. */
  busy: [busy: boolean]
}>()

const LABELS = words({
  1: ['Œuf rond', 'Round egg', 'Rundes Ei'],
  2: ['Œuf élancé', 'Tall egg', 'Schlankes Ei'],
  3: ['Œuf pointu', 'Pointed egg', 'Spitzes Ei'],
})
const EGGS = [1, 2, 3] as const
const rarity = (shell: 1 | 2 | 3): Variant => props.starters[shell - 1] ?? 'common'

const pseudo = ref(props.name)
// Le pseudo d'une partie déjà commencée peut arriver après l'affichage.
watch(
  () => props.name,
  (name) => (pseudo.value ||= name),
)
const chosen = ref<Shell | null>(null)
const signingIn = ref(false)
watch([pseudo, chosen, signingIn], () =>
  emit('busy', signingIn.value || pseudo.value !== props.name || chosen.value !== null),
)
// Pas avant que les raretés soient là : on adopte l'œuf qu'on a vu.
const ready = computed(
  () => !!cleanName(pseudo.value) && chosen.value !== null && props.starters.length === 3,
)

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
        "Choisis ton œuf. Ce qu'il y a dedans reste une surprise, mais un œuf rare a plus de chances de donner une créature rare.",
        'Choose your egg. What is inside stays a surprise, but a rarer egg is more likely to hold a rare creature.',
        'Wähle dein Ei. Was drin ist, bleibt eine Überraschung, aber ein seltenes Ei enthält eher eine seltene Kreatur.',
      )
    }}
  </p>
  <div class="eggs" role="group" :aria-label="t('Choix de l’œuf', 'Egg choice', 'Eiauswahl')">
    <button
      v-for="shell in EGGS"
      :key="shell"
      type="button"
      :class="`rarity-${rarity(shell)}`"
      :aria-pressed="chosen === shell"
      @click="chosen = shell"
    >
      <span class="portrait" :style="{ backgroundImage: `url('${eggUrl(shell, rarity(shell))}')` }" />
      {{ LABELS[shell] }}
      <span v-if="starters.length" class="chip tint">{{ EGG_TIERS[rarity(shell)] }}</span>
    </button>
  </div>
  <p class="note">
    {{
      t(
        'Il éclot après une minute. Les suivants arriveront avec ton XP, un tous les 5 à 12 jours.',
        'It hatches after a minute. More arrive as you gain XP, one every 5 to 12 days.',
        'Es schlüpft nach einer Minute. Weitere kommen mit deiner XP, alle 5 bis 12 Tage eines.',
      )
    }}
  </p>
  <button :disabled="!ready" @click="start">{{ t('Adopter cet œuf', 'Adopt this egg', 'Dieses Ei adoptieren') }}</button>
  <button @click="emit('join')">
    {{ t("J'ai déjà une partie sur un autre appareil", 'I already have a game on another device', 'Ich habe schon ein Spiel auf einem anderen Gerät') }}
  </button>
  <AccountSection :url="url" :sync-key="syncKey" :has-game="false" @resume="emit('resume', $event)" @busy="signingIn = $event" />
  <p class="note">
    {{ t('Le jeu a son serveur Discord : viens nous y retrouver.', 'The game has its own Discord server: come and join us.', 'Das Spiel hat seinen eigenen Discord-Server: Komm vorbei.') }}
  </p>
  <button type="button" @click="emit('discord')">
    {{ t('Rejoindre le Discord', 'Join the Discord', 'Zum Discord-Server') }}
  </button>
</template>
