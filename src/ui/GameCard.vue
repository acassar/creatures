<script setup lang="ts">
/** Une partie en bref : pseudo, créatures, œufs, XP. */
import { computed } from 'vue'
import { stageFor } from '../core/rules'
import type { GameState } from '../core/types'
import { lang, t } from '../i18n'

const props = defineProps<{ state: GameState; label?: string; xp?: boolean }>()

const content = computed(() => {
  const eggs = props.state.creatures.filter((c) => stageFor(c.xp) === 'egg').length
  const born = props.state.creatures.length - eggs
  return [
    born && (born > 1 ? t(`${born} créatures`, `${born} creatures`, `${born} Kreaturen`) : t('1 créature', '1 creature', '1 Kreatur')),
    eggs && (eggs > 1 ? t(`${eggs} œufs`, `${eggs} eggs`, `${eggs} Eier`) : t('1 œuf', '1 egg', '1 Ei')),
    props.xp && `${Math.round(props.state.playerXp).toLocaleString(lang())} XP`,
  ]
    .filter(Boolean)
    .join(' · ')
})
</script>

<template>
  <div class="game-card">
    <strong v-if="label">{{ label }}</strong>
    <strong v-if="state.name">{{ state.name }}</strong>
    <span>{{ content }}</span>
    <slot />
  </div>
</template>
