<script setup lang="ts">
import { computed } from 'vue'
import { bridge } from '../bridge'
import { DAILY_STEP_XP } from '../core/rules'
import type { Creature } from '../core/types'

const props = defineProps<{ creature: Creature; synced: boolean; stepXp: number; error: string }>()
const emit = defineEmits<{ take: [id: number, pocket: boolean] }>()

/** Depuis le PC, sans synchro, le téléphone ne la recevrait jamais. */
const offered = computed(() => props.creature.pocket || !!bridge.mobile || props.synced)
</script>

<template>
  <template v-if="offered">
    <h3>De poche</h3>
    <p v-if="creature.pocket" class="note">
      {{ bridge.mobile ? 'Elle est avec toi.' : 'Elle est partie avec ton téléphone.' }}
      Pas du jour : {{ Math.floor(stepXp) }} / {{ DAILY_STEP_XP }} XP.
    </p>
    <button @click="emit('take', creature.id, !creature.pocket)">
      {{ creature.pocket ? 'La faire rentrer' : "L'emmener sur le téléphone" }}
    </button>
    <p v-if="error" class="note">{{ error }}</p>
  </template>
</template>
