import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { bridge } from './bridge'
import { applyAction, type Action } from './core/actions'
import { cheatsEnabled, simulate, type Simulation } from './core/cheats'
import type { Friend } from './core/friends'
import { canOpen, giftableEggs, type GiftContent, type Offer, type Parcel } from './core/gifts'
import { isActive, localDate, newGame, tick } from './core/game'
import { newSyncKey } from './core/link'
import { comeBack } from './core/outings'
import { DEFAULT_SETTINGS, parseSave } from './core/save'
import { live, nextRequest } from './core/solo'
import type { GameState, Need, Settings, Shell } from './core/types'
import type { Floor, World } from './core/world'
import { homeSync, isHome } from './home'
import { createSync, type Met, type SyncStatus } from './sync'
import { autoUpdate } from './update'

/** Au-delà (veille du PC, horloge modifiée), le temps écoulé n'est pas compté. */
const MAX_STEP_SECONDS = 5
/** Au lancement, on laisse au serveur le temps de donner la partie à jour. */
const CONNECT_WAIT_MS = 10_000

/** La page ne se crée un code qu'une fois : effacé, il le reste. */
const AUTO_KEY = 'creatures-auto-key'
/** Code donné à la main et pas encore rejoint : retenu si la page se ferme avant. */
const JOIN_KEY = 'creatures-joining'
const SCREEN_KEY = 'creatures-screen'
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
  const cheats = ref({
    enabled: false,
    timeScale: 1,
    simulation: 'real' as Simulation,
    ignoreDailyCap: false,
  })
  const syncStatus = ref<SyncStatus>('off')
  const friendCode = ref('')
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
  const sync = createSync({
    state: () => state.value,
    replace: (next) => (state.value = next),
    today,
    joined: () => localStorage.removeItem(JOIN_KEY),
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
  let stopSuccess: (() => void) | undefined
  let stopUpdates: (() => void) | undefined
  /** La sauvegarde n'a pas pu être lue : ni partie, ni écriture. */
  const loadFailed = ref(false)
  let busy = false
  let sinceSave = 0

  /** Une autre fenêtre VS Code tient la partie : on ne fait que la relire. */
  const passive = ref(false)
  /** Elle montre alors les créatures à notre place. */
  const elsewhere = computed(
    () => passive.value && !!settings.value.sync.url && !!settings.value.sync.key,
  )
  async function reload() {
    const json = await bridge.load()
    const save = json === null ? null : parseSave(json, today())
    if (!save) return
    state.value = save.state
    settings.value = save.settings
  }
  async function setOwner(owner: boolean) {
    passive.value = !owner
    if (passive.value) return sync.disconnect()
    await reload()
    connect()
  }

  function persist() {
    sinceSave = 0
    // Avant la fin du chargement, écrire effacerait la partie enregistrée.
    if (!ready.value || passive.value) return Promise.resolve()
    if (solo.value && !following.value) {
      // Les jauges datent du dernier moment vécu, pas de maintenant.
      const since = state.value.seenAt || Date.now()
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
      if (passive.value) return await reload()
      // Sans PC, une page masquée ne vit pas : le temps se rattrape au retour.
      if (solo.value && document.visibilityState === 'hidden') return
      const snapshot = await bridge.activity(settings.value.games, settings.value.paused)
      // Plusieurs moniteurs : on ne cache tout que s'ils sont tous couverts.
      fullscreen.value = floors.value.length
        ? floors.value.every((f) => f.covered)
        : snapshot.fullscreen
      if (!settings.value.paused) {
        // Le téléphone ne détecte rien : à côté d'un PC, il ne compte pas comme actif.
        const blind = bridge.device === 'phone' && !solo.value && syncStatus.value !== 'off'
        const own = simulate(
          blind ? { idleSeconds: 3600, category: 'other', music: false } : snapshot,
          cheats.value.simulation,
        )
        if (following.value) {
          if (!blind)
            sync.report({ idleSeconds: own.idleSeconds, category: own.category, music: own.music })
        } else {
          const activity = sync.merged(own)
          if (bridge.device !== 'phone' && !state.value.computer && state.value.creatures.length) {
            state.value = { ...state.value, computer: true }
          }
          if (solo.value && !stillConnecting(now) && isActive(activity)) {
            state.value = live(state.value, Date.now(), today(), settings.value.demand)
          }
          // Par tranches d'une minute pour que l'accéléré reste fidèle.
          let left = elapsed * cheats.value.timeScale
          while (left > 0) {
            const seconds = Math.min(left, 60)
            state.value = tick(state.value, activity, {
              seconds,
              today: today(),
              demand: settings.value.demand,
              hour: new Date().getHours(),
              ignoreDailyCap: cheats.value.ignoreDailyCap,
            })
            left -= seconds
          }
        }
      }
      // Les sorties durent en temps réel, même en pause. Après le battement : sans PC,
      // le temps passé dehors ne doit pas vider ses jauges. Le serveur d'abord : la
      // partie à jour y est peut-être déjà rentrée avec autre chose.
      if (!following.value && !stillConnecting(now)) state.value = comeBack(state.value, Date.now())
      sinceSave += elapsed
      if (sinceSave >= 5) await persist()
    } finally {
      busy = false
    }
  }

  function apply(change: (s: GameState) => GameState) {
    state.value = change(state.value)
    void persist()
  }

  /** Un geste du joueur ; suiveur, il est aussi transmis au meneur. */
  function act(action: Action) {
    if (following.value) sync.send(action)
    apply((s) => applyAction(s, action, today()))
  }

  /** Ce qui est déjà dans la partie (ouvert sans que le serveur le sache) ne se montre plus. */
  const waiting = computed(() => parcels.value.filter((p) => !state.value.opened.includes(p.id)))
  function openParcel(parcel: Parcel) {
    if (canOpen(state.value, parcel.gift)) act({ kind: 'open', parcel })
  }
  /** Un envoi à la fois, même si le menu se ferme : le même œuf ne part pas deux fois. */
  const offering = ref(false)
  /** Le cadeau ne me quitte qu'une fois reçu par le serveur. */
  async function offer(code: string, choice: Offer) {
    const refused = { ok: false, reason: 'invalid' } as const
    if (offering.value) return refused
    let gift: GiftContent
    if (choice.kind === 'egg') {
      const egg = giftableEggs(state.value).find((c) => c.id === choice.id)
      if (!egg) return refused
      const { species, variant, shell } = egg
      gift = { kind: 'egg', species, variant, ...(shell && { shell }) }
    } else if (choice.kind === 'item') {
      if (!state.value.items[choice.item]) return refused
      gift = choice
    } else gift = choice
    offering.value = true
    try {
      const reply = await sync.gift(code, gift)
      if (reply.ok) act({ kind: 'give', code, offer: choice })
      return reply
    } finally {
      offering.value = false
    }
  }

  /** `changed` : le code vient d'être donné à la main sur ce téléphone. */
  function connect(changed = false) {
    const { url, key } = settings.value.sync
    const phone = bridge.device === 'phone'
    if (phone && changed) localStorage.setItem(JOIN_KEY, key)
    sync.connect(url, key, bridge.device, screen, phone && localStorage.getItem(JOIN_KEY) === key)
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

  onMounted(async () => {
    version.value = await bridge.version()
    cheats.value.enabled = cheatsEnabled(version.value)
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
    if (isHome) settings.value = { ...settings.value, sync: homeSync(settings.value.sync) }
    connect(settings.value.sync.key !== saved)
    await bridge.onFloors?.((next) => {
      // La liste arrive chaque seconde : ne prévenir que d'un changement.
      if (JSON.stringify(next) !== JSON.stringify(floors.value)) floors.value = next
    })
    await bridge.onVisible?.((visible) => sync.show(visible))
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
    await bridge.onOwner?.((owner) => void setOwner(owner))
    stopSuccess = await bridge.onSuccess?.(() => {
      if (!settings.value.paused) act({ kind: 'success' })
    })
    if (bridge.findUpdate && !import.meta.env.DEV) {
      stopUpdates = autoUpdate({
        find: bridge.findUpdate,
        // Ni par-dessus un jeu ou une vidéo, ni en pleine saisie, ni pour faire
        // réapparaître des créatures cachées.
        busy: () => held.value || fullscreen.value || floors.value.some((f) => f.covered),
        save: persist,
      })
    }
  })
  onUnmounted(() => {
    stopTicking?.()
    stopSuccess?.()
    stopUpdates?.()
    sync.disconnect()
  })

  return {
    state,
    settings,
    cheats,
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
    elsewhere,
    sync,
    friendCode,
    friends,
    parcels: waiting,
    openParcel,
    offer,
    offering,
    meeting,
    greeted,
    act,
    persist,
    apply,
    updateSettings,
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
