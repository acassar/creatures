<script setup lang="ts">
import { computed } from 'vue'
import { carnet, type Page } from '../core/carnet'
import { t } from '../i18n'
import { SPECIES } from '../core/species'
import type { Creature, Variant } from '../core/types'
import { STAGES, VARIANTS, RARITIES } from './labels'
import Portrait from './Portrait.vue'

const props = defineProps<{ creatures: Creature[] }>()

const pages = computed(() => carnet(props.creatures))
const species = computed(() => pages.value.filter((p) => p.found).length)
const boxes = computed(() => pages.value.flatMap((p) => p.variants).length)
const colors = computed(
  () => pages.value.flatMap((p) => p.variants).filter((v) => v.stage).length,
)

/** La case unique ne porte pas de couleur. */
const label = (p: Page, v: Variant) => (p.rarity === 'unique' ? RARITIES.unique : VARIANTS[v])
</script>

<template>
  <h2>{{ t('Carnet', 'Album', 'Album') }}</h2>
  <p class="note">
    {{ t('Espèces :', 'Species:', 'Arten:') }} {{ species }} / {{ pages.length }} ·
    {{ t('Variantes :', 'Variants:', 'Varianten:') }} {{ colors }} / {{ boxes }}
  </p>
  <ul class="carnet">
    <li v-for="p in pages" :key="p.species" :class="`rarity-${p.rarity}`">
      <span class="carnet-name">
        <strong>{{ p.found ? SPECIES[p.species].name : '???' }}</strong>
        <span class="chip tint">{{ RARITIES[p.rarity] }}</span>
      </span>
      <span class="carnet-row">
        <span
          v-for="v in p.variants"
          :key="v.variant"
          :class="['carnet-cell', `rarity-${v.variant}`, { missing: !v.stage }]"
          role="img"
          :aria-label="
            v.stage
              ? `${SPECIES[p.species].name}, ${label(p, v.variant)}, ${STAGES[v.stage]}`
              : `${label(p, v.variant)}, ${t('à trouver', 'still to find', 'noch zu finden')}`
          "
          :title="`${label(p, v.variant)} · ${v.stage ? STAGES[v.stage] : t('à trouver', 'still to find', 'noch zu finden')}`"
        >
          <!-- L'espèce unique pas encore vue ne montre pas même sa silhouette. -->
          <span v-if="p.rarity === 'unique' && !p.found" class="carnet-unknown" aria-hidden="true">?</span>
          <Portrait v-else :species="p.species" :stage="v.stage ?? 'adult'" :variant="v.variant" />
          <small>{{ label(p, v.variant) }}</small>
        </span>
      </span>
    </li>
    <!-- D'autres créatures se préparent : hors des totaux, sans nom ni silhouette. -->
    <li class="carnet-soon">
      <span class="carnet-name">
        <strong>???</strong>
        <span class="chip">{{ t('Bientôt', 'Soon', 'Bald') }}</span>
      </span>
      <span class="carnet-row">
        <span class="carnet-cell missing" aria-hidden="true">
          <span class="carnet-unknown">?</span>
        </span>
      </span>
    </li>
  </ul>
</template>
