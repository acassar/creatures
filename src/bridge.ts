/**
 * Lien avec le côté Rust. Hors de Tauri (navigateur, `npm run dev`), un
 * remplaçant sert la page du téléphone (et `npm run dev`) : elle ne détecte que
 * les gestes sur elle, et sa sauvegarde est dans le localStorage.
 */
import { getVersion } from '@tauri-apps/api/app'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { check } from '@tauri-apps/plugin-updater'
import type { Activity, Alerts } from './core/types'
import type { Floor } from './core/world'
import type { Device } from './sync'
import type { PendingUpdate } from './update'
import { askPermission, pushSupported, webAlerts } from './webpush'

export interface Snapshot extends Activity {
  fullscreen: boolean
}

export interface Region {
  x: number
  y: number
  w: number
  h: number
}

export type TrayAction = 'toggle' | 'show' | 'settings' | 'pause' | 'quit'

export interface Bridge {
  device: Device
  /** Bureau : les moniteurs que couvre la fenêtre, à chaque battement. */
  onFloors?(handler: (floors: Floor[]) => void): Promise<unknown>
  /** Page : les notifications, fermée. Faux si refusées. */
  alerts?(options: { limits: Alerts; url: string; key: string; lang: string }): Promise<boolean>
  /** Page : demander l'autorisation pendant le geste qui active les notifications. */
  askAlerts?(): void
  version(): Promise<string>
  /** Bureau : le guide dans sa propre fenêtre ; absent, il s'affiche en plein écran. */
  openGuide?(title: string): Promise<void>
  /** Ouvre un lien dans le navigateur, hors de l'appli. */
  openLink(url: string): Promise<void>
  /** Bureau : la version publiée plus récente, déjà téléchargée et vérifiée. */
  findUpdate?(): Promise<PendingUpdate | null>
  activity(games: string[], paused: boolean): Promise<Snapshot>
  load(): Promise<string | null>
  save(json: string): Promise<void>
  /** Met de côté une sauvegarde illisible avant qu'elle soit écrasée. */
  backup(): Promise<void>
  quit(): Promise<void>
  /** Zones cliquables (pixels CSS) ; ailleurs, les clics traversent la fenêtre. */
  setHitRegions(regions: Region[]): Promise<void>
  onTray(handler: (action: TrayAction) => void): Promise<unknown>
  /** Bureau : les libellés du menu de l'icône, dans la langue choisie. */
  setTrayLabels?(labels: Record<Exclude<TrayAction, 'show'>, string>): Promise<void>
  /**
   * Un battement par seconde. Il vient de Rust dans l'application : la vue web
   * peut brider ses propres minuteries quand un plein écran la recouvre.
   */
  onTick(handler: () => void): Promise<() => void>
}

const tauri: Bridge = {
  device: 'desktop',
  version: getVersion,
  openGuide: (title) => invoke('open_guide', { title }),
  openLink: (url) => invoke('open_link', { url }),
  findUpdate: async () => {
    const update = await check({ timeout: 30_000 })
    if (!update) return null
    // Le délai de la recherche ne doit pas couper un téléchargement lent.
    try {
      await update.download(undefined, { timeout: 10 * 60_000 })
    } catch (error) {
      await update.close().catch(() => {})
      throw error
    }
    return { install: () => update.install(), close: () => update.close() }
  },
  activity: (games, paused) => invoke('activity', { games, paused }),
  load: () => invoke('load_save'),
  save: (json) => invoke('write_save', { json }),
  backup: () => invoke('backup_save'),
  quit: () => invoke('quit'),
  setHitRegions: (regions) => invoke('set_hit_regions', { regions }),
  onTray: (handler) => listen<TrayAction>('tray', (e) => handler(e.payload)),
  setTrayLabels: (labels) => invoke('set_tray_labels', { labels }),
  onTick: (handler) => listen('tick', () => handler()),
  onFloors: (handler) => listen<Floor[]>('floors', (e) => handler(e.payload)),
}

/** Un minuteur de la page, là où rien d'autre ne donne le battement. */
const everySecond = async (handler: () => void) => {
  const timer = window.setInterval(handler, 1000)
  return () => window.clearInterval(timer)
}

/** Dernier geste sur la page : sans toucher, les créatures finissent par dormir. */
let touched = Date.now()
if (typeof document !== 'undefined') {
  const touch = () => (touched = Date.now())
  for (const event of ['pointerdown', 'keydown', 'visibilitychange']) {
    document.addEventListener(event, touch, true)
  }
}

const KEY = 'creatures-save'
const browser: Bridge = {
  // Un navigateur est la « maison » sur le téléphone : il ne détecte rien.
  device: 'phone',
  // La date de construction dit si le serveur sert bien la dernière page.
  version: async () => `${__VERSION__} · ${new Date(__BUILT__).toLocaleString()}`,
  activity: async () => ({
    idleSeconds: (Date.now() - touched) / 1000,
    category: 'other',
    music: false,
    fullscreen: false,
  }),
  load: async () => localStorage.getItem(KEY),
  save: async (json) => localStorage.setItem(KEY, json),
  backup: async () => {},
  quit: async () => {},
  openLink: async (url) => void window.open(url, '_blank', 'noopener'),
  setHitRegions: async () => {},
  onTray: async () => {},
  onTick: everySecond,
  alerts: pushSupported ? webAlerts : undefined,
  askAlerts: pushSupported ? askPermission : undefined,
}

export const bridge: Bridge = isTauri() ? tauri : browser
