import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { bridge } from './bridge'
import { applyAction, type Action } from './core/actions'
import type { Friend, Visitor } from './core/friends'
import { giftableEggs, type GiftContent, type Offer, type Parcel } from './core/gifts'
import { drain, isActive, localDate, newGame, offerStarters, tick } from './core/game'
import { worn, type ItemId } from './core/items'
import { newSyncKey, movedTo } from './core/link'
import { comeBack } from './core/outings'
import { DEFAULT_SETTINGS, parseSave } from './core/save'
import { nextRequest, phoneStandsBy } from './core/solo'
import type { Activity, GameState, Need, Settings, Shell } from './core/types'
import type { Floor, World } from './core/world'
import { createOutbox } from './gifting'
import { JOIN_KEY, joins } from './join'
import { homeSync, isHome, desktopSync } from './home'
import { createSync, type GiftReply, type Met, type SyncStatus } from './sync'
import { autoUpdate } from './update'

/** Au-delà (veille du PC, horloge modifiée), le temps écoulé n'est pas compté. */
const MAX_STEP_SECONDS = 5
/** Au lancement, on laisse au serveur le temps de donner la partie à jour. */
const CONNECT_WAIT_MS = 10_000
/** Entre deux essais d'un envoi resté sans réponse. */
const RESEND_MS = 10_000

/** La page ne se crée un code qu'une fois : effacé, il le reste. */
const AUTO_KEY = 'creatures-auto-key'
/** Le lien d'une autre partie, en attente d'une réponse. */
const INCOMING_KEY = 'creatures-incoming'
const SCREEN_KEY = 'creatures-screen'
/** La version pour laquelle la page s'est déjà rechargée. */
const RELOAD_KEY = 'creatures-reloaded'
/** Propre à cet appareil, hors de la sauvegarde partagée. */
function screenId(): string {
  let id = localStorage.getItem(SCREEN_KEY)
  if (!id) {
    const bytes = crypto.getRandomValues(new Uint8Array(8))
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    localStorage.setItem(SCREEN_KEY, id)
  }
  return id
}

