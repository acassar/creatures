<script setup lang="ts">
import { computed } from 'vue'
import type { Species, Stage, Variant } from '../core/types'
import { COLUMNS, FRAME, sheetUrl } from './sprites'

const props = defineProps<{ species: Species; stage: Stage; variant: Variant }>()

const style = computed(() => ({
  width: `${FRAME}px`,
  height: `${FRAME}px`,
  backgroundImage: `url("${sheetUrl(props.species, props.stage, props.variant)}")`,
  backgroundSize: `${FRAME * COLUMNS}px auto`,
}))
</script>

<template>
  <span class="portrait" :style="style" />
</template>
