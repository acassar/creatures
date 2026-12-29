<script lang="ts">
import type { Smell } from '../core/smell'

interface Poop {
  key: number
  x: number
  bottom: number
  left: number
}
/** Gardé hors du composant : partie en sortie ou au repos, elle les retrouve. */
const kept = new Map<number, { smell: Smell; poops: Poop[] }>()
let key = 0
</script>

<script setup lang="ts">
/** Odeur, mouches et crottes d'une créature qui pue. */
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { MAX_POOPS, POOP_SECONDS, newSmell, tickSmell } from '../core/smell'
import { floorAt, type Floor } from '../core/world'
import { t } from '../i18n'
import { smellTrick } from './smellCheat'
import { iconUrl } from './sprites'

const props = defineProps<{
  id: number
  /** La créature : position, hauteur, largeur et sens. */
  x: number
  bottom: number
  size: number
  facingLeft: boolean
  floors: Floor[]
  /** Posée et réveillée : elle peut faire ses besoins. */
  canPoop: boolean
  paused: boolean
}>()

const before = kept.get(props.id)
const smell = ref(before?.smell ?? newSmell())
const poops = ref<Poop[]>(before?.poops ?? [])
watch([smell, poops], () => kept.set(props.id, { smell: smell.value, poops: poops.value }))

function drop() {
  // Derrière elle, sans sortir de l'écran.
  const behind = props.x + props.size * (props.facingLeft ? 0.75 : 0)
  const x = Math.round(Math.max(0, Math.min(behind, window.innerWidth - 36)))
  const bottom = floorAt(props.floors, x + 18)?.lift ?? 0
  poops.value = [...poops.value, { key: ++key, x, bottom, left: POOP_SECONDS }].slice(-MAX_POOPS)
}
const clean = (k: number) => (poops.value = poops.value.filter((p) => p.key !== k))

watch(smellTrick, (forced) => {
  if (!forced || forced.id !== props.id) return
  if (forced.trick === 'poop') drop()
  else smell.value = { ...smell.value, flies: { on: true, left: 30 } }
})

let timer: number | undefined
onMounted(() => {
  timer = window.setInterval(() => {
    if (props.paused) return
    const next = tickSmell(smell.value, 1, props.canPoop)
    smell.value = next.smell
    poops.value = poops.value.map((p) => ({ ...p, left: p.left - 1 })).filter((p) => p.left > 0)
    if (next.pooped) drop()
  }, 1000)
})
onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <button
    v-for="p in poops"
    :key="p.key"
    class="poop hit"
    :style="{ left: `${p.x}px`, bottom: `${p.bottom}px` }"
    :title="t('Ramasser', 'Clean up', 'Wegmachen')"
    :aria-label="t('Ramasser', 'Clean up', 'Wegmachen')"
    @click="clean(p.key)"
  >
    <img :src="iconUrl('poop')" alt="" />
  </button>
  <div
    v-if="!paused"
    class="smell"
    :style="{ left: `${x}px`, bottom: `${bottom}px`, width: `${size}px`, height: `${size}px` }"
  >
    <template v-if="smell.stink.on">
      <img v-for="n in 3" :key="`s${n}`" :src="iconUrl('stink')" :class="`stink stink-${n}`" alt="" />
    </template>
    <template v-if="smell.flies.on">
      <img v-for="n in 3" :key="`f${n}`" :src="iconUrl('fly')" :class="`fly fly-${n}`" alt="" />
    </template>
  </div>
</template>
