/** Le mode triche force une crotte ou des mouches, sans toucher à la partie. */
import { ref } from 'vue'

export type SmellTrick = 'poop' | 'flies'

export const smellTrick = ref<{ id: number; trick: SmellTrick; at: number } | null>(null)

export function forceSmell(id: number, trick: SmellTrick) {
  smellTrick.value = { id, trick, at: (smellTrick.value?.at ?? 0) + 1 }
}
