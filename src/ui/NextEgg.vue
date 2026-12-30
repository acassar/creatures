<script setup lang="ts">
/** Où en est le prochain œuf, et ce qui le fait avancer. */
import { computed } from 'vue'
import {
  AUTO_XP_PER_DAY,
  DAILY_BONUS_XP,
  EGG_EVERY_XP,
  EGG_ODDS,
  MAX_CREATURES,
  OUTING_EGG_ODDS,
  xpToNextEgg,
} from '../core/rules'
import type { GameState } from '../core/types'
import { lang, t } from '../i18n'
import DayXp from './DayXp.vue'
import { EGG_TIERS } from './labels'
import { eggUrl } from './sprites'

const props = defineProps<{ state: GameState }>()

const full = computed(() => props.state.creatures.length >= MAX_CREATURES)
const left = computed(() => xpToNextEgg(props.state.playerXp))
const done = computed(() => Math.max(0, EGG_EVERY_XP - left.value))
const percent = computed(() => Math.floor((done.value / EGG_EVERY_XP) * 100))
/** Jours restants en prenant tout, et sans rien faire. */
const fast = computed(() => Math.ceil(left.value / (AUTO_XP_PER_DAY + DAILY_BONUS_XP)))
const slow = computed(() => Math.ceil(left.value / AUTO_XP_PER_DAY))
const chances = computed(() =>
  EGG_ODDS.map(([rarity, odds]) => `${EGG_TIERS[rarity]} ${odds} %`).join(', '),
)
const outing = (odds: number) => (Math.round(odds * 1000) / 10).toLocaleString(lang())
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
    <p>
      {{
        t(
          `Encore ${left} XP : environ ${fast} j en prenant tout, ${slow} j sans rien faire.`,
          `${left} XP to go: about ${fast} d if you get everything, ${slow} d doing nothing.`,
          `Noch ${left} XP: etwa ${fast} T, wenn du alles holst, ${slow} T ohne Zutun.`,
        )
      }}
    </p>
  </template>

  <h3>{{ t("Aujourd'hui", 'Today', 'Heute') }}</h3>
  <DayXp :state="state" />

  <h3>{{ t('Raretés des œufs', 'Egg rarities', 'Seltenheit der Eier') }}</h3>
  <p class="note">
    {{
      t(
        `${chances}. Plus l'œuf est rare, plus l'espèce et les couleurs ont de chances de l'être.`,
        `${chances}. The rarer the egg, the better the odds of a rare species and colours.`,
        `${chances}. Je seltener das Ei, desto eher sind Art und Farben selten.`,
      )
    }}
  </p>
  <p class="note">
    {{
      t(
        `Une sortie peut aussi rapporter un œuf : jardin ${outing(OUTING_EGG_ODDS.garden)} %, forêt ${outing(OUTING_EGG_ODDS.forest)} %, plage ${outing(OUTING_EGG_ODDS.beach)} % (un par semaine au plus).`,
        `An outing can also bring back an egg: garden ${outing(OUTING_EGG_ODDS.garden)}%, forest ${outing(OUTING_EGG_ODDS.forest)}%, beach ${outing(OUTING_EGG_ODDS.beach)}% (one a week at most).`,
        `Ein Ausflug kann auch ein Ei bringen: Garten ${outing(OUTING_EGG_ODDS.garden)} %, Wald ${outing(OUTING_EGG_ODDS.forest)} %, Strand ${outing(OUTING_EGG_ODDS.beach)} % (höchstens eines pro Woche).`,
      )
    }}
  </p>
</template>
