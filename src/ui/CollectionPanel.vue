<script setup lang="ts">
import { computed, ref } from 'vue'
import { t } from '../i18n'
import { shownCount } from '../core/game'
import { MAX_CREATURES, MAX_SHOWN, stageFor, xpToNextEgg } from '../core/rules'
import { SPECIES } from '../core/species'
import { givenName } from '../core/title'
import type { Creature, GameState } from '../core/types'
import Carnet from './Carnet.vue'
import { STAGES, VARIANTS } from './labels'
import NextEgg from './NextEgg.vue'
import Portrait from './Portrait.vue'

const props = defineProps<{ state: GameState; solo: boolean }>()
const emit = defineEmits<{ show: [id: number, shown: boolean] }>()

const view = ref<'mine' | 'egg' | 'carnet'>('mine')
const count = computed(() => shownCount(props.state))
const nextEgg = computed(() => xpToNextEgg(props.state.playerXp))
const locked = (c: Creature) => (c.shown ? count.value <= 1 : count.value >= MAX_SHOWN)
</script>

<template>
  <nav class="tabs">
    <button :aria-pressed="view === 'mine'" @click="view = 'mine'">{{ t('Mes compagnons', 'My companions', 'Meine Gefährten') }}</button>
    <button :aria-pressed="view === 'egg'" @click="view = 'egg'">{{ t('Prochain œuf', 'Next egg', 'Nächstes Ei') }}</button>
    <button :aria-pressed="view === 'carnet'" @click="view = 'carnet'">{{ t('Carnet', 'Album', 'Album') }}</button>
  </nav>
  <Carnet v-if="view === 'carnet'" :creatures="state.creatures" />
  <NextEgg v-else-if="view === 'egg'" :state="state" :solo="solo" />
  <template v-else>
    <h2>{{ t('Mes compagnons', 'My companions', 'Meine Gefährten') }} ({{ state.creatures.length }} / {{ MAX_CREATURES }})</h2>
    <p v-if="state.creatures.length < MAX_CREATURES" class="note">
    {{
      t(
        `Prochain œuf dans ${nextEgg} XP. ${MAX_SHOWN} compagnons au plus sont affichés ; les autres se reposent.`,
        `Next egg in ${nextEgg} XP. At most ${MAX_SHOWN} companions are shown; the others rest.`,
        `Nächstes Ei in ${nextEgg} XP. Höchstens ${MAX_SHOWN} Gefährten werden angezeigt, die anderen ruhen.`,
      )
    }}
    </p>
    <label v-for="c in state.creatures" :key="c.id" class="check">
      <input
        type="checkbox"
        :checked="c.shown"
        :disabled="locked(c)"
        @change="emit('show', c.id, ($event.target as HTMLInputElement).checked)"
      />
      <Portrait :species="c.species" :stage="stageFor(c.xp)" :variant="c.variant" :shell="c.shell" />
      <span v-if="stageFor(c.xp) === 'egg'">{{
      c.nickname
        ? `${c.nickname} · ${t('œuf', 'egg', 'Ei')}`
        : t('Œuf mystérieux', 'Mysterious egg', 'Geheimnisvolles Ei')
    }}</span>
      <span v-else>
        <template v-if="givenName(c)">{{ givenName(c) }} · </template>{{ SPECIES[c.species].name }} · {{ STAGES[stageFor(c.xp)] }} · {{ VARIANTS[c.variant] }}
      </span>
    </label>
  </template>
</template>
