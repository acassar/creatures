<script setup lang="ts">
/** « Mon compte » : sauvegarde en ligne, autre appareil, Discord, autre partie. */
import qrcode from 'qrcode-generator'
import { computed, onMounted, ref, watch } from 'vue'
import { accountsEnabled, accountState, readPending } from '../account'
import { bridge } from '../bridge'
import { newSyncKey, SERVER_URL, splitSyncLink } from '../core/link'
import { localDate } from '../core/game'
import type { GameState, Settings } from '../core/types'
import { t, words } from '../i18n'
import { peekGame, type Link } from '../join'
import { MIN_KEY_LENGTH, type SyncStatus } from '../sync'
import AccountSection from './AccountSection.vue'
import CopyField from './CopyField.vue'
import GameCard from './GameCard.vue'
import JoinGame from './JoinGame.vue'

const props = defineProps<{
  state: GameState
  settings: Settings
  syncStatus: SyncStatus
  outdated: boolean
  /** Le lien d'une autre partie, ouvert sur cette page. */
  incoming: Link | null
  /** La partie qu'on reprend est-elle arrivée ? `null` : pas encore de réponse. */
  received: boolean | null
}>()
const emit = defineEmits<{
  update: [patch: Partial<Settings>]
  join: [url: string, key: string]
  dismiss: []
  abandon: [url: string, key: string]
}>()

type View = 'home' | 'share' | 'discord' | 'join'
const view = ref<View>('home')
/** La partie désignée par le compte Discord ou par les champs avancés. */
const target = ref<Link | null>(null)
/** Le compte vient de déposer un œuf rare dans la partie désignée. */
const egg = ref(false)
/** La synchro d'avant la reprise en cours, pour y revenir si rien n'arrive. */
const before = ref<Link | null>(null)

const sync = computed(() => props.settings.sync)
const saved = computed(() => !!sync.value.url && !!sync.value.key)
const online = computed(() => props.syncStatus === 'leader' || props.syncStatus === 'follower')
/** La page du téléphone ne détecte rien : ni pause, ni QR code. */
const phoneOnly = bridge.device === 'phone'

const STATUS = words<SyncStatus>({
  off: ['Pas sauvegardée en ligne', 'Not saved online', 'Nicht online gesichert'],
  connecting: [
    'Connexion au serveur… Ta partie reste ici et se mettra à jour.',
    'Connecting to the server… Your game stays here and will catch up.',
    'Verbindung zum Server… Dein Spiel bleibt hier und wird aktualisiert.',
  ],
  leader: ['Sauvegardée en ligne', 'Saved online', 'Online gesichert'],
  follower: ['Sauvegardée en ligne', 'Saved online', 'Online gesichert'],
  refused: [
    'Le serveur refuse la connexion (code invalide ou serveur plein). Nouvel essai bientôt.',
    'The server refused the connection (invalid code or server full). Retrying soon.',
    'Der Server lehnt die Verbindung ab (ungültiger Code oder Server voll). Neuer Versuch in Kürze.',
  ],
})

const discord = ref(false)
const linked = ref(false)
async function refresh() {
  discord.value = await accountsEnabled(sync.value.url)
  linked.value =
    discord.value && saved.value
      ? await accountState(sync.value.url, sync.value.key).then(
          (reply) => reply.linked,
          () => false,
        )
      : false
}
watch(view, (next) => next === 'home' && refresh())
watch(() => `${sync.value.url} ${sync.value.key}`, refresh)

function activate() {
  emit('update', { sync: { url: sync.value.url || SERVER_URL, key: sync.value.key || newSyncKey() } })
}

const link = computed(() => `${sync.value.url.replace(/\/+$/, '')}/#code=${encodeURIComponent(sync.value.key)}`)
/** Le même lien à scanner : rien à recopier sur le téléphone. */
const qr = computed(() => {
  const code = qrcode(0, 'M')
  code.addData(link.value)
  code.make()
  return code.createDataURL(4, 16)
})

