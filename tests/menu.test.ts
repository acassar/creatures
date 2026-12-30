import { describe, expect, it } from 'vitest'
import { isGeneral, menuOnRelaunch } from '../src/core/menu'

describe('les deux menus', () => {
  it("[BUR-04] relancer l'appli ouvre le menu général", () => {
    for (const panel of [null, 'status', 'box'] as const) {
      expect(menuOnRelaunch(panel, 1)).toBe('collection')
    }
    expect(menuOnRelaunch('friends', 1)).toBe('friends')
    expect(menuOnRelaunch(null, 0)).toBe(null)
  })

  it("[AFF-02] le menu d'une créature et le carton ne sont pas le menu général", () => {
    expect(isGeneral('status')).toBe(false)
    expect(isGeneral('box')).toBe(false)
    expect(isGeneral('settings')).toBe(true)
  })
})
