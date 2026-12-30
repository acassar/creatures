/**
 * Filet de sécurité : l'XP n'est jamais retirée. Un envoi où elle baisse vient d'une
 * copie en retard ou d'un défaut ; le serveur le refuse.
 */
const read = (data: string): any => {
  try {
    const state = JSON.parse(data).state
    return Array.isArray(state?.creatures) ? state : null
  } catch {
    return null
  }
}

/** Ce qui ne change jamais chez une créature (voir src/core/merge.ts). */
const identity = (c: any) => `${c?.id} ${c?.species} ${c?.variant} ${c?.egg ?? 'common'} ${c?.shell ?? 0}`

/**
 * Ce qui baisserait, ou `null`. Une créature absente a pu être offerte : elle ne
 * compte pas. Sans aucune créature commune, ce n'est plus la même partie.
 */
export function lowered(before: string | null, after: string): string | null {
  const old = before === null ? null : read(before)
  const next = old && read(after)
  if (!next) return null
  const known = new Map<string, number>(old.creatures.map((c: any) => [identity(c), Number(c?.xp)]))
  let shared = false
  for (const c of next.creatures.filter(Boolean)) {
    const xp = known.get(identity(c))
    if (xp === undefined) continue
    shared = true
    if (Number(c.xp) < xp - 0.001) return `créature ${c.id}, ${Math.round(xp)} puis ${Math.round(c.xp)}`
  }
  if (shared && Number(next.playerXp) < Number(old.playerXp) - 0.001) {
    return `joueur, ${Math.round(old.playerXp)} puis ${Math.round(next.playerXp)}`
  }
  return null
}