const url = ref(sync.value.url)
const key = ref(sync.value.key)
// La page se crée son code seule : le champ doit le montrer.
watch(
  () => `${sync.value.url} ${sync.value.key}`,
  () => {
    url.value = sync.value.url
    key.value = sync.value.key
  },
)
const short = computed(() => key.value.trim() !== '' && key.value.trim().length < MIN_KEY_LENGTH)
/** Le lien entier, collé dans l'un ou l'autre champ, remplit les deux. */
function paste(text: string) {
  const found = splitSyncLink(text)
  if (!found) return
  url.value = found.url
  key.value = found.key
}
/** Un code qu'on vient de créer ici : aucune partie à montrer. */
const created = ref('')
function generate() {
  key.value = created.value = newSyncKey()
}
async function connect() {
  paste(url.value)
  paste(key.value)
  if (short.value) return
  const next = { url: url.value.trim(), key: key.value.trim() }
  if (!next.url || !next.key || next.key === sync.value.key || next.key === created.value) {
    return emit('update', { sync: next })
  }
  if (!props.state.creatures.length) return emit('join', next.url, next.key)
  // Un code que le serveur ne connaît pas : on s'y installe avec la partie d'ici.
  const peek = await peekGame(next, localDate(new Date()))
  if (peek.status === 'none') return emit('update', { sync: next })
  // Une autre partie est peut-être là : on la montre avant de la prendre.
  egg.value = false
  target.value = next
  view.value = 'join'
}

function fromAccount(found: string, sent: boolean) {
  egg.value = sent
  target.value = { url: sync.value.url, key: found }
  view.value = 'join'
}

function join(server: string, found: string) {
  before.value = { ...sync.value }
  target.value = null
  view.value = 'home'
  emit('join', server, found)
}

function abandon() {
  emit('abandon', before.value!.url, before.value!.key)
  before.value = null
}

function leave() {
  target.value = null
  egg.value = false
  view.value = 'home'
  emit('dismiss')
}

watch(
  () => props.incoming,
  (next) => next && (view.value = 'join'),
  { immediate: true },
)
onMounted(() => {
  // Le téléphone a pu recharger la page pendant la connexion à Discord.
  const pending = readPending(sync.value.url)
  if (pending && view.value === 'home') view.value = pending.join ? 'join' : 'discord'
  void refresh()
})
</script>

