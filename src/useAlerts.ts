/** Sur téléphone : transmet au système le réglage des notifications. */
import { ref, watch } from 'vue'
import { bridge } from './bridge'
import type { Alerts } from './core/types'
import type { Game } from './useGame'

const PER_DAY: Record<Alerts, number> = { off: 0, rare: 1, often: 3 }

export function useAlerts(game: Game) {
  const refused = ref(false)
  if (bridge.alerts) {
    watch(
      () => {
        const { alerts, sync } = game.settings.value
        return game.ready.value ? JSON.stringify({ max: PER_DAY[alerts], ...sync }) : ''
      },
      async (json) => {
        if (!json) return
        try {
          refused.value = !(await bridge.alerts!(JSON.parse(json)))
        } catch (error) {
          console.error('Notifications', error)
        }
      },
    )
  }
  return { refused }
}
