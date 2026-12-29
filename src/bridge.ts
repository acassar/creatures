/**
 * Lien avec le côté Rust. Hors de Tauri (navigateur, `npm run dev`), un
 * remplaçant permet de travailler sur l'interface : activité constante et
 * sauvegarde dans le localStorage.
 */
import { getVersion } from '@tauri-apps/api/app'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { check } from '@tauri-apps/plugin-updater'
import type { Activity, Need } from './core/types'
import type { Floor } from './core/world'
import type { Device } from './sync'
import type { PendingUpdate } from './update'
import { askPermission, pushSupported, webAlerts } from './webpush'

export interface Snapshot extends Activity {
  fullscreen: boolean
}

export interface WidgetContent {
  title: string
  status: string
  /** PNG en base64. */
  image: string
  care: boolean
}

export interface Region {
  x: number
  y: number
  w: number
  h: number
}

export type TrayAction = 'toggle' | 'show' | 'settings' | 'cheats' | 'pause' | 'quit'

export interface Bridge {
  device: Device
  /** L'application installée sur un téléphone. */
  mobile?: boolean
  /** Réussites (commit, tâche) signalées par l'hôte : VS Code seulement. */
  onSuccess?(handler: () => void): Promise<() => void>
  /** VS Code : vrai si cette fenêtre fait vivre et écrit la partie. */
  onOwner?(handler: (owner: boolean) => void): Promise<() => void>
  /** Bureau : les moniteurs que couvre la fenêtre, à chaque battement. */
  onFloors?(handler: (floors: Floor[]) => void): Promise<unknown>
  /** VS Code : la vue est visible ou repliée. */
  onVisible?(handler: (visible: boolean) => void): Promise<unknown>
  /** Téléphone : le widget d'accueil et ce qui a fait ouvrir l'application. */
  widget?: {
    show(content: WidgetContent): Promise<unknown>
    /** Propose de le poser sur l'accueil ; faux si le lanceur ne sait pas. */
    pin(): Promise<boolean>
    /** Le soin demandé depuis le widget, une seule fois. */
    launch(): Promise<Need | null>
  }
  /** Téléphone : le podomètre. Rien n'en sort, sauf un nombre de pas. */
  steps?: {
    /** Demande l'autorisation ; faux si elle est refusée. */
    permit(): Promise<boolean>
    /** Pas faits depuis `since` (millisecondes). */
    since(since: number): Promise<number>
  }
  /** Téléphone, appli ou page : les notifications, fermée. Faux si refusées. */
  alerts?(options: { max: number; url: string; key: string }): Promise<boolean>
  /** Page : demander l'autorisation pendant le geste qui active les notifications. */
  askAlerts?(): void
  version(): Promise<string>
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
  /**
   * Un battement par seconde. Il vient de Rust dans l'application : la vue web
   * peut brider ses propres minuteries quand un plein écran la recouvre.
   */
  onTick(handler: () => void): Promise<() => void>
}

const tauri: Bridge = {
  device: 'desktop',
  version: getVersion,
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
  onTick: (handler) => listen('tick', () => handler()),
  onFloors: (handler) => listen<Floor[]>('floors', (e) => handler(e.payload)),
}

/** Un minuteur de la page, là où rien d'autre ne donne le battement. */
const everySecond = async (handler: () => void) => {
  const timer = window.setInterval(handler, 1000)
  return () => window.clearInterval(timer)
}

/** Sur téléphone : la sauvegarde passe par Rust, mais rien n'est détecté. */
const android: Bridge = {
  device: 'phone',
  mobile: true,
  version: getVersion,
  activity: async () => ({ idleSeconds: 0, category: 'other', music: false, fullscreen: false }),
  load: tauri.load,
  save: tauri.save,
  backup: tauri.backup,
  quit: async () => {},
  setHitRegions: async () => {},
  onTray: async () => {},
  onTick: everySecond,
  alerts: async (options) =>
    (await invoke<{ granted: boolean }>('plugin:pocket|alerts', options)).granted,
  steps: {
    permit: async () => (await invoke<{ granted: boolean }>('plugin:pocket|permit')).granted,
    since: async (since) =>
      (await invoke<{ steps: number }>('plugin:pocket|steps', { since })).steps,
  },
  widget: {
    show: (content) => invoke('plugin:pocket|widget', { ...content }),
    pin: async () => (await invoke<{ asked: boolean }>('plugin:pocket|pin')).asked,
    launch: async () => (await invoke<{ care?: Need }>('plugin:pocket|launch')).care ?? null,
  },
}

const KEY = 'creatures-save'
const browser: Bridge = {
  // Un navigateur est la « maison » sur le téléphone : il ne détecte rien.
  device: 'phone',
  version: async () => '0.3.0',
  activity: async () => ({ idleSeconds: 0, category: 'other', music: false, fullscreen: false }),
  load: async () => localStorage.getItem(KEY),
  save: async (json) => localStorage.setItem(KEY, json),
  backup: async () => {},
  quit: async () => {},
  setHitRegions: async () => {},
  onTray: async () => {},
  onTick: everySecond,
  alerts: pushSupported ? webAlerts : undefined,
  askAlerts: pushSupported ? askPermission : undefined,
}

// Dans VS Code, l'extension répond à la place de Rust, par messages.
declare const acquireVsCodeApi: undefined | (() => { postMessage(message: unknown): void })

function vscodeBridge(): Bridge {
  const host = acquireVsCodeApi!()
  const waiting = new Map<number, (result: any) => void>()
  const listeners: Record<string, ((payload: any) => void) | undefined> = {}
  let calls = 0
  window.addEventListener('message', ({ data }) => {
    if (data.event) listeners[data.event]?.(data.payload)
    else {
      waiting.get(data.id)?.(data.result)
      waiting.delete(data.id)
    }
  })
  const call = <T>(method: string, ...args: unknown[]) =>
    new Promise<T>((resolve) => {
      waiting.set(++calls, resolve)
      host.postMessage({ id: calls, method, args })
    })
  const on = async (name: string, handler: (payload: any) => void) => {
    listeners[name] = handler
    return () => {
      delete listeners[name]
    }
  }
  return {
    device: 'vscode',
    version: () => call('version'),
    activity: () => call('activity'),
    load: () => call('load'),
    save: (json) => call('save', json),
    backup: () => call('backup'),
    quit: async () => {},
    setHitRegions: async () => {},
    onTray: (handler) => on('tray', handler),
    onTick: (handler) => on('tick', handler),
    onSuccess: (handler) => on('success', handler),
    onOwner: (handler) => on('owner', handler),
    onVisible: (handler) => on('visible', handler),
  }
}

export const bridge: Bridge =
  typeof acquireVsCodeApi === 'function'
    ? vscodeBridge()
    : !isTauri()
      ? browser
      : /Android/.test(navigator.userAgent)
        ? android
        : tauri
