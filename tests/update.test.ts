import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { autoUpdate, CHECK_MS, RETRY_MS } from '../src/update'

describe('mise à jour automatique', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('[MAJ-01] sauvegarde puis installe, une fois le plein écran fini', async () => {
    const calls: string[] = []
    let busy = true
    const stop = autoUpdate({
      find: async () => ({
        install: async () => void calls.push('install'),
        close: async () => {},
      }),
      busy: () => busy,
      save: async () => void calls.push('save'),
    })
    await vi.advanceTimersByTimeAsync(RETRY_MS)
    expect(calls).toEqual([])
    busy = false
    await vi.advanceTimersByTimeAsync(RETRY_MS)
    expect(calls.slice(0, 2)).toEqual(['save', 'install'])
    stop()
  })

  it('réessaie une heure après, sans installer si la sauvegarde échoue', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const install = vi.fn(async () => {})
    const find = vi.fn(async () => ({ install, close: async () => {} }))
    const stop = autoUpdate({
      find,
      busy: () => false,
      save: async () => Promise.reject(new Error('disque plein')),
    })
    await vi.advanceTimersByTimeAsync(CHECK_MS - 1)
    expect(find).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(find).toHaveBeenCalledTimes(2)
    expect(install).not.toHaveBeenCalled()
    stop()
  })
  it('[MAJ-01] refait au bout de 5 min une recherche ratée au lancement', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const find = vi.fn(async () => Promise.reject(new Error('hors ligne')))
    const stop = autoUpdate({ find, busy: () => false, save: async () => {} })
    await vi.advanceTimersByTimeAsync(RETRY_MS)
    expect(find).toHaveBeenCalledTimes(2)
    stop()
  })

  it('remplace une version en attente par la plus récente', async () => {
    const calls: string[] = []
    let latest = 1
    let busy = true
    const stop = autoUpdate({
      find: async () => {
        const n = latest
        return {
          install: async () => void calls.push(`install ${n}`),
          close: async () => void calls.push(`close ${n}`),
        }
      },
      busy: () => busy,
      save: async () => {},
    })
    await vi.advanceTimersByTimeAsync(1)
    latest = 2
    await vi.advanceTimersByTimeAsync(CHECK_MS)
    busy = false
    await vi.advanceTimersByTimeAsync(RETRY_MS)
    expect(calls.slice(0, 2)).toEqual(['close 1', 'install 2'])
    stop()
  })
})
