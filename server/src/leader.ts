import { RANK, type Device } from './protocol.js'

export interface Member {
  id: string
  device: Device
}

/** Le plus prioritaire ; à rang égal, celui déjà en place reste. */
export function chooseLeader(members: Member[], current: string | null): string | null {
  let best = members.find((m) => m.id === current) ?? null
  for (const m of members) if (!best || RANK[m.device] > RANK[best.device]) best = m
  return best?.id ?? null
}
