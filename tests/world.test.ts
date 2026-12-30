import { describe, expect, it } from 'vitest'
import { floorAt, nextStep, screenName, sideOf, type World } from '../src/core/world'

const world = (extra: Partial<World> = {}): World => ({
  screens: [
    { id: 'pc', device: 'desktop' },
    { id: 'code', device: 'phone' },
    { id: 'tel', device: 'phone' },
  ],
  home: 'pc',
  places: {},
  pins: {},
  ...extra,
})

describe('rangée des écrans', () => {
  it('[DEP-03] sous un ordre, avance d’un voisin à la fois', () => {
    const pins = { '1': { to: 'tel', left: null } }
    expect(nextStep(world({ pins }), 'pc', 1)).toEqual({ to: 'code', side: 'right' })
    expect(nextStep(world({ pins, places: { '1': 'code' } }), 'code', 1)).toEqual({
      to: 'tel',
      side: 'right',
    })
    // Arrivée, ou portée par un autre écran : rien à faire ici.
    expect(nextStep(world({ pins, places: { '1': 'tel' } }), 'tel', 1)).toBeNull()
    expect(nextStep(world({ pins }), 'code', 1)).toBeNull()
  })
  it('[DEP-03] attend un écran éteint, et sort chez un ami par un bord libre', () => {
    expect(nextStep(world({ pins: { '1': { to: 'absent', left: null } } }), 'pc', 1)).toBeNull()
    const pins = { '1': { to: 'friend:abc', left: null } }
    expect(nextStep(world({ pins }), 'pc', 1)).toEqual({ to: 'friend:abc', side: 'left' })
    expect(sideOf(world(), 'tel', 'friend:abc')).toBe('right')
    expect(sideOf(world(), 'tel', 'pc')).toBe('left')
  })
  it('nomme les écrans et trouve le moniteur d’une abscisse', () => {
    const two = [
      { id: 'a', device: 'phone' as const },
      { id: 'b', device: 'phone' as const },
    ]
    expect(screenName(two, 'b')).toBe('Téléphone 2')
    const floors = [
      { left: 0, width: 1000, lift: 0 },
      { left: 1000, width: 800, lift: 120 },
    ]
    expect(floorAt(floors, 1200)?.lift).toBe(120)
    expect(floorAt(floors, -50)?.lift).toBe(0)
    expect(floorAt([], 5)).toBeUndefined()
  })
})
