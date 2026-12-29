<script setup lang="ts">
import { computed } from 'vue'
import { stageFor } from '../core/rules'
import { SPECIES } from '../core/species'
import type { Creature } from '../core/types'
import { STAGES, VARIANTS } from './labels'
import Portrait from './Portrait.vue'
import { iconUrl, type AnimationName } from './sprites'

/** La créature d'un ami : on joue avec elle ou on la renvoie, ses jauges restent chez son maître. */
const props = defineProps<{ creature: Creature; owner: string }>()
const emit = defineEmits<{ interact: [name: AnimationName]; dismiss: [] }>()

const stage = computed(() => stageFor(props.creature.xp))
</script>

<template>
  <div class="hero" :class="stage !== 'egg' && `rarity-${creature.variant}`">
    <div class="frame">
      <Portrait :species="creature.species" :stage="stage" :variant="creature.variant" :shell="creature.shell" />
    </div>
    <div>
      <h2>{{ stage === 'egg' ? 'Un œuf mystérieux' : SPECIES[creature.species].name }}</h2>
      <p v-if="stage !== 'egg'" class="chips">
        <span class="chip">{{ STAGES[stage] }}</span>
        <span class="chip tint">Variante {{ VARIANTS[creature.variant] }}</span>
      </p>
      <p class="status">En visite, de la part de {{ owner }}</p>
    </div>
  </div>
  <div v-if="stage !== 'egg'" class="care">
    <button @click="emit('interact', 'eat')"><img :src="iconUrl('apple')" alt="" />Friandise</button>
    <button @click="emit('interact', 'play')">
      <img :src="iconUrl('ball')" alt="" />Lancer la balle
    </button>
    <button @click="emit('interact', 'joy')"><img :src="iconUrl('heart')" alt="" />Caresser</button>
  </div>
  <button @click="emit('dismiss')">Renvoyer chez {{ owner }}</button>
</template>
