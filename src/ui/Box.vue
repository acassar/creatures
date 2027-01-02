<script setup lang="ts">
import { computed } from 'vue'
import type { ItemId } from '../core/items'
import { t } from '../i18n'
import { boxUrl, iconUrl, itemUrl } from './sprites'

/** Le carton posé sur le sol : on le touche pour l'ouvrir, on le glisse pour le déplacer. */
const props = defineProps<{ left: number; bottom: number; items: ItemId[]; treats: number; glow: boolean }>()
const emit = defineEmits<{ open: []; move: [left: number]; drag: [dragging: boolean] }>()

/** Ce qui dépasse : quatre choses au plus, les friandises d'abord. */
const peek = computed(() =>
  [...Array<string>(Math.min(props.treats, 2)).fill(iconUrl('treat')), ...props.items.map(itemUrl), iconUrl('ball')].slice(0, 4),
)

let drag: { dx: number; startX: number; moved: boolean } | null = null
function down(e: PointerEvent) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag = { dx: e.clientX - props.left, startX: e.clientX, moved: false }
}
function move(e: PointerEvent) {
  if (!drag) return
  if (!drag.moved && Math.abs(e.clientX - drag.startX) < 5) return
  if (!drag.moved) emit('drag', true)
  drag.moved = true
  emit('move', e.clientX - drag.dx)
}
function up() {
  if (drag?.moved) emit('drag', false)
  else if (drag) emit('open')
  drag = null
}
/** Geste repris par le système : ce n'est pas un clic. */
function cancel() {
  if (drag?.moved) emit('drag', false)
  drag = null
}
</script>

<template>
  <button
    class="box hit"
    data-tap="box"
    :class="{ glow }"
    :style="{ left: `${left}px`, bottom: `${bottom}px` }"
    :aria-label="t('Ouvrir le carton', 'Open the box', 'Karton öffnen')"
    :title="t('Le carton', 'The box', 'Der Karton')"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @keydown.enter="emit('open')"
  >
    <img class="layer" :src="boxUrl('back')" alt="" draggable="false" />
    <span class="peek"><img v-for="(url, i) in peek" :key="i" :src="url" alt="" draggable="false" /></span>
    <img class="layer" :src="boxUrl('front')" alt="" draggable="false" />
  </button>
</template>
