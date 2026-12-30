<script setup lang="ts">
/** Les gains d'XP du jour, source par source : ce qui reste à faire pour tout avoir. */
import { computed } from 'vue'
import { dayFor, localDate } from '../core/game'
import {
  AUTO_XP_PER_DAY,
  CARE_XP,
  DAILY_BONUS_XP,
  DAILY_CAPS,
  MEETING_XP,
  OUTING_XP,
  TREAT_XP,
} from '../core/rules'
import type { GameState } from '../core/types'
import { t } from '../i18n'

const props = defineProps<{ state: GameState }>()

const today = computed(() => dayFor(props.state, localDate(new Date())))
const rows = computed(() => {
  const { xp } = today.value
  return [
    {
      label: t('Soins', 'Care', 'Pflege'),
      value: xp.care,
      max: DAILY_CAPS.care,
      how: t(
        `${CARE_XP} XP quand tu nourris ou fais jouer une créature qui le réclame (jauge sous 30 %).`,
        `${CARE_XP} XP when you feed or play with a creature that asks for it (gauge below 30%).`,
        `${CARE_XP} XP, wenn du eine Kreatur fütterst oder mit ihr spielst, die darum bittet (Anzeige unter 30 %).`,
      ),
    },
    {
      label: t('Sorties', 'Outings', 'Ausflüge'),
      value: xp.outings,
      max: DAILY_CAPS.outings,
      how: t(
        `Au retour : jardin ${OUTING_XP.garden}, forêt ${OUTING_XP.forest}, plage ${OUTING_XP.beach} XP.`,
        `On return: garden ${OUTING_XP.garden}, forest ${OUTING_XP.forest}, beach ${OUTING_XP.beach} XP.`,
        `Bei der Rückkehr: Garten ${OUTING_XP.garden}, Wald ${OUTING_XP.forest}, Strand ${OUTING_XP.beach} XP.`,
      ),
    },
    {
      label: t('Amis', 'Friends', 'Freunde'),
      value: xp.friends,
      max: DAILY_CAPS.friends,
      how: t(
        `Rencontre : ${MEETING_XP} XP (une par ami). Friandise d'un ami mangée : ${TREAT_XP} XP.`,
        `Meeting: ${MEETING_XP} XP (one per friend). Eating a friend's treat: ${TREAT_XP} XP.`,
        `Begegnung: ${MEETING_XP} XP (eine pro Freund). Leckerli eines Freundes: ${TREAT_XP} XP.`,
      ),
    },
  ]
})
const total = computed(() => rows.value.reduce((sum, r) => sum + r.value, 0))
const percent = (value: number, max: number) => `${Math.min(100, (value / max) * 100)}%`
</script>

<template>
  <div class="gauge xp" :class="{ full: total >= DAILY_BONUS_XP }">
    <strong>{{ t('Gagné aujourd’hui', 'Earned today', 'Heute verdient') }}</strong>
    <strong>{{ total }} / {{ DAILY_BONUS_XP }} XP</strong>
    <div class="track" role="meter" :aria-label="t('XP gagnée aujourd’hui', 'XP earned today', 'Heute verdiente XP')" :aria-valuenow="total" :aria-valuemax="DAILY_BONUS_XP">
      <i :style="{ width: percent(total, DAILY_BONUS_XP) }" />
    </div>
  </div>
  <p class="note">
    {{
      total >= DAILY_BONUS_XP
        ? t('✓ Tout est pris pour aujourd’hui.', '✓ All of today’s XP is in.', '✓ Heute ist alles geholt.')
        : t(
            `Encore ${DAILY_BONUS_XP - total} XP à prendre avant minuit.`,
            `${DAILY_BONUS_XP - total} XP still to get before midnight.`,
            `Noch ${DAILY_BONUS_XP - total} XP bis Mitternacht zu holen.`,
          )
    }}
  </p>
  <template v-for="r in rows" :key="r.label">
    <div class="gauge xp" :class="{ full: r.value >= r.max }">
      <span>{{ r.value >= r.max ? '✓ ' : '' }}{{ r.label }}</span>
      <span>{{ r.value }} / {{ r.max }} XP</span>
      <div class="track" role="meter" :aria-label="r.label" :aria-valuenow="r.value" :aria-valuemax="r.max">
        <i :style="{ width: percent(r.value, r.max) }" />
      </div>
    </div>
    <p class="note how">{{ r.how }}</p>
  </template>
  <p class="note">
    {{
      t(
        `En plus, ${AUTO_XP_PER_DAY} XP par jour arrivent tout seuls, même appli fermée.`,
        `On top of that, ${AUTO_XP_PER_DAY} XP a day arrive on their own, even with the app closed.`,
        `Dazu kommen ${AUTO_XP_PER_DAY} XP am Tag von selbst, auch bei geschlossener App.`,
      )
    }}
  </p>
</template>
