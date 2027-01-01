<script setup lang="ts">
/** Compte Discord, facultatif : retrouver sa partie, et l'œuf offert aux membres. */
import { computed, onMounted, ref, watch } from 'vue'
import {
  accountState,
  accountsEnabled,
  finishSignIn,
  forgetAccount,
  readPending,
  startSignIn,
  writePending,
  type Pending,
  type SignIn,
} from '../account'
import { bridge } from '../bridge'
import { DISCORD_URL } from '../core/menu'
import { t, words } from '../i18n'

const props = defineProps<{ url: string; syncKey: string; hasGame: boolean }>()
const emit = defineEmits<{ resume: [key: string]; busy: [busy: boolean] }>()

const enabled = ref(false)
const linked = ref(false)
const egg = ref(false)
const pending = ref<Pending | null>(null)
const code = ref('')
const working = ref(false)
const message = ref<keyof typeof MESSAGES | null>(null)
/** La partie du compte, à reprendre seulement après confirmation. */
const other = ref('')
const removing = ref(false)

const MESSAGES = words({
  sent: ['Un œuf rare t’attend : ouvre tes cadeaux.', 'A rare egg is waiting for you: open your gifts.', 'Ein seltenes Ei wartet auf dich: Öffne deine Geschenke.'],
  'no-game': [
    'Aucune partie n’est encore liée à ce compte. Commence à jouer avec la synchro, puis connecte-toi.',
    'No game is linked to this account yet. Start playing with sync on, then sign in.',
    'Mit diesem Konto ist noch kein Spiel verbunden. Spiele mit Synchronisierung los und melde dich dann an.',
  ],
  there: [
    'Un œuf rare t’attend dans la partie du compte : reprends-la pour l’ouvrir.',
    'A rare egg is waiting in the account’s game: resume it to open it.',
    'Im Spiel des Kontos wartet ein seltenes Ei: Setz es fort, um es zu öffnen.',
  ],
  'game-taken': ['Cette partie est déjà liée à un autre compte Discord.', 'This game is already linked to another Discord account.', 'Dieses Spiel ist schon mit einem anderen Discord-Konto verbunden.'],
  wrong: ['Code incorrect.', 'Wrong code.', 'Falscher Code.'],
  expired: ['La demande a expiré : recommence.', 'The request expired: start again.', 'Die Anfrage ist abgelaufen: Fang neu an.'],
  offline: ['Le serveur ne répond pas. Réessaie.', 'The server is not answering. Try again.', 'Der Server antwortet nicht. Versuch es noch einmal.'],
})

/** Relier une partie en cours demande son code de synchro. */
const needsSync = computed(() => props.hasGame && !props.syncKey)

async function refresh() {
  enabled.value = await accountsEnabled(props.url)
  pending.value = enabled.value ? readPending(props.url) : null
  if (!enabled.value || !props.syncKey) return void (linked.value = egg.value = false)
  try {
    const state = await accountState(props.url, props.syncKey)
    linked.value = state.linked
    egg.value = state.egg
  } catch {
    linked.value = false
  }
}
onMounted(refresh)
watch(() => [props.url, props.syncKey], refresh)
watch([pending, other], () => emit('busy', !!pending.value || !!other.value))

async function guard(task: () => Promise<void>) {
  if (working.value) return
  working.value = true
  message.value = null
  try {
    await task()
  } catch {
    message.value = 'offline'
  } finally {
    working.value = false
  }
}

function cancel() {
  writePending(null)
  pending.value = null
  code.value = ''
}

const start = () =>
  guard(async () => {
    const { ticket, url } = await startSignIn(props.url)
    pending.value = { server: props.url, ticket, url, at: Date.now() }
    writePending(pending.value)
    code.value = ''
  })

const finish = () =>
  guard(async () => {
    if (!pending.value) return
    const reply: SignIn = await finishSignIn(props.url, props.syncKey, pending.value.ticket, code.value)
    if (reply.result === 'wrong') return void (message.value = 'wrong')
    cancel()
    if (reply.result === 'resume') {
      // Rien à perdre sur cet appareil : on reprend tout de suite.
      // L'œuf attend dans la partie du compte, pas dans celle-ci.
      if (reply.egg === 'sent') message.value = 'there'
      if (props.hasGame) other.value = reply.key!
      else emit('resume', reply.key!)
      return
    }
    if (reply.result === 'linked') {
      linked.value = true
      egg.value = reply.egg !== 'not-member'
    }
    message.value = reply.egg === 'sent' ? 'sent' : reply.result === 'linked' ? null : reply.result
  })

