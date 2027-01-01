<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { FUSION_REVEAL_MS, FUSION_SHOW } from '../core/flair'
import { itemRarity, type ItemId, type ObjectId } from '../core/items'
import { itemUrl } from './sprites'

/** Le tourbillon d'une fusion (FUS-04) : trois objets se rejoignent, la trouvaille surgit. */
const props = defineProps<{ from: ObjectId; to: ItemId }>()
const emit = defineEmits<{ reveal: []; done: [] }>()

const tier = itemRarity(props.to)
const ms = FUSION_SHOW[tier]
const effects =
  tier === 'legendary'
    ? { rings: 3, sparks: 16, confetti: 32 }
    : tier === 'epic'
      ? { rings: 2, sparks: 12, confetti: 14 }
      : { rings: 1, sparks: 8, confetti: 0 }

const revealed = ref(false)
const root = ref<HTMLElement>()
let timer = 0
function reveal() {
  revealed.value = true
  emit('reveal')
  timer = window.setTimeout(() => emit('done'), FUSION_REVEAL_MS)
}
/** Un toucher abrège : d'abord jusqu'à la trouvaille, puis jusqu'à la fin. */
function skip() {
  clearTimeout(timer)
  if (revealed.value) emit('done')
  else reveal()
}
onMounted(() => {
  // Le bouton touché peut être bien plus bas dans la liste.
  root.value?.scrollIntoView({ block: 'nearest' })
  timer = window.setTimeout(reveal, ms)
})
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <div ref="root" class="fusion" :class="`flair-${tier}`" :style="{ '--ms': `${ms}ms` }" aria-hidden="true" @click="skip">
    <template v-if="!revealed">
      <span class="fusion-glow" />
      <span class="fusion-spin">
        <span v-for="k in 3" :key="k" class="arm" :style="{ '--k': k - 1 }">
          <img :src="itemUrl(from)" alt="" draggable="false" />
        </span>
      </span>
    </template>
    <template v-else>
      <span class="fusion-flash" />
      <span v-if="tier === 'legendary'" class="fusion-rays" />
      <span v-for="n in effects.rings" :key="`r${n}`" class="fusion-ring" :style="{ '--i': n - 1 }" />
      <span
        v-for="n in effects.sparks"
        :key="`s${n}`"
        class="fusion-spark"
        :style="{ '--a': `${(360 / effects.sparks) * n}deg`, '--i': n % 3 }"
      />
      <span
        v-for="n in effects.confetti"
        :key="`c${n}`"
        class="fusion-confetti"
        :style="{ left: `${(n * 53) % 100}%`, '--i': n % 9, '--h': (n * 47) % 360 }"
      />
      <img class="fusion-result" :src="itemUrl(to)" alt="" draggable="false" />
    </template>
  </div>
</template>
