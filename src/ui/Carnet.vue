<script setup lang="ts">
import { computed } from 'vue'
import { ALL_VARIANTS, carnet } from '../core/carnet'
import { SPECIES } from '../core/species'
import type { Creature } from '../core/types'
import { STAGES, VARIANTS } from './labels'
import Portrait from './Portrait.vue'

const props = defineProps<{ creatures: Creature[] }>()

const pages = computed(() => carnet(props.creatures))
const species = computed(() => pages.value.filter((p) => p.found).length)
const colors = computed(
  () => pages.value.flatMap((p) => p.variants).filter((v) => v.stage).length,
)
</script>

<template>
  <h2>Carnet</h2>
  <p class="note">
    Espèces : {{ species }} / {{ pages.length }} · Variantes :
    {{ colors }} / {{ pages.length * ALL_VARIANTS.length }}
  </p>
  <ul class="carnet">
    <li v-for="p in pages" :key="p.species" :class="`rarity-${p.rarity}`">
      <span class="carnet-name">
        <strong>{{ p.found ? SPECIES[p.species].name : '???' }}</strong>
        <span class="chip tint">{{ VARIANTS[p.rarity] }}</span>
      </span>
      <span class="carnet-row">
        <span
          v-for="v in p.variants"
          :key="v.variant"
          :class="['carnet-cell', `rarity-${v.variant}`, { missing: !v.stage }]"
          role="img"
          :aria-label="
            v.stage
              ? `${SPECIES[p.species].name}, variante ${VARIANTS[v.variant]}, ${STAGES[v.stage]}`
              : `Variante ${VARIANTS[v.variant]} manquante`
          "
          :title="v.stage ? `${VARIANTS[v.variant]} · ${STAGES[v.stage]}` : `${VARIANTS[v.variant]} · à trouver`"
        >
          <Portrait :species="p.species" :stage="v.stage ?? 'adult'" :variant="v.variant" />
          <small>{{ VARIANTS[v.variant] }}</small>
        </span>
      </span>
    </li>
  </ul>
</template>
