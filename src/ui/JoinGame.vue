<script setup lang="ts">
/**
 * Se connecter à une partie, par Discord ou par son lien : on la montre avant de la
 * prendre, à côté de celle de cet appareil s'il y en a une.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { accountsEnabled, readPending } from '../account'
import { bridge } from '../bridge'
import { SERVER_URL } from '../core/link'
import { localDate } from '../core/game'
import type { GameState } from '../core/types'
import { t, words } from '../i18n'
import { parseGameLink, peekGame, type Link } from '../join'
import AccountSection from './AccountSection.vue'
import CopyField from './CopyField.vue'
import GameCard from './GameCard.vue'

const props = defineProps<{
  /** La partie et la synchro de cet appareil. */
  state: GameState
  url: string
  syncKey: string
  /** La partie d'ici est bien enregistrée en ligne, à jour. */
  online?: boolean
  /** Un lien déjà désigné (page ouverte avec, ou compte Discord). */
  incoming?: Link | null
  /** Un œuf rare vient d'être déposé dans la partie de ce lien (compte Discord). */
  incomingEgg?: boolean
}>()
const emit = defineEmits<{
  join: [url: string, key: string, name: string]
  back: []
  /** La partie n'arrive pas : on revient à la synchro d'avant. */
  abandon: [url: string, key: string]
  busy: [busy: boolean]
}>()

type Step = 'choose' | 'link' | 'discord' | 'found' | 'joining'
const step = ref<Step>('choose')
const fallback = () => props.url || (bridge.device === 'desktop' ? SERVER_URL : location.origin)
const server = ref(fallback())
const typed = ref('')
const working = ref(false)
const target = ref<Link | null>(null)
const found = ref<GameState | null>(null)
/** Un œuf rare vient d'être déposé dans la partie du compte. */
const egg = ref(!!props.incomingEgg)
const discord = ref(false)
const message = ref<keyof typeof MESSAGES | null>(null)
const playing = computed(() => props.state.creatures.length > 0)

const MESSAGES = words({
  'not-link': ['Ce n’est pas un lien de partie. Il ressemble à https://…/#code=…', 'This is not a game link. It looks like https://…/#code=…', 'Das ist kein Spiel-Link. Er sieht so aus: https://…/#code=…'],
  incomplete: ['Lien incomplet : copie-le en entier avec le bouton « Copier ».', 'Incomplete link: copy all of it with the “Copy” button.', 'Unvollständiger Link: Kopiere ihn ganz mit „Kopieren“.'],
  none: [
    'Aucune partie à ce lien. Vérifie qu’il vient bien de « Mon compte › Jouer ailleurs ».',
    'No game at this link. Check that it comes from “My account › Play elsewhere”.',
    'Kein Spiel unter diesem Link. Prüfe, ob er von „Mein Konto › Woanders spielen“ stammt.',
  ],
  same: ['C’est déjà la partie de cet appareil.', 'This is already the game on this device.', 'Das ist schon das Spiel dieses Geräts.'],
  offline: ['Le serveur ne répond pas. Rien n’a changé ici.', 'The server is not answering. Nothing changed here.', 'Der Server antwortet nicht. Hier hat sich nichts geändert.'],
  outdated: ['Mets l’appli à jour pour reprendre cette partie.', 'Update the app to get this game back.', 'Aktualisiere die App, um dieses Spiel zurückzuholen.'],
})

watch(step, () => emit('busy', step.value !== 'choose'), { immediate: true })

/** La recherche en cours ; une réponse plus ancienne est ignorée. */
let searches = 0
onUnmounted(() => searches++)
async function look(link: Link) {
  message.value = null
  // Sans partie ici, le même code reste à rejoindre : la première fois n'a pas abouti.
  if (playing.value && link.key === props.syncKey && link.url === props.url) return void (message.value = 'same')
  const search = ++searches
  working.value = true
  const peek = await peekGame(link, localDate(new Date()))
  // Abandonnée entre-temps : sa réponse ne change plus rien.
  if (search !== searches) return
  working.value = false
  if (peek.status === 'none' || peek.status === 'offline' || peek.status === 'outdated') {
    return void (message.value = peek.status)
  }
  target.value = link
  found.value = peek.status === 'found' ? peek.state : null
  step.value = 'found'
}

