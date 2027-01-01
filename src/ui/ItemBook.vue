<script setup lang="ts">
import { computed } from 'vue'
import { itemBook, type Section } from '../core/book'
import { ACCESSORIES, isAccessory, isSpecial, itemName, itemRarity, isSlot, type ItemId } from '../core/items'
import { isPlace, PLACES, trioComplete, type Place } from '../core/outings'
import type { GameState } from '../core/types'
import { t } from '../i18n'
import { itemTier, SLOT_NAMES } from './labels'
import { itemUrl } from './sprites'

const props = defineProps<{ state: GameState; kind: 'objects' | 'cosmetics' }>()

const sections = computed(() => itemBook(props.state, props.kind))
const entries = computed(() => sections.value.flatMap((s) => s.entries))
const found = computed(() => entries.value.filter((e) => e.found).length)

const heading = (key: Section['key']) =>
  isSlot(key) ? SLOT_NAMES[key] : isPlace(key) ? PLACES[key].name : t('Par fusion', 'From fusing', 'Durch Verschmelzen')

const places = Object.keys(PLACES) as Place[]
/** Comment avoir un cosmétique qu'on n'a pas encore. */
function source(id: ItemId) {
  if (!isAccessory(id)) return ''
  const from = ACCESSORIES[id].source
  if (from === 'fusion') return t('Fusion', 'Fusing', 'Verschmelzen')
  const where = places.filter((p) =>
    from === 'trio' ? PLACES[p].reward === id : (PLACES[p].accessories as ItemId[]).includes(id),
  )
  const names = where.map((p) => PLACES[p].name).join(', ')
  return from === 'trio' ? t(`Trio : ${names}`, `Trio: ${names}`, `Trio: ${names}`) : names
}
/** Où en est le trio d'un lieu, sous ses trois souvenirs. */
function trio(place: Place) {
  const reward = itemName(PLACES[place].reward)
  if (props.state.trios.includes(place))
    return t(`Trio réuni : ${reward} ★ obtenu.`, `Trio complete: ${reward} ★ earned.`, `Trio vollständig: ${reward} ★ erhalten.`)
  return trioComplete(props.state, place)
    ? t(
        `Trio réuni : la prochaine sortie ici rapporte son cosmétique ★.`,
        `Trio complete: the next outing here brings back its ★ cosmetic.`,
        `Trio vollständig: Der nächste Ausflug hierher bringt sein ★-Kosmetik mit.`,
      )
    : t(
        'Réunis les trois pour le cosmétique ★ de ce lieu.',
        'Collect all three for this place’s ★ cosmetic.',
        'Sammle alle drei für das ★-Kosmetik dieses Ortes.',
      )
}
</script>

<template>
  <h2>
    {{
      kind === 'objects'
        ? t('Carnet des objets', 'Item album', 'Album der Gegenstände')
        : t('Carnet des cosmétiques', 'Cosmetics album', 'Kosmetik-Album')
    }}
  </h2>
  <p class="note">{{ found }} / {{ entries.length }}</p>
  <template v-for="s in sections" :key="s.key">
    <h3>{{ heading(s.key) }}</h3>
    <p v-if="isPlace(s.key)" class="note">{{ trio(s.key) }}</p>
    <ul class="book">
      <li
        v-for="e in s.entries"
        :key="e.id"
        :class="[`rarity-${itemRarity(e.id)}`, { missing: !e.found, special: isSpecial(e.id) }]"
      >
        <img class="thing" :src="itemUrl(e.id)" alt="" />
        <strong>{{ e.found ? itemName(e.id) : '???' }}</strong>
        <small class="tier">{{ itemTier(e.id) }}</small>
        <small v-if="source(e.id)">{{ source(e.id) }}</small>
      </li>
    </ul>
  </template>
</template>
