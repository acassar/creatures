<script setup lang="ts">
import { computed, ref } from 'vue'
import { t } from '../i18n'
import { shownCount } from '../core/game'
import { MAX_SHOWN, stageFor, xpToNextEgg } from '../core/rules'
import { SPECIES, isUnique } from '../core/species'
import { givenName } from '../core/title'
import type { Creature, GameState } from '../core/types'
import Carnet from './Carnet.vue'
import { EGG_NAMES, RARITIES, STAGES, VARIANTS } from './labels'
import ItemBook from './ItemBook.vue'
import NextEgg from './NextEgg.vue'
import Portrait from './Portrait.vue'

const props = defineProps<{
  state: GameState
  whereabouts: (c: Creature) => string
  /** Son éclosion se joue à l'écran : son menu attend. */
  waiting?: (id: number) => boolean
}>()
const emit = defineEmits<{ show: [id: number, shown: boolean]; open: [id: number] }>()

const view = ref<'mine' | 'egg' | 'carnet' | 'objects' | 'cosmetics'>('mine')
const count = computed(() => shownCount(props.state))
const nextEgg = computed(() => xpToNextEgg(props.state.playerXp))
const locked = (c: Creature) => (c.shown ? count.value <= 1 : count.value >= MAX_SHOWN)
</script>

<template>
  <nav class="tabs wrap">
    <button :aria-pressed="view === 'mine'" @click="view = 'mine'">{{ t('Mes compagnons', 'My companions', 'Meine Gefährten') }}</button>
    <button :aria-pressed="view === 'egg'" @click="view = 'egg'">{{ t('Prochain œuf', 'Next egg', 'Nächstes Ei') }}</button>
    <button :aria-pressed="view === 'carnet'" @click="view = 'carnet'">{{ t('Carnet', 'Album', 'Album') }}</button>
    <button :aria-pressed="view === 'objects'" @click="view = 'objects'">{{ t('Objets', 'Items', 'Gegenstände') }}</button>
    <button :aria-pressed="view === 'cosmetics'" @click="view = 'cosmetics'">{{ t('Cosmétiques', 'Cosmetics', 'Kosmetik') }}</button>
  </nav>
  <Carnet v-if="view === 'carnet'" :creatures="state.creatures" />
  <ItemBook v-else-if="view === 'objects'" :state="state" kind="objects" />
  <ItemBook v-else-if="view === 'cosmetics'" :state="state" kind="cosmetics" />
  <NextEgg v-else-if="view === 'egg'" :state="state" />
  <template v-else>
    <h2>{{ t('Mes compagnons', 'My companions', 'Meine Gefährten') }} ({{ state.creatures.length }})</h2>
    <p class="note">
    {{
      t(
        `Prochain œuf dans ${nextEgg} XP. ${MAX_SHOWN} compagnons au plus sont affichés ; les autres se reposent.`,
        `Next egg in ${nextEgg} XP. At most ${MAX_SHOWN} companions are shown; the others rest.`,
        `Nächstes Ei in ${nextEgg} XP. Höchstens ${MAX_SHOWN} Gefährten werden angezeigt, die anderen ruhen.`,
      )
    }}
    </p>
    <div v-for="c in state.creatures" :key="c.id" class="companion">
    <label class="check">
      <input
        type="checkbox"
        :checked="c.shown"
        :disabled="locked(c)"
        @change="emit('show', c.id, ($event.target as HTMLInputElement).checked)"
      />
      <Portrait :species="c.species" :stage="stageFor(c.xp)" :variant="c.variant" :shell="c.shell" :egg="c.egg" />
      <span v-if="stageFor(c.xp) === 'egg'">
        <template v-if="c.nickname">{{ c.nickname }} · </template>{{ EGG_NAMES[c.egg] }}
      </span>
      <span v-else>
        <template v-if="givenName(c)">{{ givenName(c) }} · </template>{{ SPECIES[c.species].name }} · {{ STAGES[stageFor(c.xp)] }} · {{ isUnique(c.species) ? RARITIES.unique : VARIANTS[c.variant] }}
      </span>
    </label>
    <!-- Son menu : le seul accès quand elle n'est pas à l'écran. -->
    <button v-if="c.shown" :disabled="waiting?.(c.id)" @click="emit('open', c.id)">
      {{ whereabouts(c) }} ›
    </button>
    </div>
  </template>
</template>
