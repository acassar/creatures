<script setup lang="ts">
import { computed } from 'vue'
import { shownCount } from '../core/game'
import { MAX_CREATURES, MAX_SHOWN, stageFor, xpToNextEgg } from '../core/rules'
import { SPECIES } from '../core/species'
import type { Creature, GameState } from '../core/types'
import { STAGES, VARIANTS } from './labels'
import Portrait from './Portrait.vue'

const props = defineProps<{ state: GameState }>()
const emit = defineEmits<{ show: [id: number, shown: boolean] }>()

const count = computed(() => shownCount(props.state))
const nextEgg = computed(() => xpToNextEgg(props.state.playerXp))
const locked = (c: Creature) => (c.shown ? count.value <= 1 : count.value >= MAX_SHOWN)
</script>

<template>
  <h2>Mes compagnons ({{ state.creatures.length }} / {{ MAX_CREATURES }})</h2>
  <p v-if="state.creatures.length < MAX_CREATURES" class="note">
    Prochain œuf dans {{ nextEgg }} XP. {{ MAX_SHOWN }} compagnons au plus sont affichés ; les
    autres se reposent.
  </p>
  <label v-for="c in state.creatures" :key="c.id" class="check">
    <input
      type="checkbox"
      :checked="c.shown"
      :disabled="locked(c)"
      @change="emit('show', c.id, ($event.target as HTMLInputElement).checked)"
    />
    <Portrait :species="c.species" :stage="stageFor(c.xp)" :variant="c.variant" :shell="c.shell" />
    <span v-if="stageFor(c.xp) === 'egg'">{{ c.nickname ? `${c.nickname} · œuf` : 'Œuf mystérieux' }}</span>
    <span v-else>
      <template v-if="c.nickname">{{ c.nickname }} · </template>{{ SPECIES[c.species].name }} · {{ STAGES[stageFor(c.xp)] }} · {{ VARIANTS[c.variant] }}
    </span>
  </label>
</template>
