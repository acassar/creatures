import { describe, expect, it } from 'vitest'
import { DISCORD_URL, isGeneral, menuOnRelaunch, placeMenu, spotAt } from '../src/core/menu'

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

  it('[AFF-05] le bouton Discord ouvre une invitation que le bureau accepte', () => {
    expect(DISCORD_URL).toMatch(/^https:\/\/discord\.gg\/[A-Za-z0-9]+$/)
  })

  it('[AFF-02] le menu général déplacé reste dans la bande, à la place choisie', () => {
    const lift = (x: number) => (x < 1000 ? 0 : 100)
    const view = { width: 2340, height: 640, menu: 200 }
    const spot = spotAt(400, 150, view, lift)
    expect(placeMenu(spot, 2340, 640, lift)).toEqual({ left: 400, bottom: 150 })
    // Lâché dehors : ramené au bord, sans passer par-dessus le haut.
    expect(placeMenu(spotAt(9999, 9999, view, lift), 2340, 640, lift)).toEqual({ left: 2000, bottom: 100 + (640 - 100 - 320) })
    expect(placeMenu(spotAt(-50, -50, view, lift), 2340, 640, lift)).toEqual({ left: 0, bottom: 0 })
    // Fenêtre plus petite, ou onglet plus haut : il garde de quoi se lire.
    expect(placeMenu({ x: 1, up: 600 }, 800, 600, () => 0)).toEqual({ left: 460, bottom: 280 })
  })
})
