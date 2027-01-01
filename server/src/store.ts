import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Watcher } from './alerts.js'
import type { Profile } from './friends.js'
import type { Parcel } from './gifts.js'
import type { Pin } from './world.js'

export interface Stored {
  revision: number
  /** Sauvegarde du client, jamais interprétée par le serveur. */
  data: string | null
  /** Niveau de version le plus haut ayant écrit la sauvegarde. */
  level?: number
  profile?: Profile
  /** Rangée des écrans et ordres donnés aux créatures. */
  order?: string[]
  pins?: Record<string, Pin>
  /** Téléphones à prévenir. */
  watchers?: Watcher[]
  /** Cadeaux reçus, pas encore ouverts. */
  parcels?: Parcel[]
  /** Derniers envois reçus : un renvoi faute de réponse est reconnu. */
  received?: string[]
  /** Empreinte du compte Discord qui garde cette partie. */
  account?: string
  /** Cette partie a reçu l'œuf offert : pas deux, même avec un autre compte. */
  welcomed?: boolean
}

/** Un fichier par espace, nommé d'après l'empreinte du code : le code n'est pas écrit. */
export class Store {
  constructor(
    private readonly dir: string,
    private readonly maxSpaces: number,
  ) {}

  static id(key: string): string {
    return createHash('sha256').update(key).digest('hex')
  }

  /** Espaces enregistrés ou en cours de l'être, lus une fois sur le disque. */
  private known: Promise<Set<string>> | undefined

  async read(id: string): Promise<Stored> {
    try {
      return JSON.parse(await readFile(this.path(id), 'utf8')) as Stored
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      return { revision: 0, data: null }
    }
  }

  /** Vrai si l'espace existe déjà ou s'il reste de la place. */
  async hasRoom(id: string): Promise<boolean> {
    const known = await this.list()
    return known.has(id) || known.size < this.maxSpaces
  }

  /** Écrit l'espace ; `false` s'il est nouveau et qu'il n'y a plus de place. */
  async write(id: string, stored: Stored): Promise<boolean> {
    const known = await this.list()
    const created = !known.has(id)
    // Aucune attente entre le compte et la réservation.
    if (created && known.size >= this.maxSpaces) return false
    known.add(id)
    try {
      const tmp = `${this.path(id)}.tmp`
      await writeFile(tmp, JSON.stringify(stored))
      await rename(tmp, this.path(id))
    } catch (error) {
      if (created) known.delete(id)
      throw error
    }
    return true
  }

  async ids(): Promise<string[]> {
    return [...(await this.list())]
  }

  private list(): Promise<Set<string>> {
    this.known ??= mkdir(this.dir, { recursive: true })
      .then(() => readdir(this.dir))
      .then((files) => new Set(files.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))))
    this.known.catch(() => (this.known = undefined))
    return this.known
  }

  private path(id: string): string {
    return join(this.dir, `${id}.json`)
  }
}
