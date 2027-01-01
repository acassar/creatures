/** L'envoi Web Push. Les clés du serveur sont créées une fois, dans ses données. */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { generateVAPIDKeys, sendNotification } from 'web-push'
import type { Watcher } from './alerts.js'

interface Keys {
  publicKey: string
  privateKey: string
}

export class Push {
  private keys: Promise<Keys> | undefined

  constructor(
    private readonly dir: string,
    private readonly subject: string,
  ) {}

  async publicKey(): Promise<string> {
    return (await this.load()).publicKey
  }

  /** `gone` : le téléphone n'est plus abonné. */
  async send(to: Watcher, body: string, topic?: string): Promise<'sent' | 'gone' | 'failed'> {
    try {
      await sendNotification(
        { endpoint: to.endpoint, keys: to.keys },
        // Un sujet n'efface pas l'annonce d'un autre sur l'écran verrouillé.
        JSON.stringify({ title: 'Créature', body, tag: topic }),
        {
          vapidDetails: { subject: this.subject, ...(await this.load()) },
          TTL: 12 * 3600,
          timeout: 10_000,
        },
      )
      return 'sent'
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) return 'gone'
      console.error('Notification non envoyée', status ?? (error as Error).message)
      return 'failed'
    }
  }

  private load(): Promise<Keys> {
    // Pas en `.json` : le magasin compterait ce fichier comme un espace.
    const path = join(this.dir, 'vapid.key')
    this.keys ??= readFile(path, 'utf8').then(
      (saved) => JSON.parse(saved) as Keys,
      async (error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error
        const keys = generateVAPIDKeys()
        await mkdir(this.dir, { recursive: true })
        await writeFile(`${path}.tmp`, JSON.stringify(keys), { mode: 0o600 })
        await rename(`${path}.tmp`, path)
        return keys
      },
    )
    this.keys.catch(() => (this.keys = undefined))
    return this.keys
  }
}
