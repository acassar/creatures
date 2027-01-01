import { ref, watch, type Ref } from 'vue'
import { awaiting, eggKey } from './core/flair'
import { stageFor } from './core/rules'
import type { Creature, GameState } from './core/types'

const KEY = 'creatures-eggs'

function load(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

/**
 * Les éclosions à montrer, propres à l'appareil : un œuf éclos application fermée
 * est montré au retour.
 */
export function useHatches(state: Ref<GameState>, ready: Ref<boolean>) {
  const eggs = ref(load())
  function keep(next: string[]) {
    if (next.join() === eggs.value.join()) return
    eggs.value = next
    localStorage.setItem(KEY, JSON.stringify(next))
  }
  // Avant la lecture de la sauvegarde, la partie est vide : ne rien oublier.
  watch(
    () => ready.value && awaiting(eggs.value, state.value.creatures),
    (next) => next && keep(next),
    { immediate: true },
  )
  return {
    due: (c: Creature) => eggs.value.includes(eggKey(c)) && stageFor(c.xp) !== 'egg',
    done: (c: Creature) => keep(eggs.value.filter((other) => other !== eggKey(c))),
  }
}
