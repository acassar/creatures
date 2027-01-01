/**
 * Comptes facultatifs, par Discord : ils retrouvent une partie perdue et donnent,
 * aux membres du serveur Discord du jeu, un œuf rare offert.
 *
 * Le serveur ne garde de Discord qu'une empreinte du numéro de compte, et le code
 * de synchro de la partie chiffré avec un secret qui n'est pas dans les données.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export interface DiscordConfig {
  clientId: string
  clientSecret: string
  guildId: string
  /** Adresse publique du serveur : Discord y renvoie le joueur. */
  publicUrl: string
  /** Chiffre les codes de synchro ; le perdre, c'est perdre les comptes. */
  secret: string
  api: string
}

export interface Account {
  /** Code de synchro chiffré ; absent après « retirer le compte ». */
  sealed?: string
  /** L'œuf offert a été donné : jamais deux fois au même compte Discord. */
  egg?: boolean
}

export interface Identity {
  /** Empreinte du compte Discord. */
  id: string
  /** Membre du serveur Discord du jeu, règles acceptées. */
  member: boolean
}

interface Pending {
  state: string
  expires: number
  tries: number
  who?: Identity
  code?: string
  /** Le retour de Discord en cours ou déjà traité, et le code montré. */
  back?: { code: string; shown: Promise<string> }
}

const LASTS_MS = 10 * 60_000
const MAX_PENDING = 500
const MAX_TRIES = 5

export class Accounts {
  /** Connexions en cours, par billet : seul l'appareil qui l'a demandée le connaît. */
  private readonly pending = new Map<string, Pending>()

  constructor(
    private readonly discord: DiscordConfig,
    private readonly dir: string,
  ) {}

  start(now = Date.now()): { ticket: string; url: string } {
    for (const [ticket, p] of this.pending) if (p.expires < now) this.pending.delete(ticket)
    if (this.pending.size >= MAX_PENDING) this.pending.delete(this.pending.keys().next().value!)
    const ticket = randomBytes(24).toString('hex')
    const state = randomBytes(24).toString('hex')
    this.pending.set(ticket, { state, expires: now + LASTS_MS, tries: 0 })
    return { ticket, url: `${this.discord.publicUrl}/discord/aller/${state}` }
  }

  /** La page Discord qui demande son accord au joueur ; `null` si la demande n'est plus là. */
  authorizeUrl(state: string): string | null {
    if (!this.byState(state)) return null
    const query = new URLSearchParams({
      response_type: 'code',
      client_id: this.discord.clientId,
      scope: 'identify guilds.members.read',
      state,
      redirect_uri: this.redirect(),
    })
    return `https://discord.com/oauth2/authorize?${query}`
  }

  /**
   * Retour de Discord. Rend le code à recopier dans le jeu : il prouve que la
   * personne qui a accepté est bien celle qui a demandé, et pas quelqu'un à qui
   * on aurait envoyé le lien. Le même retour reçu deux fois (page rechargée,
   * changement de navigateur) redonne le même code : Discord, lui, refuserait de
   * l'échanger à nouveau.
   */
  async confirm(state: string, code: string): Promise<string | null> {
    const pending = this.byState(state)
    if (!pending || !code) return null
    if (pending.back) return pending.back.code === code ? pending.back.shown : null
    const shown = this.identify(code).then((who) => {
      pending.who = who
      pending.code = String(randomInt(1_000_000)).padStart(6, '0')
      return pending.code
    })
    pending.back = { code, shown }
    // Discord n'a pas répondu : le même retour pourra réessayer.
    shown.catch(() => (pending.back = undefined))
    return shown
  }

  /** Billet et code : le compte Discord, une seule fois. */
  redeem(ticket: string, code: string, now = Date.now()): Identity | 'wrong' | 'expired' {
    const pending = this.pending.get(ticket)
    if (!pending || pending.expires < now) return 'expired'
    if (!pending.who || pending.code !== code) {
      if (++pending.tries >= MAX_TRIES) this.pending.delete(ticket)
      return 'wrong'
    }
    this.pending.delete(ticket)
    return pending.who
  }

  async read(id: string): Promise<Account> {
    try {
      return JSON.parse(await readFile(this.path(id), 'utf8')) as Account
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      return {}
    }
  }

  async write(id: string, account: Account): Promise<void> {
    await mkdir(join(this.dir, 'accounts'), { recursive: true })
    const tmp = `${this.path(id)}.tmp`
    await writeFile(tmp, JSON.stringify(account))
    await rename(tmp, this.path(id))
  }

  seal(key: string): string {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.cipherKey(), iv)
    const body = Buffer.concat([cipher.update(key, 'utf8'), cipher.final()])
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
  }

  /** `null` : rien de scellé, ou le secret a changé. */
  open(sealed: string | undefined): string | null {
    if (!sealed) return null
    try {
      const raw = Buffer.from(sealed, 'base64')
      const decipher = createDecipheriv('aes-256-gcm', this.cipherKey(), raw.subarray(0, 12))
      decipher.setAuthTag(raw.subarray(12, 28))
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
    } catch {
      return null
    }
  }

  private byState(state: string): Pending | undefined {
    return [...this.pending.values()].find((p) => p.state === state && p.expires >= Date.now())
  }

  private redirect(): string {
    return `${this.discord.publicUrl}/discord/retour`
  }

  /** Échange le code contre un accès, lit qui c'est, puis oublie l'accès. */
  private async identify(code: string): Promise<Identity> {
    const { api, clientId, clientSecret, guildId } = this.discord
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
    const exchange = await fetch(`${api}/api/oauth2/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${basic}` },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: this.redirect() }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!exchange.ok) throw new Error(`Discord, accès : ${exchange.status}`)
    const { access_token } = (await exchange.json()) as { access_token?: string }
    const get = (path: string) =>
      fetch(`${api}/api${path}`, {
        headers: { Authorization: `Bearer ${access_token}` },
        signal: AbortSignal.timeout(10_000),
      })
    const user = await get('/users/@me')
    if (!user.ok) throw new Error(`Discord, compte : ${user.status}`)
    const { id } = (await user.json()) as { id?: unknown }
    if (typeof id !== 'string') throw new Error('Discord, compte sans numéro')
    const membership = await get(`/users/@me/guilds/${guildId}/member`)
    // 404 : pas membre. Toute autre erreur ne doit pas passer pour un refus.
    if (!membership.ok && membership.status !== 404) throw new Error(`Discord, membre : ${membership.status}`)
    const member = membership.ok && ((await membership.json()) as { pending?: boolean }).pending !== true
    return { id: createHmac('sha256', this.discord.secret).update(`discord:${id}`).digest('hex'), member }
  }

  private cipherKey(): Buffer {
    return createHmac('sha256', this.discord.secret).update('sync-key').digest()
  }

  private path(id: string): string {
    return join(this.dir, 'accounts', `${id}.json`)
  }
}
