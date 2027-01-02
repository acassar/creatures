/**
 * Les amis. Chaque espace publie un profil (pseudo et apparence des créatures
 * affichées) ; seuls deux espaces qui se sont ajoutés l'un l'autre le voient.
 */
import { createHash } from 'node:crypto'
import { creatureId } from './world.js'

/** La même limite que dans l’appli (`MAX_FRIENDS`, AMI-01). */
const MAX_FRIENDS = 50

export interface Visitor {
  /** Numéro chez son maître : absent des anciens clients, qui ne l'envoient pas. */
  id?: number
  species: string
  stage: string
  variant: string
  aptitudes: string[]
  /** Le nom que son maître lui a donné. */
  nickname?: string
  wearing?: string
  /** Les cosmétiques portés, un par emplacement. */
  worn?: string[]
  /** Allure d'un œuf choisi à l'accueil, de 1 à 3. */
  shell?: number
  /** Rareté de l'œuf. */
  egg?: string
}

export interface Profile {
  name: string
  /** Codes d'amis ajoutés. */
  friends: string[]
  creatures: Visitor[]
}

/** Ce qu'un ami reçoit : pas la liste des amis des autres. */
export interface FriendView {
  code: string
  name: string
  creatures: Visitor[]
  /** Son appli est ouverte : affiché « en ligne » ou « absent ». */
  online: boolean
}

/** Le code à donner à un ami. Il ne permet pas de retrouver le code de synchro. */
export const friendCode = (spaceId: string): string =>
  createHash('sha256').update(`ami:${spaceId}`).digest('hex').slice(0, 12)

const word = (v: unknown): v is string => typeof v === 'string' && v.length <= 20

/** Une créature telle qu'un ami la voit, bornée ; `null` si la forme est mauvaise. */
export function parseVisitor(c: any): Visitor | null {
  if (!word(c?.species) || !word(c.stage) || !word(c.variant) || !Array.isArray(c.aptitudes)) return null
  return {
    ...(creatureId(c.id) && { id: c.id }),
    species: c.species,
    stage: c.stage,
    variant: c.variant,
    aptitudes: c.aptitudes.filter(word).slice(0, 4),
    ...(word(c.nickname) && c.nickname && { nickname: c.nickname }),
    ...(word(c.wearing) && { wearing: c.wearing }),
    ...(Array.isArray(c.worn) && { worn: c.worn.filter(word).slice(0, 4) }),
    ...([1, 2, 3].includes(c.shell) && { shell: c.shell as number }),
    ...(word(c.egg) && { egg: c.egg }),
  }
}

/** Ne garde que les champs attendus, bornés ; `null` si la forme est mauvaise. */
export function parseProfile(raw: any): Profile | null {
  if (!word(raw?.name) || !Array.isArray(raw.friends) || !Array.isArray(raw.creatures)) return null
  return {
    name: raw.name,
    friends: raw.friends.filter((f: unknown) => typeof f === 'string' && /^[0-9a-f]{12}$/.test(f)).slice(0, MAX_FRIENDS),
    creatures: raw.creatures
      .map(parseVisitor)
      .filter((c: Visitor | null) => c !== null)
      .slice(0, 3),
  }
}
