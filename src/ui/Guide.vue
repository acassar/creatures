<script setup lang="ts">
/**
 * L'aide-mémoire : XP, œufs, raretés. Les chiffres viennent des règles, sauf les
 * durées du catalogue, issues de simulations. Les créatures n'y sont que des
 * silhouettes sans nom, à découvrir en jouant ; la mystère n'est qu'un « ? ».
 */
import { commonBeforeUnique, oneIn, overall } from '../core/guide'
import { PLACES, type Place } from '../core/outings'
import {
  AUTO_XP_PER_DAY,
  CARE_POINTS_PER_XP,
  DAILY_BONUS_XP,
  DAILY_CAPS,
  EGG_EVERY_XP,
  EGG_ODDS,
  FIRST_HATCH_MS,
  HATCH_MS,
  MAX_SHOWN,
  MEETING_XP,
  OUTING_EGG_EVERY_MS,
  OUTING_EGG_ODDS,
  OUTING_XP,
  RARITY_ODDS,
  STAGES as AGES,
  STAGE_XP,
  TREAT_XP,
  UNIQUE_ODDS,
} from '../core/rules'
import { ALL_SPECIES, SPECIES, isUnique } from '../core/species'
import type { Variant } from '../core/types'
import { lang, t } from '../i18n'
import { EGG_NAMES, RARITIES, STAGES, VARIANTS } from './labels'
import Portrait from './Portrait.vue'

const num = (n: number, digits = 0) => n.toLocaleString(lang(), { maximumFractionDigits: digits })
const pct = (n: number, digits = 0) => `${num(n, digits)} %`

const daily = AUTO_XP_PER_DAY + DAILY_BONUS_XP
const places = Object.keys(PLACES) as Place[]
const tiers = EGG_ODDS.map(([egg]) => egg)
const shown = ALL_SPECIES.filter((s) => !isUnique(s))
const rarityGroups = tiers.map((r) => ({ rarity: r, species: shown.filter((s) => SPECIES[s].rarity === r) }))
// La créature mystère ne vient qu’une fois : une seule case pour elle.
const boxes = shown.length * tiers.length + (ALL_SPECIES.length - shown.length)
const each = (r: Variant, count: number) => (r === 'common' ? commonBeforeUnique() : overall(r)) / count
</script>

