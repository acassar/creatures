import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { autoUpdate, CHECK_MS, RETRY_MS } from '../src/update'

describe('mise à jour automatique', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('sauvegarde puis installe, une fois le plein écran fini', async () => {
    const calls: string[] = []
    let busy = true
    const stop = autoUpdate({
      find: async () => ({ install: async () => void calls.push('install') }),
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
    const find = vi.fn(async () => ({ install }))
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
})
