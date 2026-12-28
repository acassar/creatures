/** La créature de poche : l'emmener, et sur téléphone lui compter les pas. */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { bridge } from './bridge'
import type { Game } from './useGame'

/** Depuis quand les pas n'ont pas été comptés : propre à ce téléphone. */
const SINCE_KEY = 'creatures-steps-since'
const EVERY_MS = 60_000

export function useSteps(game: Game) {
  const error = ref('')
  const pocket = computed(() => game.state.value.creatures.find((c) => c.pocket))
  
  async function takeAlong(id: number, take: boolean) {
    error.value = ''
    // Les derniers pas comptent avant qu'elle rentre.
    if (!take) await count()
    // Le guet ci-dessous demande alors le podomètre.
    game.act({ kind: 'pocket', id, pocket: take })
  }

  /** Demande le podomètre ; sans lui, elle reste de poche mais ne gagne rien en marchant. */
  async function start() {
    if (!bridge.steps) return
    try {
      if (!(await bridge.steps.permit())) {
        error.value = "Sans l'autorisation « Activité physique », les pas ne comptent pas."
      }
    } catch (e) {
      error.value = String(e)
    }
  }

  let counting = false
  async function count() {
    // Depuis le dernier relevé, et jamais d'avant son départ.
    const since = Math.max(Number(localStorage.getItem(SINCE_KEY)), game.state.value.pocketSince)
    const { url, key } = game.settings.value.sync
    // Pas de meneur joignable : les pas attendent, le téléphone les garde.
    const reachable = !url || !key || ['leader', 'follower'].includes(game.syncStatus.value)
    if (!bridge.steps || counting || !since || !reachable || !game.ready.value) return
    if (document.visibilityState !== 'visible' || !pocket.value) return
    counting = true
    try {
      const now = Date.now()
      const steps = await bridge.steps.since(since)
      // Le relevé arrive avec un peu de retard : un zéro garde la même date.
      if (steps > 0) {
        game.act({ kind: 'steps', steps })
        localStorage.setItem(SINCE_KEY, String(now))
      }
    } catch (e) {
      error.value = String(e)
    } finally {
      counting = false
    }
  }

  if (bridge.steps) {
    // Emmenée depuis le PC : le téléphone s'en aperçoit à l'ouverture.
    watch(
      () => (game.ready.value ? (pocket.value?.id ?? 0) : null),
      (id) => {
        if (id) void start().then(count)
      },
    )
    watch(() => game.syncStatus.value, () => void count())
    let timer: number | undefined
    onMounted(() => {
      document.addEventListener('visibilitychange', count)
      timer = window.setInterval(count, EVERY_MS)
    })
    onUnmounted(() => {
      document.removeEventListener('visibilitychange', count)
      window.clearInterval(timer)
    })
  }

  return { takeAlong, error }
}
