import { describe, expect, it } from 'vitest'
import { boxMenuLeft, DISCORD_URL, isGeneral, menuOnRelaunch, placeMenu, showsBrought, spotAt, versionTag } from '../src/core/menu'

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

  it('[AFF-08] le pied des menus montre le numéro seul, sur PC comme sur la page', () => {
    expect(versionTag('0.6.0')).toBe('v0.6.0')
    expect(versionTag('0.6 · 02/01/2027 15:00:00')).toBe('v0.6')
    expect(versionTag('')).toBe('')
  })

  it('[OBJ-03] sur PC, le menu du carton s’ouvre au-dessus de lui, sans sortir de l’écran', () => {
    const screen = { left: 1920, width: 1920 }
    // Carton de 96 au milieu : le menu de 340 est centré sur lui.
    expect(boxMenuLeft(2800, 96, screen)).toBe(2678)
    expect(boxMenuLeft(1920, 96, screen)).toBe(1928)
    expect(boxMenuLeft(3744, 96, screen)).toBe(3492)
  })

  it('[AFF-05] le bouton Discord ouvre une invitation que le bureau accepte', () => {
    expect(DISCORD_URL).toMatch(/^https:\/\/discord\.gg\/[A-Za-z0-9]+$/)
  })

  it("[SORT-05] l'annonce touchée redit la trouvaille sur la vue qu'elle a ouverte", () => {
    const card = { id: 1, list: false }
    expect(showsBrought(card, 'status', 1)).toBe(true)
    expect(showsBrought(card, 'status', 2)).toBe(false)
    expect(showsBrought(card, null, 1)).toBe(false)
    // Au repos : la liste, qu'on la réaffiche ou non ensuite.
    expect(showsBrought({ id: 1, list: true }, 'collection', 2)).toBe(true)
    expect(showsBrought({ id: 1, list: true }, 'settings', 2)).toBe(false)
  })

  it('[AFF-02] à cheval sur deux écrans, il se pose sur le plus haut sol', () => {
    const lift = (x: number) => (x < 1000 ? 0 : 144)
    expect(placeMenu({ x: 800 / 2000, up: 0 }, 2340, 640, lift)).toEqual({ left: 800, bottom: 144 })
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
