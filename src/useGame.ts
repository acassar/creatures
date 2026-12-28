import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { bridge } from './bridge'
import { cheatsEnabled, simulate, type Simulation } from './core/cheats'
import { care, localDate, newGame, tick } from './core/game'
import { DEFAULT_SETTINGS, parseSave } from './core/save'
import type { GameState, Need, Settings } from './core/types'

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
  let last = performance.now()
  let stopTicking: (() => void) | undefined
  /** La sauvegarde n'a pas pu être lue : ni partie, ni écriture. */
  const loadFailed = ref(false)
  let busy = false
  let sinceSave = 0

  function persist() {
    sinceSave = 0
    // Avant la fin du chargement, écrire effacerait la partie enregistrée.
    if (!ready.value) return Promise.resolve()
    return bridge.save(JSON.stringify({ state: state.value, settings: settings.value }))
  }

  async function step() {
    if (busy) return
    busy = true
    try {
      const now = performance.now()
      const elapsed = Math.min((now - last) / 1000, MAX_STEP_SECONDS)
      last = now
      const snapshot = await bridge.activity(settings.value.games, settings.value.paused)
      fullscreen.value = snapshot.fullscreen
      if (!settings.value.paused) {
        const activity = simulate(snapshot, cheats.value.simulation)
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

  function updateSettings(patch: Partial<Settings>) {
    settings.value = { ...settings.value, ...patch }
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
    last = performance.now()
    stopTicking = await bridge.onTick(() => void step())
  })
  onUnmounted(() => stopTicking?.())

  return {
    state,
    settings,
    cheats,
    fullscreen,
    ready,
    loadFailed,
    persist,
    apply,
    updateSettings,
    care: (need: Need) => apply((s) => care(s, need, today())),
    today,
  }
}

export type Game = ReturnType<typeof useGame>
