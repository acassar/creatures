/** Mise à jour de l'application de bureau, sans rien demander. */
export interface PendingUpdate {
  /** Sous Windows, ferme l'application puis la relance à jour. */
  install(): Promise<void>
  /** Libère l'installeur téléchargé qu'on n'installera pas. */
  close(): Promise<void>
}

export const RETRY_MS = 5 * 60_000
export const CHECK_MS = 60 * 60_000

export function autoUpdate(host: {
  find(): Promise<PendingUpdate | null>
  /** Vrai : on attend pour installer. */
  busy(): boolean
  save(): Promise<void>
  /** Vrai : le serveur refuse cette version, on cherche sans attendre l'heure. */
  late?(): boolean
}): () => void {
  let pending: PendingUpdate | null = null
  let checked = -Infinity
  let running = false
  async function drop() {
    const old = pending
    pending = null
    await old?.close().catch(() => {})
  }
  async function step() {
    if (running) return
    running = true
    try {
      // Même avec une version en attente : une plus récente a pu sortir depuis.
      if (Date.now() - checked >= CHECK_MS || (!pending && host.late?.())) {
        await drop()
        pending = await host.find()
        // Une recherche ratée (pas encore de réseau au lancement) se refait vite.
        checked = Date.now()
      }
      if (pending && !host.busy()) {
        await host.save()
        await pending.install()
      }
    } catch (error) {
      // Hors ligne ou fichier refusé : on recommencera à la prochaine heure.
      await drop()
      console.error('Mise à jour impossible', error)
    } finally {
      running = false
    }
  }
  void step()
  const timer = setInterval(() => void step(), RETRY_MS)
  return () => clearInterval(timer)
}