function resume() {
  const key = other.value
  other.value = ''
  message.value = null
  emit('resume', key)
}

const forget = () =>
  guard(async () => {
    if (!removing.value) return void (removing.value = true)
    removing.value = false
    await forgetAccount(props.url, props.syncKey)
    linked.value = false
  })
</script>

<template>
  <div v-if="enabled" class="group">
    <h3>{{ t('Compte Discord', 'Discord account', 'Discord-Konto') }}</h3>
    <template v-if="other">
      <p>
        {{
          t(
            'Ce compte garde déjà une autre partie. La reprendre ici ? Celle de cet appareil ne sera plus affichée.',
            'This account already keeps another game. Resume it here? The one on this device will no longer be shown.',
            'Dieses Konto hat schon ein anderes Spiel. Hier fortsetzen? Das Spiel auf diesem Gerät wird nicht mehr angezeigt.',
          )
        }}
      </p>
      <div class="row">
        <button @click="resume">{{ t('Reprendre la partie du compte', 'Resume the account’s game', 'Das Spiel des Kontos fortsetzen') }}</button>
        <button @click="other = ''">{{ t('Garder celle-ci', 'Keep this one', 'Dieses behalten') }}</button>
      </div>
    </template>
    <template v-else-if="pending">
      <p class="note">
        {{ t('Accepte dans Discord, puis recopie ici le code affiché.', 'Accept in Discord, then type the code shown here.', 'Stimme in Discord zu und gib dann den angezeigten Code hier ein.') }}
      </p>
      <button @click="bridge.openLink(pending.url)">{{ t('Ouvrir Discord', 'Open Discord', 'Discord öffnen') }}</button>
      <label>
        {{ t('Code à 6 chiffres', '6-digit code', '6-stelliger Code') }}
        <input v-model="code" inputmode="numeric" maxlength="7" autocomplete="one-time-code" @keydown.enter="finish" />
      </label>
      <div class="row">
        <button :disabled="working || code.replace(/\D/g, '').length !== 6" @click="finish">{{ t('Valider', 'Confirm', 'Bestätigen') }}</button>
        <button @click="cancel">{{ t('Annuler', 'Cancel', 'Abbrechen') }}</button>
      </div>
    </template>
    <template v-else>
      <p class="note">
        {{
          linked
            ? t('Ta partie est gardée avec ton compte Discord.', 'Your game is kept with your Discord account.', 'Dein Spiel ist mit deinem Discord-Konto gesichert.')
            : t(
                'Facultatif : retrouve ta partie sur un autre appareil. Un œuf rare est offert aux membres de notre serveur Discord.',
                'Optional: get your game back on another device. Members of our Discord server get a free rare egg.',
                'Freiwillig: Hol dein Spiel auf einem anderen Gerät zurück. Mitglieder unseres Discord-Servers bekommen ein seltenes Ei.',
              )
        }}
      </p>
      <p v-if="!linked" class="note">
        {{
          t(
            'Tu rejoins le Discord plus tard ? Reviens ici et touche « Recevoir mon œuf ».',
            'Joining the Discord later? Come back here and tap “Get my egg”.',
            'Du trittst dem Discord später bei? Komm hierher zurück und tippe auf „Mein Ei holen“.',
          )
        }}
      </p>
      <p v-if="needsSync" class="note">
        {{ t('Crée d’abord un code de synchro.', 'Create a sync code first.', 'Erstelle zuerst einen Sync-Code.') }}
      </p>
      <button v-if="!linked" :disabled="working || needsSync" @click="start">
        {{ t('Se connecter avec Discord', 'Sign in with Discord', 'Mit Discord anmelden') }}
      </button>
      <template v-else>
        <template v-if="!egg">
          <p class="note">
            {{ t('Rejoins le Discord, puis reçois ton œuf rare.', 'Join the Discord, then get your rare egg.', 'Tritt dem Discord bei und hol dir dann dein seltenes Ei.') }}
          </p>
          <div class="row">
            <button @click="bridge.openLink(DISCORD_URL)">{{ t('Rejoindre le Discord', 'Join the Discord', 'Zum Discord-Server') }}</button>
            <button :disabled="working" @click="start">{{ t('Recevoir mon œuf', 'Get my egg', 'Mein Ei holen') }}</button>
          </div>
        </template>
        <button :disabled="working" @click="forget">
          {{ removing ? t('Confirmer le retrait', 'Confirm removal', 'Entfernen bestätigen') : t('Retirer le compte', 'Remove the account', 'Konto entfernen') }}
        </button>
      </template>
    </template>
    <p v-if="message" class="note" role="status">{{ MESSAGES[message] }}</p>
  </div>
</template>
