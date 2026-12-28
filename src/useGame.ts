import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { bridge } from './bridge'
import { applyAction, type Action } from './core/actions'
import { cheatsEnabled, simulate, type Simulation } from './core/cheats'
import type { Friend } from './core/friends'
import { localDate, newGame, tick } from './core/game'
import { DEFAULT_SETTINGS, parseSave } from './core/save'
import type { GameState, Need, Settings, Species } from './core/types'
import { homeSync, isHome } from './home'
import { createSync, type SyncStatus } from './sync'

/** Au-delà (veille du PC, horloge modifiée), le temps écoulé n'est pas compté. */
const MAX_STEP_SECONDS = 5

export function useGame() {
  const today = () => localDate(new Date())
  const state = shallowRef<GameState>(newGame(today()))
  const settings = ref<Settings>({ ...DEFAULT_SETTINGS })
  const fullscreen = ref(false)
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
  /** Un autre appareil fait vivre les créatures. */
  const following = computed(() => syncStatus.value === 'follower')
  const sync = createSync({
    state: () => state.value,
    replace: (next) => (state.value = next),
    today,
    status: (next) => (syncStatus.value = next),
    friendCode: (code) => (friendCode.value = code),
    visitors: (list) => (friends.value = list),
  })
  let last = performance.now()
  let stopTicking: (() => void) | undefined
  let stopSuccess: (() => void) | undefined
  /** La sauvegarde n'a pas pu être lue : ni partie, ni écriture. */
  const loadFailed = ref(false)
  let busy = false
  let sinceSave = 0

  /** Une autre fenêtre VS Code tient la partie : on ne fait que la relire. */
  let passive = false
  async function reload() {
    const json = await bridge.load()
    const save = json === null ? null : parseSave(json, today())
    if (!save) return
    state.value = save.state
    settings.value = save.settings
  }
  async function setOwner(owner: boolean) {
    passive = !owner
    if (passive) return sync.disconnect()
    await reload()
    connect()
  }

  function persist() {
    sinceSave = 0
    // Avant la fin du chargement, écrire effacerait la partie enregistrée.
    if (!ready.value || passive) return Promise.resolve()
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
      if (passive) return await reload()
      const snapshot = await bridge.activity(settings.value.games, settings.value.paused)
      fullscreen.value = snapshot.fullscreen
      if (!settings.value.paused) {
        // Le téléphone ne détecte rien : synchronisé, il ne compte pas comme actif.
        const blind = bridge.device === 'phone' && syncStatus.value !== 'off'
        const own = simulate(
          blind ? { idleSeconds: 3600, category: 'other', music: false } : snapshot,
          cheats.value.simulation,
        )
        if (following.value) {
          if (!blind)
            sync.report({ idleSeconds: own.idleSeconds, category: own.category, music: own.music })
        } else {
          const activity = sync.merged(own)
          // Par tranches d'une minute pour que l'accéléré reste fidèle.
          let left = elapsed * cheats.value.timeScale
          while (left > 0) {
            const seconds = Math.min(left, 60)
            state.value = tick(state.value, activity, {
              seconds,
              today: today(),
              demand: settings.value.demand,
              ignoreDailyCap: cheats.value.ignoreDailyCap,
            })
            left -= seconds
          }
        }
      }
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

  function connect() {
    sync.connect(settings.value.sync.url, settings.value.sync.key, bridge.device)
  }

  function updateSettings(patch: Partial<Settings>) {
    settings.value = { ...settings.value, ...patch }
    if (patch.sync) connect()
    void persist()
  }

  onMounted(async () => {
    cheats.value.enabled = cheatsEnabled(await bridge.version())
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
    if (isHome) settings.value = { ...settings.value, sync: homeSync(settings.value.sync) }
    connect()
    last = performance.now()
    stopTicking = await bridge.onTick(() => void step())
    await bridge.onOwner?.((owner) => void setOwner(owner))
    stopSuccess = await bridge.onSuccess?.(() => {
      if (!settings.value.paused) act({ kind: 'success' })
    })
  })
  onUnmounted(() => {
    stopTicking?.()
    stopSuccess?.()
    sync.disconnect()
  })

  return {
    state,
    settings,
    cheats,
    fullscreen,
    ready,
    loadFailed,
    syncStatus,
    following,
    friendCode,
    friends,
    act,
    persist,
    apply,
    updateSettings,
    care: (id: number, need: Need) => act({ kind: 'care', id, need }),
    choose: (species: Species) => act({ kind: 'starter', species }),
    show: (id: number, shown: boolean) => act({ kind: 'shown', id, shown }),
    today,
  }
}

export type Game = ReturnType<typeof useGame>
