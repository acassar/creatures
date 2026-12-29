/** Sur téléphone : transmet au système le réglage des notifications. */
import { onUnmounted, ref, watch } from 'vue'
import { bridge } from './bridge'
import { lang } from './i18n'
import type { Alerts } from './core/types'
import type { Game } from './useGame'

const PER_DAY: Record<Alerts, number> = { off: 0, rare: 1, often: 3 }
/** Serveur injoignable, ou partie pas encore enregistrée chez lui. */
const RETRY_MS = 30_000

export function useAlerts(game: Game) {
  const refused = ref(false)
  if (bridge.alerts) {
    let wanted = ''
    let retry: ReturnType<typeof setTimeout> | undefined
    // L'un après l'autre : un ancien réglage ne doit pas finir après le nouveau.
    let last = Promise.resolve()
    const apply = () => {
      clearTimeout(retry)
      last = last.then(async () => {
        const json = wanted
        try {
          refused.value = !(await bridge.alerts!(JSON.parse(json)))
        } catch (error) {
          console.error('Notifications', error)
          if (json !== wanted) return
          clearTimeout(retry)
          retry = setTimeout(apply, RETRY_MS)
        }
      })
    }
    watch(
      () => {
        const { alerts, sync } = game.settings.value
        return game.ready.value ? JSON.stringify({ max: PER_DAY[alerts], ...sync, lang: lang() }) : ''
      },
      (json) => {
        if (!json) return
        wanted = json
        apply()
      },
    )
    onUnmounted(() => clearTimeout(retry))
  }
  return { refused }
}
