<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { t } from '../i18n'

/** Un texte à recopier ailleurs (lien, code d'ami), sans avoir à le sélectionner. */
const props = defineProps<{ label: string; value: string }>()
const field = ref<HTMLInputElement>()
const copied = ref(false)
let timer: number | undefined
async function copy() {
  try {
    await navigator.clipboard.writeText(props.value)
  } catch {
    // Page en http ou autorisation refusée : l'ancienne façon.
    field.value!.select()
    if (!document.execCommand('copy')) return
  }
  copied.value = true
  window.clearTimeout(timer)
  timer = window.setTimeout(() => (copied.value = false), 2000)
}
onUnmounted(() => window.clearTimeout(timer))
</script>

<template>
  <label>
    {{ label }}
    <span class="copy">
      <input
        ref="field"
        :value="value"
        type="text"
        readonly
        @focus="($event.target as HTMLInputElement).select()"
      />
      <button type="button" @click="copy">{{ copied ? t('Copié !', 'Copied!', 'Kopiert!') : t('Copier', 'Copy', 'Kopieren') }}</button>
    </span>
  </label>
</template>
