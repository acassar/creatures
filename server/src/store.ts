import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export interface Stored {
  revision: number
  /** Sauvegarde du client, jamais interprétée par le serveur. */
  data: string | null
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

  /** `null` si l'espace n'existe pas et qu'il n'y a plus de place. */
  async open(id: string): Promise<Stored | null> {
    await mkdir(this.dir, { recursive: true })
    try {
      return JSON.parse(await readFile(this.path(id), 'utf8')) as Stored
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    const spaces = (await readdir(this.dir)).filter((f) => f.endsWith('.json'))
    if (spaces.length >= this.maxSpaces) return null
    const empty: Stored = { revision: 0, data: null }
    await this.write(id, empty)
    return empty
  }

  async write(id: string, stored: Stored): Promise<void> {
    const tmp = `${this.path(id)}.tmp`
    await writeFile(tmp, JSON.stringify(stored))
    await rename(tmp, this.path(id))
  }

  private path(id: string): string {
    return join(this.dir, `${id}.json`)
  }
}
