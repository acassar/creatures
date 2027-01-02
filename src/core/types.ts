import type { ItemId, Items, Outfit } from './items'
import type { Letter } from './letters'
import type { Outing, Place } from './outings'
import type { XpSource } from './rules'

export type Stage = 'egg' | 'baby' | 'child' | 'teen' | 'adult' | 'senior'
export type Variant = 'common' | 'rare' | 'epic' | 'legendary'
/** `unique` : une espèce qu'on ne tire qu'une fois ; aucune couleur n'a cette rareté. */
export type Rarity = Variant | 'unique'
/** 1 à 3 : les œufs proposés à la première connexion. */
export type Shell = 0 | 1 | 2 | 3
export type Species =
  | 'elephant'
  | 'cat'
  | 'frog'
  | 'duck'
  | 'fox'
  | 'axolotl'
  | 'owl'
  | 'redpanda'
  | 'octopus'
  | 'dragon'
  | 'llama'
  | 'dog'
export type Category = 'code' | 'game' | 'creative' | 'other'
export type Aptitude = 'code' | 'game' | 'creative' | 'music'
export type Need = 'hunger' | 'play'
export type Demand = 'calm' | 'normal' | 'demanding'
/** Humeurs du moment, quand rien ne manque : elles évitent qu'elle soit toujours joyeuse. */
export type Temper =
  | 'curious'
  | 'playful'
  | 'cuddly'
  | 'dreamy'
  | 'focused'
  | 'excited'
  | 'dance'
  | 'tired'
  | 'grumpy'
export type Mood =
  | Temper
  | 'happy'
  | 'request'
  | 'bored'
  | 'sulk'
  | 'angry'
  | 'sleep'
  | 'celebrate'

/** Ce que le collecteur transmet : jamais de nom de programme ni de titre. */
export interface Activity {
  idleSeconds: number
  category: Category
  music: boolean
}

export interface Creature {
  id: number
  species: Species
  /** Nom donné par le joueur ; vide, elle porte celui de son espèce. */
  nickname: string
  /** Tirée avec l'œuf, visible à l'éclosion. */
  variant: Variant
  /** Allure de l'œuf choisi à l'accueil ; 0 : l'œuf ordinaire. */
  shell: Shell
  /** Rareté de l'œuf dont elle sort : elle a réglé ses chances et fait son allure. */
  egg: Variant
  /** XP propre, jamais diminuée par le jeu. */
  xp: number
  /** Jauges de 0 (vide) à 100 (satisfaite). */
  gauges: Record<Need, number>
  /** Secondes actives depuis qu'une demande est ignorée. */
  ignoredSeconds: number
  /** Minutes actives vécues par aptitude : elles font l'apparence. */
  aptitudes: Record<Aptitude, number>
  /** La nuit, réveillée par un soin jusqu'à cette date. */
  awakeUntil: number
  celebrateSeconds: number
  /** Humeur du moment ; `null` : joyeuse. */
  temper: Temper | null
  /** Secondes actives avant d'en changer. */
  temperSeconds: number
  /** Affichée : elle vit et grandit. Sinon elle se repose, figée. */
  shown: boolean
  /** Les cosmétiques qu'elle porte, un par emplacement. */
  outfit: Outfit
  /** Partie en sortie : absente de l'écran. Ses jauges baissent ; seul le repos les fige. */
  outing: Outing | null
  /** Œuf offert pour le Discord : il reste chez son maître. */
  bound?: true
  /** Éclose, sans qu'aucun appareil ait encore montré son éclosion. */
  unseen?: true
}

export interface GameState {
  version: 2
  creatures: Creature[]
  /** XP du joueur, qui fait arriver les œufs. */
  playerXp: number
  /** La part de `playerXp` arrivée toute seule : elle ne dit pas qui a joué. */
  autoXp: number
  /** Raretés des trois œufs proposés à l'accueil, tirées une fois ; vide ensuite. */
  starters: Variant[]
  /** Objets possédés et non portés. */
  items: Items
  /** Friandises reçues, qui attendent dans le carton. */
  treats: { id: string; from: string }[]
  /** Lettres lues, les plus anciennes d'abord. */
  letters: Letter[]
  /** La dernière trouvaille rapportée d'une sortie, pour l'annoncer. */
  found: { id: number; item: ItemId; at: number; egg?: true; also?: ItemId; seen?: true } | null
  /** La dernière trouvaille d'une fusion, pour la montrer à qui l'a demandée. */
  fused: { item: ItemId; at: number } | null
  /** Les objets et cosmétiques déjà eus : les carnets. */
  seen: ItemId[]
  /** Les lieux dont le trio a déjà rapporté son cosmétique. */
  trios: Place[]
  /** Quand une sortie a rapporté un œuf pour la dernière fois ; 0 : jamais. */
  outingEggAt: number
  /** Compteurs remis à zéro chaque jour. */
  day: {
    date: string
    /** XP gagnée aujourd'hui, par source (hors XP automatique). */
    xp: Record<XpSource, number>
    /** Secondes d'activité au PC. */
    activeSeconds: number
    /** Amis déjà rencontrés aujourd'hui. */
    met: string[]
  }
  away: boolean
  /** Un PC (application Windows) a fait vivre cette partie. */
  computer: boolean
  /** Dernier moment vécu : les jauges et l'XP automatique sont comptées jusque-là. */
  drainedAt: number
  /** Sans PC : la prochaine demande, pour prévenir page fermée. */
  nextRequest: { id: number; need: Need; at: number } | null
  /** Pseudo montré aux amis. */
  name: string
  /** Codes des amis ajoutés. */
  friends: string[]
  /** Derniers cadeaux ouverts, pour qu'aucun ne compte deux fois. */
  opened: string[]
  /** Numéros des œufs offerts : jamais repris par une autre créature. */
  given: number[]
  /** Espèces uniques déjà obtenues : jamais tirées de nouveau, même offertes. */
  uniques: Species[]
  /** Dons et cadeaux ouverts : départage deux copies d'une partie. */
  trades: number
}

/** Ce qu'on peut se faire annoncer sur le téléphone. */
export const ALERT_KINDS = ['letters', 'attention', 'friends', 'news'] as const
export type AlertKind = (typeof ALERT_KINDS)[number]
/** Notifications du téléphone : au plus tant par jour et par sujet, 0 pour aucune. */
export type Alerts = Record<AlertKind, number>

export interface Settings {
  alerts: Alerts
  demand: Demand
  /** Noms d'exécutables à compter comme des jeux. */
  games: string[]
  paused: boolean
  /** Serveur et code de synchro ; vides tant qu'elle n'est pas configurée. */
  sync: { url: string; key: string }
}
