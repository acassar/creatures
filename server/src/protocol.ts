/**
 * Messages échangés entre le serveur et les appareils. Un seul appareil à la
 * fois, le meneur, fait vivre les créatures ; les autres affichent son état et
 * lui transmettent leurs gestes et leur activité.
 */
export type Device = 'desktop' | 'phone'

/** Plus le rang est haut, plus l'appareil est prioritaire pour mener. */
export const RANK: Record<Device, number> = { desktop: 1, phone: 0 }

export const MIN_KEY_LENGTH = 24
/** Les créatures ne sont pas limitées : de quoi en garder quelques milliers. */
export const MAX_DATA_BYTES = 1024 * 1024
/** Un suiveur peut proposer sa partie entière au meneur, échappée dans le message. */
export const MAX_RELAY_BYTES = MAX_DATA_BYTES * 2

/** Serveur → appareil, à la connexion et à chaque changement. */
export interface SpaceMessage {
  revision: number
  data: string | null
  leader: boolean
  /** Code à donner à un ami. */
  friendCode: string
  /** Un cadeau renvoyé avec le même `id` n'arrive qu'une fois. */
  once: true
  /** Une version plus récente a écrit : les envois de cet appareil sont refusés. */
  outdated?: true
  /** L'adresse publique du serveur : l'application PC s'y rend (voir `PUBLIC_URL`). */
  address?: string
}

export type PushReply =
  | { ok: true; revision: number; reason?: undefined; data?: undefined }
  /** `outdated` : version en retard. `behind` : l'envoi ferait baisser l'XP ; `data` la redonne. */
  | { ok: false; reason: 'not-leader' | 'invalid' | 'full' | 'storage' | 'outdated' | 'behind'; data?: string }

/** Serveur → appareil : la rangée des écrans et la place des créatures. */
export interface WorldMessage {
  /** De gauche à droite. */
  screens: { id: string; device: Device }[]
  /** L'écran de celles qui ne sont pas dans `places`. */
  home: string | null
  places: Record<string, string>
  /** Ordres en cours ; `left` en millisecondes, `null` jusqu'à nouvel ordre. */
  pins: Record<string, { to: string; left: number | null }>
}

/** Ce qu'on apprend de la personne rencontrée. */
export interface Met {
  code: string
  name: string
  /** Ce qu'elle offre : voir meetings.ts. */
  gift: 'hello' | 'treat' | 'ball'
}

export type MeetReply =
  | { ok: true; code?: string; met?: Met }
  | { ok: false; reason: 'unknown' | 'slow-down' | 'gone' }

export type GiftReply =
  | { ok: true }
  | { ok: false; reason: 'not-friend' | 'full' | 'invalid' | 'storage' }