<template>
  <JoinGame
    v-if="view === 'join'"
    :key="(incoming ?? target)?.key ?? ''"
    :state="state"
    :url="sync.url"
    :sync-key="sync.key"
    :online="online && !outdated"
    :incoming="incoming ?? target"
    :incoming-egg="egg"
    @join="join"
    @back="leave"
  />

  <template v-else-if="view === 'share'">
    <div class="row">
      <button @click="view = 'home'">‹ {{ t('Retour', 'Back', 'Zurück') }}</button>
      <strong>{{ t('Jouer ailleurs', 'Play elsewhere', 'Woanders spielen') }}</strong>
    </div>
    <p>{{ t('La même partie sur ton téléphone ou ton autre PC.', 'The same game on your phone or your other PC.', 'Dasselbe Spiel auf deinem Handy oder anderen PC.') }}</p>
    <p class="msg info">
      {{
        t(
          'Ce lien ouvre ta partie : ne le donne à personne. Pour un ami, donne ton code d’ami (onglet Amis).',
          'This link opens your game: do not give it to anyone. For a friend, give your friend code (Friends tab).',
          'Dieser Link öffnet dein Spiel: Gib ihn niemandem. Für Freunde gib deinen Freundescode weiter (Tab Freunde).',
        )
      }}
    </p>
    <img v-if="!phoneOnly" class="qr" :src="qr" :alt="t(&quot;QR code de l'adresse à ouvrir sur le téléphone&quot;, 'QR code of the address to open on your phone', 'QR-Code der Adresse für das Handy')" />
    <CopyField :label="t('Lien de ma partie', 'Link to my game', 'Link zu meinem Spiel')" :value="link" />
    <p class="note">
      {{
        t(
          'Sur l’autre appareil : ouvre le jeu, touche « Se connecter », puis « Avec le lien de ta partie » et colle-le. Sur téléphone, ouvrir le lien suffit.',
          'On the other device: open the game, tap “Sign in”, then “With your game’s link” and paste it. On a phone, opening the link is enough.',
          'Auf dem anderen Gerät: Öffne das Spiel, tippe auf „Anmelden“, dann „Mit dem Link deines Spiels“ und füge ihn ein. Auf dem Handy genügt es, den Link zu öffnen.',
        )
      }}
    </p>
  </template>

  <template v-else-if="view === 'discord'">
    <div class="row">
      <button @click="view = 'home'">‹ {{ t('Retour', 'Back', 'Zurück') }}</button>
      <strong>{{ t('Compte Discord', 'Discord account', 'Discord-Konto') }}</strong>
    </div>
    <AccountSection :url="sync.url" :sync-key="sync.key" @found="fromAccount" @use-link="view = 'join'" />
  </template>

  <template v-else>
    <template v-if="before">
      <p v-if="received" class="msg ok" role="status">
        {{ t('✓ Partie reprise sur cet appareil.', '✓ Game resumed on this device.', '✓ Spiel auf diesem Gerät fortgesetzt.') }}
      </p>
      <template v-else>
        <p v-if="received === null" class="msg info" role="status">{{ t('Reprise de ta partie…', 'Getting your game back…', 'Dein Spiel wird geholt…') }}</p>
        <p v-else class="msg err" role="status">
          {{ t('Aucune partie à ce lien : celle de cet appareil reste là.', 'No game at this link: the one on this device stays.', 'Kein Spiel unter diesem Link: Das Spiel dieses Geräts bleibt.') }}
        </p>
        <button class="quiet" @click="abandon">{{ t('Annuler', 'Cancel', 'Abbrechen') }}</button>
      </template>
    </template>
    <GameCard v-if="state.creatures.length" :state="state">
      <span :class="['sync', { on: online, off: syncStatus === 'refused' }]" role="status">● {{ STATUS[syncStatus] }}</span>
    </GameCard>
    <p v-else class="note" role="status">{{ STATUS[syncStatus] }}</p>
    <p v-if="outdated" class="msg err">{{ t('Mets l’appli à jour : la sauvegarde en ligne est en attente.', 'Update the app: online saving is on hold.', 'Aktualisiere die App: Die Online-Sicherung wartet.') }}</p>
    <p v-if="syncStatus === 'follower'" class="note">
      {{ t('Tes créatures vivent en ce moment sur un autre appareil.', 'Your creatures are living on another device right now.', 'Deine Kreaturen leben gerade auf einem anderen Gerät.') }}
    </p>

    <button v-if="!saved" class="primary" @click="activate">
      {{ t('Activer la sauvegarde en ligne', 'Turn on online saving', 'Online-Sicherung einschalten') }}
    </button>
    <template v-else>
      <button class="big" @click="view = 'share'">
        <b>{{ t('Jouer ailleurs', 'Play elsewhere', 'Woanders spielen') }}</b>
        <small>{{ t('Ouvrir ma partie sur un autre appareil', 'Open my game on another device', 'Mein Spiel auf einem anderen Gerät öffnen') }}</small>
      </button>
      <button v-if="discord" class="big" @click="view = 'discord'">
        <b>{{ linked ? t('Discord relié ✓', 'Discord linked ✓', 'Discord verbunden ✓') : t('Relier Discord', 'Link Discord', 'Discord verbinden') }}</b>
        <small>{{ t('La retrouver même sans le lien (un œuf rare pour les membres)', 'Get it back even without the link (a rare egg for members)', 'Auch ohne Link zurückholen (ein seltenes Ei für Mitglieder)') }}</small>
      </button>
    </template>
    <button class="big quiet" @click="view = 'join'">
      <b>{{ t('Reprendre une autre partie', 'Resume another game', 'Ein anderes Spiel fortsetzen') }}</b>
      <small>{{ t('Remplace celle de cet appareil', 'Replaces the one on this device', 'Ersetzt das Spiel dieses Geräts') }}</small>
    </button>

    <details>
      <summary>{{ t('Avancé : serveur, code, couper la sauvegarde', 'Advanced: server, code, turn saving off', 'Erweitert: Server, Code, Sicherung abschalten') }}</summary>
      <label>{{ t('Adresse du serveur', 'Server address', 'Serveradresse') }} <input v-model="url" type="url" placeholder="https://…" @change="paste(url)" /></label>
      <label>{{ t('Code de synchro (le même partout)', 'Sync code (the same everywhere)', 'Sync-Code (überall derselbe)') }} <input v-model="key" type="text" @change="paste(key)" /></label>
      <div class="row">
        <button @click="generate">{{ t('Créer un code', 'Create a code', 'Code erstellen') }}</button>
        <button @click="connect">{{ t('Connecter', 'Connect', 'Verbinden') }}</button>
      </div>
      <p class="note">{{ t('Vide le code puis « Connecter » pour couper la sauvegarde en ligne.', 'Clear the code, then “Connect” to turn online saving off.', 'Leere den Code und dann „Verbinden“, um die Online-Sicherung abzuschalten.') }}</p>
      <p v-if="short" class="note">
        {{ t(`Le code doit faire au moins ${MIN_KEY_LENGTH} caractères.`, `The code must be at least ${MIN_KEY_LENGTH} characters long.`, `Der Code muss mindestens ${MIN_KEY_LENGTH} Zeichen lang sein.`) }}
      </p>
    </details>
  </template>
</template>
