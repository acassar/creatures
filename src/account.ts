/**
 * Compte facultatif, par Discord (voir server/src/accounts.ts). La connexion se
 * fait dans le navigateur, qui affiche un code à recopier ici.
 */
export interface SignIn {
  result: 'linked' | 'resume' | 'no-game' | 'game-taken' | 'wrong' | 'expired'
  egg?: 'sent' | 'already' | 'not-member'
  /** `resume` : le code de la partie que le compte garde. */
  key?: string
}

const base = (url: string) => url.trim().replace(/\/+$/, '')

async function call<T>(url: string, path: string, key: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`${base(url)}/discord${path}`, {
    method,
    headers: {
      ...(key && { Authorization: `Bearer ${key}` }),
      ...(!!body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`Serveur : ${response.status}`)
  return response.json() as Promise<T>
}

/** Faux aussi pour un serveur pas encore à jour ou injoignable : rien ne s'affiche. */
export async function accountsEnabled(url: string): Promise<boolean> {
  if (!url) return false
  return call<{ enabled?: boolean }>(url, '', '').then(
    (reply) => reply.enabled === true,
    () => false,
  )
}

export const accountState = (url: string, key: string) =>
  call<{ linked: boolean; egg: boolean }>(url, '/me', key)

export const startSignIn = (url: string) => call<{ ticket: string; url: string }>(url, '/start', '', 'POST')

export const finishSignIn = (url: string, key: string, ticket: string, code: string) =>
  call<SignIn>(url, '/finish', key, 'POST', { ticket, code: code.replace(/\D/g, '') })

export const forgetAccount = (url: string, key: string) => call(url, '/me', key, 'DELETE')

/** La connexion commencée, retrouvée si le téléphone a rechargé la page entre-temps. */
const PENDING_KEY = 'creatures-discord'

export interface Pending {
  server: string
  ticket: string
  url: string
  at: number
  /** Demandée pour retrouver une partie, et non pour relier celle d'ici. */
  join?: boolean
}

export function readPending(server: string, now = Date.now()): Pending | null {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as Pending | null
    return pending && pending.server === server && now - pending.at < 10 * 60_000 ? pending : null
  } catch {
    return null
  }
}

export const writePending = (pending: Pending | null) =>
  pending ? localStorage.setItem(PENDING_KEY, JSON.stringify(pending)) : localStorage.removeItem(PENDING_KEY)
