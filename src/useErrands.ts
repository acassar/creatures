/**
 * Les courses d'une créature : aller au carton, sortir de l'écran avec une
 * friandise, revenir… Chaque étape est un endroit à atteindre, puis un geste.
 */
import { onUnmounted, reactive } from 'vue'

export interface Errand {
  x: number
  carry: string | null
}

export interface Step {
  /** Relu à chaque passage : le carton peut être déplacé en route. */
  to: () => number
  carry?: string
  /** Temps passé sur place avant le geste, en millisecondes. */
  pause?: number
  done?: () => void
}

const TICK_MS = 100
/** Au-delà (créature tenue, retenue), l'étape est tenue pour faite. */
const STEP_MS = 30_000

interface Job {
  steps: Step[]
  since: number
  arrived: number | null
}

/** Un envoi à un ami : elle prend au carton, sort de l'écran avec, puis revient. */
export const sendingRun = (box: () => number, edge: () => number, carry: string): Step[] => [
  { to: box, pause: 700 },
  { to: edge, carry, pause: 1500 },
  { to: box },
]

export function useErrands(
  xs: Record<string, number>,
  present: (key: string) => boolean,
  /** Redescendue devant, sur téléphone. */
  near: (key: string) => boolean = () => true,
) {
  const errands = reactive<Record<string, Errand>>({})
  const jobs = new Map<string, Job>()

  function aim(key: string, step: Step) {
    errands[key] = { x: step.to(), carry: step.carry ?? null }
  }

  function run(key: string, steps: Step[]) {
    // Une course en remplace une autre : ce qu'elle devait faire se fait quand même.
    jobs.get(key)?.steps.forEach((s) => s.done?.())
    jobs.set(key, { steps: [...steps], since: Date.now(), arrived: null })
    aim(key, steps[0]!)
  }

  function finish(key: string) {
    jobs.delete(key)
    delete errands[key]
  }

  const timer = window.setInterval(() => {
    const now = Date.now()
    for (const [key, job] of jobs) {
      // Partie en route : ce qui devait se faire se fait quand même.
      if (!present(key)) {
        finish(key)
        job.steps.forEach((s) => s.done?.())
        continue
      }
      const step = job.steps[0]!
      aim(key, step)
      if (job.arrived === null && Math.abs((xs[key] ?? Infinity) - step.to()) < 2 && near(key)) job.arrived = now
      const waited = job.arrived !== null && now - job.arrived >= (step.pause ?? 0)
      if (!waited && now - job.since < STEP_MS) continue
      job.steps.shift()
      job.since = now
      job.arrived = null
      if (job.steps.length) aim(key, job.steps[0]!)
      else finish(key)
      step.done?.()
    }
  }, TICK_MS)
  onUnmounted(() => window.clearInterval(timer))

  return { errands, run, busy: (key: string) => jobs.has(key) }
}