export function useGame() {
  const today = () => localDate(new Date())
  const state = shallowRef<GameState>(newGame(today()))
  const settings = ref<Settings>({ ...DEFAULT_SETTINGS })
  const fullscreen = ref(false)
  const version = ref('')
  /** Menu ouvert ou créatures cachées : une relance le ferait perdre. */
  const held = ref(false)
  const ready = ref(false)
  const syncStatus = ref<SyncStatus>('off')
  const friendCode = ref('')
  /** Le serveur n'enregistre plus cette version : il faut la mettre à jour. */
  const outdated = ref(false)
  const friends = shallowRef<Friend[]>([])
  const world = shallowRef<World | null>(null)
  /** Cadeaux reçus, pas encore ouverts. */
  const parcels = shallowRef<Parcel[]>([])
  const floors = shallowRef<Floor[]>([])
  const screen = screenId()
  /** Un autre appareil fait vivre les créatures. */
  const following = computed(() => syncStatus.value === 'follower')
  /** Téléphone dont la partie n'a jamais vu de PC : il la fait vivre seul. */
  const solo = computed(() => bridge.device === 'phone' && !state.value.computer)
  let connectingSince = 0
  const stillConnecting = (now: number) =>
    syncStatus.value === 'connecting' && now - connectingSince < CONNECT_WAIT_MS
  // Une coupure redonne le même délai qu'au lancement.
  watch(syncStatus, (next) => next === 'connecting' && (connectingSince = performance.now()))
  /** La partie désignée est-elle arrivée ? `null` : pas encore de réponse. */
  const received = ref<boolean | null>(null)
  const sync = createSync({
    state: () => state.value,
    replace: (next) => (state.value = next),
    today,
    // Oublié seulement une fois la partie enregistrée : fermée entre les deux, l'appli
    // repartirait de l'ancienne avec le nouveau code, et l'écraserait.
    joined: (found) => {
      if (received.value === null) received.value = found
      void persist().then(() => localStorage.removeItem(JOIN_KEY))
    },
    moved: (announced) => void move(announced),
    outdated: (next) => (outdated.value = next),
    status: (next) => {
      // Après une coupure aussi, on attend le serveur avant de faire vivre.
      if (next === 'connecting' && syncStatus.value !== 'connecting') {
        connectingSince = performance.now()
      }
      syncStatus.value = next
    },
    friendCode: (code) => (friendCode.value = code),
    visitors: (list) => (friends.value = list),
    parcels: (list) => (parcels.value = list),
    met: (met) => greeted(met),
    // Le téléphone coupé du serveur garde ce qu'il montrait.
    world: (next) => {
      const { url, key } = settings.value.sync
      if (next || bridge.device !== 'phone' || !url || !key) world.value = next
    },
  })
  /** La dernière rencontre en vrai, pour l'annoncer. */
  const meeting = ref<Met | null>(null)
  function greeted(met: Met) {
    meeting.value = met
    act({ kind: 'encounter', code: met.code, gift: met.gift })
  }
  let last = performance.now()
  let stopTicking: (() => void) | undefined
  let stopUpdates: (() => void) | undefined
  /** La sauvegarde n'a pas pu être lue : ni partie, ni écriture. */
  const loadFailed = ref(false)
  let busy = false
  let sinceSave = 0

  function persist() {
    sinceSave = 0
    // Avant la fin du chargement, écrire effacerait la partie enregistrée.
    if (!ready.value) return Promise.resolve()
    if (!following.value) {
      // Les jauges datent du dernier moment vécu, pas de maintenant.
      const since = state.value.drainedAt || Date.now()
      const next = nextRequest(state.value, settings.value.demand, since)
      state.value = { ...state.value, nextRequest: next }
    }
    sync.push()
    return bridge.save(JSON.stringify({ state: state.value, settings: settings.value }))
  }

  async function step() {
    if (busy) return
    busy = true
    try {
      const now = performance.now()
      const elapsed = Math.min((now - last) / 1000, MAX_STEP_SECONDS)
      last = now
      // Sans PC, une page masquée ne vit pas : le temps se rattrape au retour.
      if (solo.value && document.visibilityState === 'hidden') return
      const snapshot = await bridge.activity(settings.value.games, settings.value.paused)
      // Même en pause. Le serveur d'abord : la partie à jour y est peut-être.
      if (!following.value && !stillConnecting(now)) {
        state.value = drain(state.value, Date.now(), settings.value.demand)
      }
      // Plusieurs moniteurs : on ne cache tout que s'ils sont tous couverts.
      fullscreen.value = floors.value.length
        ? floors.value.every((f) => f.covered)
        : snapshot.fullscreen
      // Même en pause : l'appareil dont personne ne se sert laisse la main.
      sync.rest(
        !isActive(snapshot) || (bridge.device === 'phone' && document.visibilityState === 'hidden'),
      )
      if (!settings.value.paused) {
        // Le téléphone ne détecte rien : à côté d'un PC, il ne compte pas comme actif.
        const blind =
          bridge.device === 'phone' &&
          phoneStandsBy(solo.value, document.visibilityState === 'hidden', syncStatus.value)
        const own: Activity = blind ? { idleSeconds: 3600, category: 'other', music: false } : snapshot
        if (following.value) {
          if (!blind)
            sync.report({ idleSeconds: own.idleSeconds, category: own.category, music: own.music })
        } else {
          const activity = sync.merged(own)
          if (bridge.device !== 'phone' && !state.value.computer && state.value.creatures.length) {
            state.value = { ...state.value, computer: true }
          }
          state.value = tick(state.value, activity, {
            seconds: elapsed,
            today: today(),
            hour: new Date().getHours(),
            now: Date.now(),
          })
        }
      }
      // Les sorties durent en temps réel, même en pause. Le serveur d'abord : la
      // partie à jour y est peut-être déjà rentrée avec autre chose.
      if (!following.value && !stillConnecting(now)) state.value = comeBack(state.value, Date.now())
      // Les œufs de l'accueil, enregistrés aussitôt : relancer ne les rejoue pas.
      const offered =
        !following.value && !stillConnecting(now) ? offerStarters(state.value) : state.value
      const drawn = offered !== state.value
      state.value = offered
      sinceSave += elapsed
      if (now - triedAt >= RESEND_MS && sync.resends()) {
        triedAt = now
        void outbox.resend().finally(readHeld)
      }
      if (drawn || sinceSave >= 5) await persist()
    } finally {
      busy = false
    }
  }

  function apply(change: (s: GameState) => GameState) {
    // Les jauges d'abord : un soin ne doit pas être effacé par le temps déjà passé.
    const now = following.value
      ? state.value
      : drain(state.value, Date.now(), settings.value.demand)
    state.value = change(now)
    void persist()
  }

  /** Un geste du joueur ; suiveur, il est aussi transmis au meneur. */
  function act(action: Action) {
    if (following.value) {
      sync.send(action)
      // La fusion tire au sort : c'est le meneur qui tire, son état arrive ensuite.
      if (action.kind === 'fuse') return
    }
    apply((s) => applyAction(s, action, today()))
  }

  /** Ce qui est déjà dans la partie (ouvert sans que le serveur le sache) ne se montre plus. */
  const waiting = computed(() => parcels.value.filter((p) => !state.value.opened.includes(p.id)))
  function openParcel(parcel: Parcel) {
    act({ kind: 'open', parcel })
  }
  /** Un envoi à la fois, même si le menu se ferme : le même œuf ne part pas deux fois. */
  const offering = ref(false)
  /** L'envoi d'objet ou d'œuf resté sans réponse, gardé sur cet appareil. */
  const outbox = createOutbox(localStorage, {
    me: () => friendCode.value,
    send: sync.gift,
    given: (to, offer) => act({ kind: 'give', code: to, offer }),
    available: (offer) => {
      if (offer.kind === 'egg') return giftableEggs(state.value).some((c) => c.id === offer.id)
      if (offer.kind !== 'item') return true
      const { items, creatures } = state.value
      return !!items[offer.item] || creatures.some((c) => worn(c.outfit).some((id) => id === offer.item))
    },
    settled: (reply, offer) => (late.value = { reply, egg: offer.kind === 'egg' }),
  })
  /** L'objet de cet envoi : on ne le fusionne pas tant que son sort est inconnu. */
  const pendingItem = ref<ItemId | null>(null)
  function readHeld() {
    const offer = outbox.held()
    pendingItem.value = offer?.kind === 'item' ? offer.item : null
  }
  watch(friendCode, readHeld, { immediate: true })
  let triedAt = 0
  /** Le sort d'un envoi resté en attente, pour l'annoncer. */
  const late = ref<{ reply: GiftReply; egg: boolean } | null>(null)
  /** Le cadeau ne me quitte qu'une fois reçu par le serveur. */
  async function offer(code: string, choice: Offer, courier?: Visitor) {
    const refused = { ok: false, reason: 'invalid' } as const
    if (offering.value) return refused
    let gift: GiftContent
    if (choice.kind === 'egg') {
      const egg = giftableEggs(state.value).find((c) => c.id === choice.id)
      if (!egg) return refused
      const { species, variant, shell } = egg
      gift = { kind: 'egg', species, variant, egg: egg.egg, ...(shell && { shell }) }
    } else if (choice.kind === 'item') {
      if (!state.value.items[choice.item]) return refused
      gift = choice
    } else gift = { kind: 'treat', ...(courier && { courier }) }
    offering.value = true
    try {
      // Une friandise ne change rien à ma partie : rien à confirmer.
      if (choice.kind === 'treat') return await sync.gift(code, gift)
      return await outbox.give(code, choice, gift)
    } finally {
      offering.value = false
      readHeld()
    }
  }

  /** Une lettre ne change rien à ma partie ; `id` : renvoyée, elle n'arrive qu'une fois. */
  async function write(code: string, gift: GiftContent & { kind: 'letter' }, id: string): Promise<GiftReply> {
    if (offering.value) return { ok: false, reason: 'invalid' }
    offering.value = true
    try {
      return await sync.gift(code, gift, id)
    } finally {
      offering.value = false
    }
  }

  /** `changed` : le code vient d'être donné à la main. */
  function connect(changed = false) {
    const { url, key } = settings.value.sync
    sync.connect(url, key, bridge.device, screen, joins(localStorage, key, changed))
  }

  /** La partie désignée : c'est elle qu'on prend, même moins avancée que celle d'ici. */
  function join(url: string, key: string) {
    dismiss()
    received.value = null
    localStorage.setItem(JOIN_KEY, key)
    updateSettings({ sync: { url, key } })
  }
  /** La partie désignée n'arrive pas : on revient à la synchro d'avant, sans rien rejoindre. */
  function abandon(url: string, key: string) {
    localStorage.removeItem(JOIN_KEY)
    settings.value = { ...settings.value, sync: { url, key } }
    connect()
    void persist()
  }
  /** Le lien d'une autre partie, ouvert sur une page qui en a déjà une : on demande. */
  const incoming = shallowRef<{ url: string; key: string } | null>(null)
  function dismiss() {
    incoming.value = null
    sessionStorage.removeItem(INCOMING_KEY)
  }

  /**
   * Le serveur a une nouvelle adresse : l'application PC s'y rend, si elle répond.
   * La page du téléphone reste où elle est, sa sauvegarde est liée à son adresse.
   */
  async function move(announced: string) {
    const from = settings.value.sync
    const url = bridge.device === 'desktop' && movedTo(from.url, announced)
    if (!url) return
    // Le jeu doit répondre là-bas et y annoncer la même adresse : une faute de frappe
    // ne doit pas emmener les PC ailleurs pour de bon.
    const answers = await fetch(`${url}/health`, { signal: AbortSignal.timeout(10_000) })
      .then((reply) => reply.json() as Promise<{ address?: unknown }>)
      .then(
        (health) => health.address === url,
        () => false,
      )
    // Changée à la main pendant l'attente : ce choix-là reste.
    if (answers && settings.value.sync === from) updateSettings({ sync: { url, key: from.key } })
  }

  function updateSettings(patch: Partial<Settings>) {
    const joined = !!patch.sync && patch.sync.key !== settings.value.sync.key
    settings.value = { ...settings.value, ...patch }
    if (patch.sync) connect(joined)
    void persist()
  }

  // La page du serveur marche sans PC : dès le premier œuf, elle se crée son code,
  // pour les amis, les notifications et la sauvegarde.
  if (isHome) {
    watch(
      () => ready.value && state.value.creatures.length > 0,
      (playing) => {
        if (!playing || localStorage.getItem(AUTO_KEY)) return
        localStorage.setItem(AUTO_KEY, '1')
        if (!settings.value.sync.key) {
          updateSettings({ sync: { url: location.origin, key: newSyncKey() } })
        }
      },
    )
  }

  // La page prend la version du serveur en se rechargeant : une fois suffit.
  watch(outdated, async (late) => {
    if (!late || !isHome || sessionStorage.getItem(RELOAD_KEY) === version.value) return
    sessionStorage.setItem(RELOAD_KEY, version.value)
    await persist()
    location.reload()
  })

  onMounted(async () => {
    version.value = await bridge.version()
    // Un antivirus ou une sauvegarde peut verrouiller le fichier un instant.
    for (let attempt = 1; ; attempt++) {
      try {
        const json = await bridge.load()
        if (json !== null) {
          const save = parseSave(json, today())
          if (save) {
            state.value = save.state
            settings.value = save.settings
          } else {
            await bridge.backup()
          }
        }
        break
      } catch (error) {
        console.error('Sauvegarde illisible', error)
        if (attempt === 5) {
          loadFailed.value = true
          return
        }
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
    ready.value = true
    const saved = settings.value.sync.key
    if (isHome) {
      const opened = homeSync(settings.value.sync)
      if (opened.key !== saved && state.value.creatures.length) {
        // Retenu : la page peut être rechargée avant la réponse.
        sessionStorage.setItem(INCOMING_KEY, JSON.stringify(opened))
        incoming.value = { ...opened }
        settings.value = { ...settings.value, sync: { url: opened.url, key: saved } }
      } else {
        settings.value = { ...settings.value, sync: opened }
        incoming.value = JSON.parse(sessionStorage.getItem(INCOMING_KEY) ?? 'null')
      }
    }
    if (bridge.device === 'desktop') settings.value = { ...settings.value, sync: desktopSync(settings.value.sync) }
    connect(settings.value.sync.key !== saved)
    await bridge.onFloors?.((next) => {
      // La liste arrive chaque seconde : ne prévenir que d'un changement.
      if (JSON.stringify(next) !== JSON.stringify(floors.value)) floors.value = next
    })
    if (bridge.device === 'phone') {
      const seen = () => sync.show(document.visibilityState === 'visible')
      // Le téléphone peut fermer la page en arrière-plan sans prévenir.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') void persist()
      })
      // Après l'enregistrement : masquée, la page peut céder la main à une autre.
      document.addEventListener('visibilitychange', seen)
      seen()
    }
    last = performance.now()
    stopTicking = await bridge.onTick(() => void step())
    if (bridge.findUpdate && !import.meta.env.DEV) {
      stopUpdates = autoUpdate({
        find: bridge.findUpdate,
        // Ni par-dessus un jeu ou une vidéo, ni en pleine saisie, ni pour faire
        // réapparaître des créatures cachées.
        busy: () => held.value || fullscreen.value || floors.value.some((f) => f.covered),
        save: persist,
        late: () => outdated.value,
      })
    }
  })
  onUnmounted(() => {
    stopTicking?.()
    stopUpdates?.()
    sync.disconnect()
  })

  return {
    state,
    settings,
    fullscreen,
    version,
    held,
    ready,
    loadFailed,
    syncStatus,
    following,
    solo,
    world,
    floors,
    screen,
    sync,
    friendCode,
    friends,
    outdated,
    parcels: waiting,
    openParcel,
    offer,
    write,
    offering,
    pendingItem,
    late,
    meeting,
    greeted,
    act,
    persist,
    apply,
    updateSettings,
    join,
    abandon,
    incoming,
    dismiss,
    received,
    care: (id: number, need: Need) => act({ kind: 'care', id, need }),
    // Suiveur, le tirage appartient au meneur : en tirer un ici en montrerait un autre.
    start: (name: string, shell: Shell) => {
      const action = { kind: 'starter', name, shell } as const
      if (!following.value) return act(action)
      sync.send(action)
      // Un meneur pas encore à jour ignore le pseudo de ce geste : on le redit.
      sync.send({ kind: 'name', name })
    },
    show: (id: number, shown: boolean) => act({ kind: 'shown', id, shown }),
    today,
  }
}

export type Game = ReturnType<typeof useGame>
