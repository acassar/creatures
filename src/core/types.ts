export type Stage = 'egg' | 'baby' | 'child'
export type Variant = 'common' | 'rare' | 'epic' | 'legendary'
export type Category = 'code' | 'game' | 'creative' | 'other'
export type Aptitude = 'code' | 'game' | 'creative' | 'music'
export type Need = 'hunger' | 'play'
export type Demand = 'calm' | 'normal' | 'demanding'
export type Mood =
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

export interface GameState {
  version: 1
  /** XP totale, jamais diminuée par le jeu. */
  xp: number
  /** Variante de couleurs, tirée à l'éclosion. */
  variant: Variant | null
  /** Jauges de 0 (vide) à 100 (satisfaite). */
  gauges: Record<Need, number>
  /** Secondes actives depuis qu'une demande est ignorée. */
  ignoredSeconds: number
  /** Minutes actives cumulées par aptitude (affichées à partir de la V3). */
  aptitudes: Record<Aptitude, number>
  /** Compteurs remis à zéro chaque jour. */
  day: { date: string; activityXp: number; careBonuses: number }
  away: boolean
  celebrateSeconds: number
}

export interface Settings {
  demand: Demand
  /** Noms d'exécutables à compter comme des jeux. */
  games: string[]
  paused: boolean
}
