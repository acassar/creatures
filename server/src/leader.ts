import { RANK, type Device } from './protocol.js'

export interface Member {
  id: string
  device: Device
  /** Faux quand sa vue est repliée ou sa page masquée. */
  present?: boolean
  /** Personne ne s'en sert : PC inactif, page masquée ou plus touchée. */
  idle?: boolean
  /** Niveau de sa version ; absent des versions d'avant ce champ. */
  level?: number
}

/**
 * Le plus à jour d'abord : un meneur en retard efface ce que les autres savent de
 * plus. Puis un appareil dont on se sert : le téléphone prend la main quand le PC est
 * inactif. Puis le plus prioritaire ; à rang égal, un écran visible, puis celui déjà
 * en place.
 * Sans PC, une page masquée ne fait rien vivre.
 */
export function chooseLeader(members: Member[], current: string | null): string | null {
  let best = members.find((m) => m.id === current) ?? null
  const used = (m: Member) => m.present !== false && !m.idle
  const score = (m: Member) =>
    (m.level ?? 0) * 100 + Number(used(m)) * 10 + RANK[m.device] * 2 + Number(m.present !== false)
  for (const m of members) if (!best || score(m) > score(best)) best = m
  return best?.id ?? null
}