function search() {
  if (working.value) return
  const link = parseGameLink(typed.value, server.value || fallback())
  if (typeof link === 'string') return void (message.value = link)
  egg.value = false
  void look(link)
}

function fromAccount(key: string, sent: boolean) {
  egg.value = sent
  step.value = 'link'
  void look({ url: fallback(), key })
}

function confirm() {
  const link = target.value!
  before = { url: props.url, key: props.syncKey }
  step.value = 'joining'
  emit('join', link.url, link.key, found.value?.name ?? '')
}

let before = { url: '', key: '' }
function abandon() {
  emit('abandon', before.url, before.key)
  step.value = 'link'
}

function back() {
  searches++
  working.value = false
  egg.value = false
  message.value = null
  if (step.value === 'choose' || props.incoming) return emit('back')
  step.value = 'choose'
}

const mine = computed(() => (props.url && props.syncKey ? `${props.url.replace(/\/+$/, '')}/#code=${encodeURIComponent(props.syncKey)}` : ''))

onMounted(async () => {
  if (props.incoming) {
    step.value = 'link'
    return look(props.incoming)
  }
  // Le téléphone a pu recharger la page pendant la connexion à Discord.
  if (readPending(fallback())?.join) step.value = 'discord'
  discord.value = await accountsEnabled(fallback())
})
</script>

