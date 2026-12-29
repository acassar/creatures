import { RANK, type Device } from './protocol.js'

export interface Member {
  id: string
  device: Device
  /** Faux quand sa vue est repliée ou sa page masquée. */
  present?: boolean
}

/**
 * Le plus prioritaire ; à rang égal, un écran visible, puis celui déjà en place.
 * Sans PC, une page masquée ne fait rien vivre.
 */
export function chooseLeader(members: Member[], current: string | null): string | null {
  let best = members.find((m) => m.id === current) ?? null
  const score = (m: Member) => RANK[m.device] * 2 + Number(m.present !== false)
  for (const m of members) if (!best || score(m) > score(best)) best = m
  return best?.id ?? null
}
