import { afterEach, describe, expect, it, vi } from 'vitest'

function fake(saved: string | null, visibility = 'visible') {
  const started: number[] = []
  const store = new Map<string, string>(saved === null ? [] : [['creatures-sound', saved]])
  const param = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }
  class Context {
    state = 'running'
    currentTime = 0
    destination = {}
    resume = () => Promise.resolve()
    createGain = () => ({ gain: param, connect: () => {} })
    createOscillator = () => ({
      type: 'sine',
      frequency: param,
      connect: (node: unknown) => ({ connect: () => node }),
      start: (at: number) => started.push(at),
      stop: () => {},
    })
  }
  vi.resetModules()
  vi.stubGlobal('window', { addEventListener: () => {} })
  vi.stubGlobal('document', { visibilityState: visibility })
  vi.stubGlobal('AudioContext', Context)
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  })
  return { started, store }
}

// Vue sonde le navigateur au chargement : une valeur simple suffit ici.
vi.mock('vue', () => ({ ref: <T>(value: T) => ({ value }) }))

afterEach(() => vi.unstubAllGlobals())

describe('sons', () => {
  it('[AFF-07] sont coupés tant qu’on ne les active pas', async () => {
    const { started } = fake(null)
    const { soundOn, playSound } = await import('../src/sound')
    playSound('joy')
    expect(soundOn.value).toBe(false)
    expect(started).toEqual([])
  })

  it('[AFF-07] s’activent et se coupent, choix gardé sur l’appareil', async () => {
    const { started, store } = fake(null)
    const { setSound, playSound } = await import('../src/sound')
    setSound(true)
    playSound('eat')
    expect(started.length).toBeGreaterThan(0)
    expect(store.get('creatures-sound')).toBe('1')
    setSound(false)
    const count = started.length
    playSound('play')
    expect(started.length).toBe(count)
    expect(store.get('creatures-sound')).toBe('0')
  })

  it('[AFF-07] se taisent quand la page est masquée, et ne se superposent pas', async () => {
    const hidden = fake('1', 'hidden')
    ;(await import('../src/sound')).playSound('joy')
    expect(hidden.started).toEqual([])
    const { started } = fake('1')
    const { playSound, SOUNDS } = await import('../src/sound')
    playSound('celebrate')
    playSound('celebrate')
    expect(started.length).toBe(SOUNDS.celebrate.length)
  })
})
