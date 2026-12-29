<script setup lang="ts">
/** Où en est le prochain œuf, et ce qui le fait avancer. */
import { computed } from 'vue'
import { dayFor, localDate } from '../core/game'
import {
  DAILY_ACTIVITY_XP,
  DAILY_MEETINGS,
  DAILY_SUCCESSES,
  EGG_EVERY_XP,
  MAX_CREATURES,
  MEETING_XP,
  SUCCESS_XP,
  VISIT_EVERY_MS,
  VISIT_XP,
  xpToNextEgg,
} from '../core/rules'
import type { GameState } from '../core/types'
import { t } from '../i18n'
import { eggUrl } from './sprites'

const props = defineProps<{
  state: GameState
  /** Partie sans PC, sur le téléphone. */
  solo: boolean
}>()

const full = computed(() => props.state.creatures.length >= MAX_CREATURES)
const left = computed(() => xpToNextEgg(props.state.playerXp))
const done = computed(() => EGG_EVERY_XP - left.value)
const percent = computed(() => Math.floor((done.value / EGG_EVERY_XP) * 100))
const today = computed(() => dayFor(props.state, localDate(new Date())))
const hours = VISIT_EVERY_MS / 3_600_000
</script>

<template>
  <h2>{{ t('Prochain œuf', 'Next egg', 'Nächstes Ei') }}</h2>
  <p v-if="full" class="note">
    {{
      t(
        `Tes ${MAX_CREATURES} places sont prises : aucun œuf ne peut arriver.`,
        `All ${MAX_CREATURES} places are taken: no egg can arrive.`,
        `Alle ${MAX_CREATURES} Plätze sind belegt: Es kann kein Ei kommen.`,
      )
    }}
  </p>
  <template v-else>
    <span class="next-egg" aria-hidden="true" :style="{ backgroundImage: `url('${eggUrl(0)}')` }" />
    <div class="gauge xp">
      <span>{{ done }} / {{ EGG_EVERY_XP }} XP</span>
      <span>{{ percent }} %</span>
      <div
        class="track"
        role="meter"
        :aria-label="t('Prochain œuf', 'Next egg', 'Nächstes Ei')"
        :aria-valuenow="done"
        :aria-valuemax="EGG_EVERY_XP"
      >
        <i :style="{ width: `${percent}%` }" />
      </div>
    </div>
    <p>{{ t(`Encore ${left} XP.`, `${left} XP to go.`, `Noch ${left} XP.`) }}</p>

    <h3>{{ t("Aujourd'hui", 'Today', 'Heute') }}</h3>
    <div class="gauge xp">
      <span>{{ solo ? t('Visites et temps passé', 'Visits and time together', 'Besuche und gemeinsame Zeit') : t('Activité', 'Activity', 'Aktivität') }}</span>
      <span>{{ Math.floor(today.activityXp) }} / {{ DAILY_ACTIVITY_XP }} XP</span>
      <div
        class="track"
        role="meter"
        :aria-label="t('XP du jour', 'XP today', 'XP heute')"
        :aria-valuenow="Math.floor(today.activityXp)"
        :aria-valuemax="DAILY_ACTIVITY_XP"
      >
        <i :style="{ width: `${Math.min(100, (today.activityXp / DAILY_ACTIVITY_XP) * 100)}%` }" />
      </div>
    </div>
    <p v-if="solo" class="note">
      {{
        t(
          `Une visite toutes les ${hours} heures donne ${VISIT_XP} XP, et chaque minute passée ici 1 XP.`,
          `A visit every ${hours} hours gives ${VISIT_XP} XP, and each minute spent here 1 XP.`,
          `Ein Besuch alle ${hours} Stunden gibt ${VISIT_XP} XP, jede Minute hier 1 XP.`,
        )
      }}
    </p>
    <p v-else class="note">
      {{
        t(
          `Chaque minute d'activité donne 1 XP. Réussites (commits, tâches) : ${today.successes} / ${DAILY_SUCCESSES}, ${SUCCESS_XP} XP chacune en plus.`,
          `Each active minute gives 1 XP. Successes (commits, tasks): ${today.successes} / ${DAILY_SUCCESSES}, ${SUCCESS_XP} extra XP each.`,
          `Jede aktive Minute gibt 1 XP. Erfolge (Commits, Aufgaben): ${today.successes} / ${DAILY_SUCCESSES}, je ${SUCCESS_XP} XP zusätzlich.`,
        )
      }}
    </p>
    <p class="note">
      {{
        t(
          `Une rencontre avec un ami donne aussi ${MEETING_XP} XP (${DAILY_MEETINGS} par jour au plus, une par ami) : ${today.met.length} / ${DAILY_MEETINGS} aujourd'hui.`,
          `Meeting a friend also gives ${MEETING_XP} XP (${DAILY_MEETINGS} a day at most, one per friend): ${today.met.length} / ${DAILY_MEETINGS} today.`,
          `Eine Begegnung mit Freunden gibt auch ${MEETING_XP} XP (höchstens ${DAILY_MEETINGS} am Tag, eine pro Freund): heute ${today.met.length} / ${DAILY_MEETINGS}.`,
        )
      }}
    </p>
    <p class="note">
      {{
        t(
          "Les soins font grandir tes créatures, mais ne comptent pas pour l'œuf.",
          'Care helps your creatures grow, but does not count towards the egg.',
          'Pflege lässt deine Kreaturen wachsen, zählt aber nicht für das Ei.',
        )
      }}
    </p>
  </template>
</template>