<template>
  <div class="group">
    <div class="row">
      <button v-if="step !== 'joining'" @click="back">‹ {{ t('Retour', 'Back', 'Zurück') }}</button>
      <strong>
        {{ step === 'found' ? t('Choisir la partie', 'Choose the game', 'Spiel wählen') : t('Se connecter', 'Sign in', 'Anmelden') }}
      </strong>
    </div>

    <template v-if="step === 'choose'">
      <p>{{ t('Comment retrouver ta partie ?', 'How do you want to get your game back?', 'Wie willst du dein Spiel zurückholen?') }}</p>
      <button v-if="discord" class="big" @click="step = 'discord'">
        <b>{{ t('Avec Discord', 'With Discord', 'Mit Discord') }}</b>
        <small>{{ t('Si tu l’avais relié à ta partie', 'If you had linked it to your game', 'Wenn du es mit deinem Spiel verbunden hattest') }}</small>
      </button>
      <button class="big" @click="step = 'link'">
        <b>{{ t('Avec le lien de ta partie', 'With your game’s link', 'Mit dem Link deines Spiels') }}</b>
        <small>{{ t('Sur l’autre appareil : Réglages › Mon compte › Jouer ailleurs', 'On the other device: Settings › My account › Play elsewhere', 'Auf dem anderen Gerät: Einstellungen › Mein Konto › Woanders spielen') }}</small>
      </button>
    </template>

    <AccountSection
      v-else-if="step === 'discord'"
      :url="fallback()"
      sync-key=""
      join
      @found="fromAccount"
      @use-link="step = 'link'"
    />

    <template v-else-if="step === 'link'">
      <label>
        {{ t('Colle le lien de ta partie', 'Paste your game’s link', 'Füge den Link deines Spiels ein') }}
        <input v-model="typed" type="text" placeholder="https://…/#code=…" autocomplete="off" @keydown.enter="search" />
      </label>
      <button class="primary" :disabled="working || !typed.trim()" @click="search">
        {{ t('Chercher ma partie', 'Find my game', 'Mein Spiel suchen') }}
      </button>
      <p class="note">{{ t('Un lien complet ou un code seul, les deux marchent.', 'A full link or just the code, both work.', 'Ein ganzer Link oder nur der Code, beides geht.') }}</p>
      <details>
        <summary>{{ t('Autre serveur (avancé)', 'Another server (advanced)', 'Anderer Server (erweitert)') }}</summary>
        <label>{{ t('Adresse du serveur, pour un code seul', 'Server address, for a code alone', 'Serveradresse, nur für einen Code') }} <input v-model="server" type="url" placeholder="https://…" /></label>
      </details>
    </template>

    <template v-else-if="step === 'found'">
      <template v-if="playing">
        <p>{{ t('Quelle partie garder sur cet appareil ?', 'Which game do you want on this device?', 'Welches Spiel soll auf diesem Gerät bleiben?') }}</p>
        <GameCard :state="state" :label="t('Sur cet appareil', 'On this device', 'Auf diesem Gerät')" xp />
      </template>
      <GameCard v-if="found" class="chosen" :state="found" :label="t('Partie trouvée', 'Game found', 'Gefundenes Spiel')" xp />
      <p v-else class="msg info">
        {{ t('Ce serveur ne sait pas encore montrer la partie avant de la reprendre.', 'This server cannot show the game before resuming it yet.', 'Dieser Server kann das Spiel noch nicht vorab zeigen.') }}
      </p>
      <p v-if="egg" class="msg ok">
        {{ t('Un œuf rare t’attend dans cette partie.', 'A rare egg is waiting in that game.', 'In diesem Spiel wartet ein seltenes Ei.') }}
      </p>
      <template v-if="playing">
        <p class="msg info">
          {{
            mine && online
              ? t('La partie de cet appareil ne sera plus affichée. Garde son lien si tu veux la retrouver.', 'The game on this device will no longer be shown. Keep its link if you want it back.', 'Das Spiel dieses Geräts wird nicht mehr angezeigt. Bewahre seinen Link auf, wenn du es zurückwillst.')
              : mine
                ? t('La sauvegarde en ligne de cet appareil n’est pas à jour : ce qui n’y est pas encore sera perdu.', 'The online save of this device is not up to date: what is not there yet will be lost.', 'Die Online-Sicherung dieses Geräts ist nicht aktuell: Was dort noch fehlt, geht verloren.')
                : t('La partie de cet appareil n’est pas sauvegardée en ligne : elle sera perdue.', 'The game on this device is not saved online: it will be lost.', 'Das Spiel dieses Geräts ist nicht online gesichert: Es geht verloren.')
          }}
        </p>
        <CopyField v-if="mine" :label="t('Lien de la partie de cet appareil', 'Link to this device’s game', 'Link zum Spiel dieses Geräts')" :value="mine" />
      </template>
      <button class="primary" @click="confirm">{{ t('Reprendre cette partie', 'Resume this game', 'Dieses Spiel fortsetzen') }}</button>
      <button class="quiet" @click="back">{{ t('Annuler', 'Cancel', 'Abbrechen') }}</button>
    </template>

    <template v-else>
      <p class="msg info" role="status">{{ t('Reprise de ta partie…', 'Getting your game back…', 'Dein Spiel wird geholt…') }}</p>
      <p class="note">
        {{ t('Rien ne vient ? Le serveur ne répond pas, ou le lien est faux.', 'Nothing happening? The server is not answering, or the link is wrong.', 'Es passiert nichts? Der Server antwortet nicht, oder der Link ist falsch.') }}
      </p>
      <button class="quiet" @click="abandon">{{ t('Annuler', 'Cancel', 'Abbrechen') }}</button>
    </template>

    <p v-if="working" class="msg info" role="status">{{ t('Recherche de ta partie…', 'Looking for your game…', 'Dein Spiel wird gesucht…') }}</p>
    <p v-else-if="message" :class="['msg', message === 'same' ? 'info' : 'err']" role="status">{{ MESSAGES[message] }}</p>
  </div>
</template>
