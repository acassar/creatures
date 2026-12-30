import type { AccessoryId, ItemId, Items } from './items'
import type { Outing } from './outings'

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
  /** XP propre, jamais diminuée par le jeu. */
  xp: number
  /** Jauges de 0 (vide) à 100 (satisfaite). */
  gauges: Record<Need, number>
  /** Secondes actives depuis qu'une demande est ignorée. */
  ignoredSeconds: number
  /** Minutes actives vécues par aptitude : elles font l'apparence. */
  aptitudes: Record<Aptitude, number>
  celebrateSeconds: number
  /** Humeur du moment ; `null` : joyeuse. */
  temper: Temper | null
  /** Secondes actives avant d'en changer. */
  temperSeconds: number
  /** Affichée : elle vit et grandit. Sinon elle se repose, figée. */
  shown: boolean
  /** L'accessoire qu'elle porte. */
  wearing: AccessoryId | null
  /** Partie en sortie : absente de l'écran, ses jauges ne bougent pas. */
  outing: Outing | null
}

export interface GameState {
  version: 2
  creatures: Creature[]
  /** XP d'activité du joueur, qui fait arriver les œufs. */
  playerXp: number
  /** Objets possédés et non portés. */
  items: Items
  /** Friandises reçues, qui attendent dans le carton. */
  treats: { id: string; from: string }[]
  /** La dernière trouvaille rapportée d'une sortie, pour l'annoncer. */
  found: { id: number; item: ItemId; at: number } | null
  /** Compteurs remis à zéro chaque jour. */
  day: {
    date: string
    activityXp: number
    careBonuses: number
    successes: number
    /** Amis déjà rencontrés aujourd'hui. */
    met: string[]
    /** Friandises d'amis mangées qui ont rapporté de l'XP. */
    snacks: number
  }
  away: boolean
  /** Un PC (application ou VS Code) a fait vivre cette partie. */
  computer: boolean
  /** Sans PC : dernier moment vécu sur le téléphone, et dernière visite récompensée. */
  drainedAt: number
  visitAt: number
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

/** Notifications du téléphone, au plus par jour. */
export type Alerts = 'off' | 'rare' | 'often'

export interface Settings {
  alerts: Alerts
  demand: Demand
  /** Noms d'exécutables à compter comme des jeux. */
  games: string[]
  paused: boolean
  /** Serveur et code de synchro ; vides tant qu'elle n'est pas configurée. */
  sync: { url: string; key: string }
}
