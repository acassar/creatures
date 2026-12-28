/** Mise à jour de l'application de bureau, sans rien demander. */
export interface PendingUpdate {
  /** Sous Windows, ferme l'application puis la relance à jour. */
  install(): Promise<void>
}

export const RETRY_MS = 5 * 60_000
export const CHECK_MS = 60 * 60_000

export function autoUpdate(host: {
  find(): Promise<PendingUpdate | null>
  /** Vrai : on attend pour installer. */
  busy(): boolean
  save(): Promise<void>
}): () => void {
  let pending: PendingUpdate | null = null
  let checked = -Infinity
  let running = false
  async function step() {
    if (running) return
    running = true
    try {
      if (!pending && Date.now() - checked >= CHECK_MS) {
        checked = Date.now()
        pending = await host.find()
      }
      if (pending && !host.busy()) {
        await host.save()
        await pending.install()
      }
    } catch (error) {
      // Hors ligne ou fichier refusé : on recommencera à la prochaine heure.
      pending = null
      console.error('Mise à jour impossible', error)
    } finally {
      running = false
    }
  }
  void step()
  const timer = setInterval(() => void step(), RETRY_MS)
  return () => clearInterval(timer)
}
