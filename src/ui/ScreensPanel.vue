<script setup lang="ts">
import { t } from '../i18n'
import { screenName, type World } from '../core/world'

const props = defineProps<{ world: World; me: string }>()
const emit = defineEmits<{ arrange: [screens: string[]] }>()

function move(index: number, by: number) {
  const ids = props.world.screens.map((s) => s.id)
  ;[ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!]
  emit('arrange', ids)
}
</script>

<template>
  <h3>{{ t('Écrans, de gauche à droite', 'Screens, left to right', 'Bildschirme, von links nach rechts') }}</h3>
  <div v-for="(s, i) in world.screens" :key="s.id" class="row">
    <button :aria-label="t('Vers la gauche', 'Move left', 'Nach links')" :disabled="i === 0" @click="move(i, -1)">◀</button>
    <span>{{ screenName(world.screens, s.id) }}{{ s.id === me ? t(' (cet écran)', ' (this screen)', ' (dieser Bildschirm)') : '' }}</span>
    <button
      :aria-label="t('Vers la droite', 'Move right', 'Nach rechts')"
      :disabled="i === world.screens.length - 1"
      @click="move(i, 1)"
    >
      ▶
    </button>
  </div>
  <p class="note">
    {{
      t(
        "Les créatures passent d'un écran à son voisin par les bords.",
        'Creatures move to the neighbouring screen through the edges.',
        'Die Kreaturen wechseln über den Rand auf den Nachbarbildschirm.',
      )
    }}
  </p>
</template>
