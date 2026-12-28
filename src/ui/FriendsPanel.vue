<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Action } from '../core/actions'
import type { Friend } from '../core/friends'
import type { GameState } from '../core/types'

const props = defineProps<{ state: GameState; code: string; friends: Friend[] }>()
const emit = defineEmits<{ act: [action: Action] }>()

const added = ref('')
const valid = computed(() => /^[0-9a-f]{12}$/.test(added.value.trim()))
function add() {
  if (!valid.value || added.value.trim() === props.code) return
  emit('act', { kind: 'friend', code: added.value.trim(), friend: true })
  added.value = ''
}
const nameOf = (code: string) => props.friends.find((f) => f.code === code)
</script>

<template>
  <h2>Amis</h2>
  <p v-if="!code" class="note">
    Les amis passent par le serveur : active d'abord la synchro dans Réglages.
  </p>
  <template v-else>
    <label>
      Mon pseudo
      <input
        :value="state.name"
        maxlength="20"
        @change="emit('act', { kind: 'name', name: ($event.target as HTMLInputElement).value })"
      />
    </label>
    <label>
      Mon code d'ami, à leur donner
      <input :value="code" readonly @focus="($event.target as HTMLInputElement).select()" />
    </label>
    <label>Code d'un ami <input v-model="added" maxlength="12" @keyup.enter="add" /></label>
    <button :disabled="!valid" @click="add">Ajouter</button>
    <div v-for="f in state.friends" :key="f" class="row">
      <span class="friend">
        {{ nameOf(f) ? nameOf(f)!.name || 'Ami sans pseudo' : `${f} : en attente` }}
      </span>
      <button @click="emit('act', { kind: 'friend', code: f, friend: false })">Retirer</button>
    </div>
    <p class="note">
      Quand vous vous êtes ajoutés tous les deux, envoyez-vous vos créatures depuis l'onglet
      Compagnon (« Envoyer vers »). Ils voient ton pseudo et l'apparence de tes créatures affichées, rien d'autre.
    </p>
  </template>
</template>
