<script setup lang="ts">
/**
 * L'accueil de la première connexion : nouvelle partie (un pseudo, puis un œuf parmi
 * trois) ou se connecter à la sienne.
 */
import { computed, ref, watch } from 'vue'
import { readPending } from '../account'
import { bridge } from '../bridge'
import { cleanName } from '../core/game'
import { MAX_NAME } from '../core/rules'
import { SERVER_URL } from '../core/link'
import type { GameState, Shell, Variant } from '../core/types'
import { t, words } from '../i18n'
import JoinGame from './JoinGame.vue'
import { EGG_TIERS } from './labels'
import { eggUrl } from './sprites'

/** `starters` : la rareté de chacun des trois œufs, une fois tirée. */
const props = defineProps<{ starters: Variant[]; name: string; url: string; syncKey: string; state: GameState }>()
const emit = defineEmits<{
  start: [name: string, shell: Shell]
  join: [url: string, key: string]
  abandon: [url: string, key: string]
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
// Le téléphone a pu recharger la page pendant la connexion à Discord.
const resuming =
  typeof window !== 'undefined' &&
  !!readPending(props.url || (bridge.device === 'desktop' ? SERVER_URL : location.origin))?.join
const view = ref<'home' | 'new' | 'join'>(resuming ? 'join' : 'home')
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
  <template v-if="view === 'home'">
    <h2>{{ t('Bienvenue !', 'Welcome!', 'Willkommen!') }}</h2>
    <button class="big primary" @click="view = 'new'">
      <b>{{ t('Nouvelle partie', 'New game', 'Neues Spiel') }}</b>
      <small>{{ t('Choisir un pseudo et un œuf', 'Choose a nickname and an egg', 'Spitznamen und Ei wählen') }}</small>
    </button>
    <button class="big" @click="view = 'join'">
      <b>{{ t('Se connecter', 'Sign in', 'Anmelden') }}</b>
      <small>{{ t('J’ai déjà une partie', 'I already have a game', 'Ich habe schon ein Spiel') }}</small>
    </button>
    <p class="note">
      {{ t('Le jeu a son serveur Discord : viens nous y retrouver.', 'The game has its own Discord server: come and join us.', 'Das Spiel hat seinen eigenen Discord-Server: Komm vorbei.') }}
    </p>
    <button type="button" class="quiet" @click="emit('discord')">
      {{ t('Rejoindre le Discord', 'Join the Discord', 'Zum Discord-Server') }}
    </button>
  </template>

  <template v-else-if="view === 'new'">
    <div class="row">
      <button @click="view = 'home'">‹ {{ t('Retour', 'Back', 'Zurück') }}</button>
      <strong>{{ t('Nouvelle partie', 'New game', 'Neues Spiel') }}</strong>
    </div>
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
  </template>

  <JoinGame
    v-else
    :state="state"
    :url="url"
    :sync-key="syncKey"
    @join="(server, key) => emit('join', server, key)"
    @abandon="(server, key) => emit('abandon', server, key)"
    @back="view = 'home'"
    @busy="signingIn = $event"
  />
</template>