<template>
  <div class="guide">
    <h2>{{ t('Guide', 'Guide', 'Anleitung') }}</h2>

    <section>
      <h3>{{ t(`${daily} XP par jour`, `${daily} XP a day`, `${daily} XP pro Tag`) }}</h3>
      <p class="note">
        {{
          t(
            `Pareil sur PC et sur téléphone, compté une fois pour la partie. Chaque créature affichée (${MAX_SHOWN} au plus) reçoit tout.`,
            `The same on PC and phone, counted once per game. Every creature on screen (${MAX_SHOWN} at most) gets all of it.`,
            `Auf PC und Handy gleich, einmal pro Spielstand gezählt. Jede sichtbare Kreatur (höchstens ${MAX_SHOWN}) bekommt alles.`,
          )
        }}
      </p>
      <dl class="guide-list">
        <dt>{{ num(AUTO_XP_PER_DAY) }}</dt>
        <dd>{{ t('Tout seul, même application fermée.', 'On its own, even with the app closed.', 'Von allein, auch bei geschlossener App.') }}</dd>
        <dt>{{ num(DAILY_CAPS.care) }}</dt>
        <dd>
          {{
            t(
              `Soins : 1 XP pour ${CARE_POINTS_PER_XP} points de jauge remplis.`,
              `Care: 1 XP for every ${CARE_POINTS_PER_XP} gauge points filled.`,
              `Pflege: 1 XP für je ${CARE_POINTS_PER_XP} aufgefüllte Punkte der Anzeige.`,
            )
          }}
        </dd>
        <dt>{{ num(DAILY_CAPS.outings) }}</dt>
        <dd>
          {{ t('Sorties, au retour :', 'Outings, on return:', 'Ausflüge, bei der Rückkehr:') }}
          <template v-for="(p, i) in places" :key="p">{{ i ? ', ' : ' ' }}{{ PLACES[p].where }} {{ OUTING_XP[p] }}</template>.
          {{ t('Une seule créature en sortie à la fois.', 'One creature out at a time.', 'Immer nur eine Kreatur auf Ausflug.') }}
        </dd>
        <dt>{{ num(DAILY_CAPS.friends) }}</dt>
        <dd>
          {{
            t(
              `Amis : rencontre ${MEETING_XP} (une par ami et par jour), friandise mangée ${TREAT_XP}.`,
              `Friends: meeting ${MEETING_XP} (one per friend a day), eating a treat ${TREAT_XP}.`,
              `Freunde: Treffen ${MEETING_XP} (eines pro Freund und Tag), Leckerli fressen ${TREAT_XP}.`,
            )
          }}
        </dd>
      </dl>
    </section>

    <section>
      <h3>{{ t('Les œufs', 'Eggs', 'Die Eier') }}</h3>
      <p>
        <strong>{{ t(`1 œuf tous les ${num(EGG_EVERY_XP)} XP.`, `1 egg every ${num(EGG_EVERY_XP)} XP.`, `1 Ei alle ${num(EGG_EVERY_XP)} XP.`) }}</strong>
        {{
          t(
            `${Math.ceil(EGG_EVERY_XP / daily)} jours en prenant tout, ${Math.ceil(EGG_EVERY_XP / AUTO_XP_PER_DAY)} sans rien faire.`,
            `${Math.ceil(EGG_EVERY_XP / daily)} days if you collect everything, ${Math.ceil(EGG_EVERY_XP / AUTO_XP_PER_DAY)} doing nothing.`,
            `${Math.ceil(EGG_EVERY_XP / daily)} Tage, wenn du alles holst, ${Math.ceil(EGG_EVERY_XP / AUTO_XP_PER_DAY)} ganz ohne Zutun.`,
          )
        }}
      </p>
      <p>
        {{
          t(
            `Une sortie peut aussi en rapporter un, au plus un tous les ${OUTING_EGG_EVERY_MS / 86_400_000} jours :`,
            `An outing can bring one too, at most one every ${OUTING_EGG_EVERY_MS / 86_400_000} days:`,
            `Ein Ausflug kann auch eines bringen, höchstens eines alle ${OUTING_EGG_EVERY_MS / 86_400_000} Tage:`,
          )
        }}
        <template v-for="(p, i) in places" :key="p">{{ i ? ', ' : ' ' }}{{ PLACES[p].where }} {{ pct(OUTING_EGG_ODDS[p] * 100, 1) }}</template>.
      </p>
      <p class="note">
        {{
          t(
            `Au début, tu choisis entre trois œufs. Un œuf affiché éclot tout seul en ${HATCH_MS / 3_600_000} heure (le premier en ${FIRST_HATCH_MS / 60_000} minute). Autant de créatures que tu veux, ${MAX_SHOWN} affichées au plus. Un œuf pas encore éclos peut s'offrir à un ami.`,
            `At the start you pick one of three eggs. An egg on screen hatches by itself in ${HATCH_MS / 3_600_000} hour (the first one in ${FIRST_HATCH_MS / 60_000} minute). As many creatures as you like, ${MAX_SHOWN} on screen at most. An unhatched egg can be given to a friend.`,
            `Am Anfang wählst du eines von drei Eiern. Ein sichtbares Ei schlüpft von allein nach ${HATCH_MS / 3_600_000} Stunde (das erste nach ${FIRST_HATCH_MS / 60_000} Minute). So viele Kreaturen wie du willst, höchstens ${MAX_SHOWN} sichtbar. Ein noch nicht geschlüpftes Ei kannst du verschenken.`,
          )
        }}
      </p>
    </section>

    <section>
      <h3>{{ t('Raretés des œufs', 'Egg rarities', 'Seltenheit der Eier') }}</h3>
      <p class="note">
        {{
          t(
            "La rareté de l'œuf règle les chances de l'espèce comme celles des couleurs.",
            'The egg rarity sets the odds of both the species and the colours.',
            'Die Seltenheit des Eis bestimmt die Chancen für Art und Farben.',
          )
        }}
      </p>
      <div v-for="[egg, p] in EGG_ODDS" :key="egg" :class="['guide-tier', `rarity-${egg}`]">
        <Portrait species="cat" stage="egg" variant="common" :egg="egg" />
        <div>
          <strong>{{ EGG_NAMES[egg] }} · {{ pct(p) }}</strong>
          <span class="guide-odds" aria-hidden="true">
            <i v-for="[r, q] in RARITY_ODDS[egg]" :key="r" :class="`rarity-${r}`" :style="{ width: `${q}%` }" />
          </span>
          <!-- Les colonnes suivent les parts de la barre, sans jamais rogner un nombre. -->
          <span class="guide-nums" :style="{ gridTemplateColumns: RARITY_ODDS[egg].map(([, q]) => `${q}fr`).join(' ') }">
            <span v-for="[r, q] in RARITY_ODDS[egg]" :key="r" :class="`rarity-${r}`" :title="RARITIES[r]">{{ pct(q) }}</span>
          </span>
        </div>
      </div>
      <p class="guide-key">
        <span v-for="r in tiers" :key="r" :class="`rarity-${r}`">{{ RARITIES[r] }}</span>
      </p>
    </section>

    <section>
      <h3>{{ t('Espèces', 'Species', 'Arten') }}</h3>
      <p class="note">
        {{
          t(
            'Chances moyennes, tous œufs confondus. Une espèce rare peut ne jamais venir.',
            'Average odds across all eggs. A rare species may never show up.',
            'Durchschnittliche Chancen über alle Eier. Eine seltene Art kommt vielleicht nie.',
          )
        }}
      </p>
      <div v-for="g in rarityGroups" :key="g.rarity" :class="`rarity-${g.rarity}`">
        <p>
          <span class="chip tint">{{ RARITIES[g.rarity] }}</span>
          {{ t(`${pct(each(g.rarity, g.species.length))} chacune`, `${pct(each(g.rarity, g.species.length))} each`, `je ${pct(each(g.rarity, g.species.length))}`) }}
        </p>
        <ul class="guide-grid">
          <li v-for="s in g.species" :key="s">
            <Portrait class="guide-shadow" :species="s" stage="adult" variant="common" />
          </li>
        </ul>
      </div>
      <div class="rarity-unique guide-mystery">
        <span class="guide-unknown" aria-hidden="true">?</span>
        <p>
          <strong>{{ t('Créature mystère', 'Mystery creature', 'Geheimnisvolle Kreatur') }}</strong><br />
          {{
            t(
              `${pct(UNIQUE_ODDS, 1)} de chance par œuf, en une seule couleur. Cette chance est prise sur les espèces communes : les rares, épiques et légendaire gardent leurs chances. Elle ne sort qu'une fois.`,
              `${pct(UNIQUE_ODDS, 1)} chance per egg, in a single colour. It is taken away from the common species: rare, epic and legendary keep their odds. It only comes once.`,
              `${pct(UNIQUE_ODDS, 1)} Chance pro Ei, nur in einer Farbe. Sie geht von den gewöhnlichen Arten ab: seltene, epische und legendäre behalten ihre Chancen. Sie kommt nur einmal.`,
            )
          }}
        </p>
      </div>
    </section>

    <section>
      <h3>{{ t('Couleurs', 'Colours', 'Farben') }}</h3>
      <ul class="guide-grid guide-colors">
        <li v-for="r in tiers" :key="r" :class="`rarity-${r}`">
          <Portrait class="guide-shadow" species="fox" stage="adult" :variant="r" />
          <small>{{ VARIANTS[r] }}<br /><strong>{{ pct(overall(r)) }}</strong></small>
        </li>
      </ul>
      <p class="note">
        {{
          t(
            `Tirées à part de l'espèce. Une espèce légendaire en couleurs légendaires : environ 1 chance sur ${num(oneIn('legendary', 'legendary'))}.`,
            `Drawn separately from the species. A legendary species in legendary colours: about 1 in ${num(oneIn('legendary', 'legendary'))}.`,
            `Unabhängig von der Art gezogen. Eine legendäre Art in legendären Farben: etwa 1 zu ${num(oneIn('legendary', 'legendary'))}.`,
          )
        }}
      </p>
    </section>

    <section>
      <h3>{{ t('Grandir', 'Growing up', 'Wachsen') }}</h3>
      <ul class="guide-grid">
        <li v-for="a in AGES" :key="a">
          <Portrait :class="{ 'guide-shadow': a !== 'egg' }" species="cat" :stage="a" variant="common" />
          <small>{{ STAGES[a] }}<br />{{ num(STAGE_XP[a]) }} XP</small>
        </li>
      </ul>
    </section>

    <section>
      <h3>{{ t('Remplir le catalogue', 'Filling the collection', 'Die Sammlung füllen') }}</h3>
      <p class="note">
        {{
          t(
            `${ALL_SPECIES.length} espèces, ${boxes} cases avec les couleurs. Les cases manquantes ne sont pas favorisées : les doublons deviennent la règle.`,
            `${ALL_SPECIES.length} species, ${boxes} slots with colours. Missing slots are not favoured: duplicates become the norm.`,
            `${ALL_SPECIES.length} Arten, ${boxes} Felder mit Farben. Fehlende Felder werden nicht bevorzugt: Doppelte werden die Regel.`,
          )
        }}
      </p>
      <table class="guide-times">
        <thead>
          <tr>
            <th />
            <th>{{ t(`${ALL_SPECIES.length} espèces`, `${ALL_SPECIES.length} species`, `${ALL_SPECIES.length} Arten`) }}</th>
            <th>{{ t(`${boxes} cases`, `${boxes} slots`, `${boxes} Felder`) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>{{ t('Tout, avec amis', 'All, with friends', 'Alles, mit Freunden') }}</th>
            <td>{{ t('22 mois', '22 months', '22 Monate') }}</td>
            <td>{{ t('17 ans', '17 years', '17 Jahre') }}</td>
          </tr>
          <tr>
            <th>{{ t('Tout, sans ami', 'All, no friends', 'Alles, ohne Freunde') }}</th>
            <td>{{ t('25 mois', '25 months', '25 Monate') }}</td>
            <td>{{ t('20 ans', '20 years', '20 Jahre') }}</td>
          </tr>
          <tr>
            <th>{{ t('Sans rien faire', 'Doing nothing', 'Ohne Zutun') }}</th>
            <td>{{ t('57 mois', '57 months', '57 Monate') }}</td>
            <td>{{ t('50 ans', '50 years', '50 Jahre') }}</td>
          </tr>
        </tbody>
      </table>
      <p class="note">
        {{
          t(
            'Valeurs médianes de 4 000 parties simulées.',
            'Median values from 4,000 simulated games.',
            'Medianwerte aus 4.000 simulierten Spielen.',
          )
        }}
      </p>
    </section>
  </div>
</template>
