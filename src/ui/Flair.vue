<script setup lang="ts">
import { computed } from 'vue'
import { SPECIES } from '../core/species'
import type { Rarity } from '../core/types'
import { iconUrl, type Icon } from './sprites'

const props = defineProps<{
  tier: Rarity
  /** `hatch` : l'éclosion ; `trick` : une joie ou un tour ; `trail` : la traînée de la marche. */
  kind: 'hatch' | 'trick' | 'trail'
  facingLeft?: boolean
  /** Durée de l'éclatement. */
  ms?: number
}>()

/** Tout ce qui compose chaque effet ; une rareté en montre plus que la précédente. */
const HATCH: Record<Rarity, { rings: number; shards: number; sparks: number; confetti: number; paws: number }> = {
  common: { rings: 0, shards: 6, sparks: 4, confetti: 0, paws: 0 },
  rare: { rings: 1, shards: 8, sparks: 8, confetti: 0, paws: 0 },
  epic: { rings: 2, shards: 10, sparks: 12, confetti: 12, paws: 0 },
  legendary: { rings: 3, shards: 12, sparks: 16, confetti: 28, paws: 0 },
  unique: { rings: 4, shards: 14, sparks: 12, confetti: 40, paws: 8 },
}
const TRICK: Record<Rarity, Icon[]> = {
  common: [],
  rare: ['spark', 'spark', 'spark'],
  epic: ['spark', 'note', 'spark', 'heart', 'spark'],
  legendary: ['spark', 'spark', 'heart', 'spark', 'spark', 'heart', 'spark', 'spark'],
  unique: ['fly', 'heart', 'stink', 'poop', 'fly', 'heart', 'stink', 'spark', 'fly', 'heart'],
}

const show = computed(() => HATCH[props.tier])
</script>

<template>
  <div
    class="flair"
    :class="[`flair-${tier}`, `flair-${kind}`, { 'flair-left': facingLeft }]"
    :style="ms ? { '--ms': `${ms}ms` } : undefined"
    aria-hidden="true"
  >
    <template v-if="kind === 'hatch'">
      <span v-if="tier !== 'common' && tier !== 'rare'" class="flash" />
      <span v-if="tier === 'legendary' || tier === 'unique'" class="rays" />
      <span v-for="n in show.rings" :key="`r${n}`" class="ring" :style="{ '--i': n - 1 }" />
      <span v-for="n in show.shards" :key="`s${n}`" class="shard" :style="{ '--a': `${(360 / show.shards) * n}deg` }" />
      <img
        v-for="n in show.sparks"
        :key="`p${n}`"
        class="burst"
        :src="iconUrl('spark')"
        :style="{ '--a': `${(360 / show.sparks) * n + 15}deg`, '--i': n % 3 }"
        alt=""
      />
      <span
        v-for="n in show.confetti"
        :key="`c${n}`"
        class="confetti"
        :style="{ left: `${(n * 53) % 220 - 38}px`, '--i': n % 9, '--h': (n * 47) % 360 }"
      />
      <span v-for="n in show.paws" :key="`w${n}`" class="paw" :style="{ '--a': `${(360 / show.paws) * n}deg`, '--i': n }" />
      <template v-if="tier === 'unique'">
        <img v-for="n in 6" :key="`f${n}`" class="swarm" :src="iconUrl(n % 2 ? 'fly' : 'stink')" :style="{ '--a': `${60 * n}deg`, '--i': n }" alt="" />
        <strong class="banner">{{ SPECIES.dog.fixedName }}</strong>
      </template>
    </template>
    <template v-else-if="kind === 'trick'">
      <span v-if="tier !== 'rare'" class="ring" />
      <span v-else class="ring thin" />
      <img
        v-for="(icon, n) in TRICK[tier]"
        :key="n"
        class="burst"
        :src="iconUrl(icon)"
        :style="{ '--a': `${(360 / TRICK[tier].length) * n}deg`, '--i': n % 3 }"
        alt=""
      />
    </template>
    <template v-else>
      <span v-for="n in 4" :key="n" class="step" :style="{ '--i': n - 1 }" />
    </template>
  </div>
</template>
