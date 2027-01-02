/**
 * Deux menus distincts : le menu général (l'appli) et celui d'une créature,
 * ouvert en la touchant. Le carton a le sien.
 */
export const GENERAL = ['collection', 'friends', 'settings', 'account', 'guide'] as const

/** Invitation permanente au serveur Discord du jeu. */
export const DISCORD_URL = 'https://discord.gg/7CBfyQEbKS'

/** Le numéro seul, en pied de menu : la page ajoute sa date de construction, gardée aux réglages. */
export const versionTag = (version: string) => (version ? `v${version.split(' · ')[0]}` : '')

export type Panel = 'status' | 'box' | (typeof GENERAL)[number]

export const isGeneral = (panel: Panel | null) => (GENERAL as readonly (Panel | null)[]).includes(panel)

/** Le retour annoncé, et où l'annonce a mené : la liste si la créature se reposait. */
export interface Brought {
  id: number
  list: boolean
}

/** La trouvaille se redit sur la vue qu'a ouverte l'annonce, renommée ou réaffichée. */
export const showsBrought = ({ id, list }: Brought, panel: Panel | null, current?: number) =>
  list ? panel === 'collection' : panel === 'status' && current === id

/** Largeur d'un menu, et la hauteur qu'on lui laisse au moins une fois remonté. */
export const MENU_WIDTH = 340
const MENU_MIN_HEIGHT = 320

/** Le menu du carton, centré sur lui et gardé dans son moniteur : son bord gauche. */
export function boxMenuLeft(box: number, boxWidth: number, area: { left: number; width: number }) {
  const centered = box + boxWidth / 2 - MENU_WIDTH / 2
  return Math.max(area.left + 8, Math.min(centered, area.left + area.width - MENU_WIDTH - 8))
}

/** La place choisie pour le menu général : part de la largeur et hauteur au-dessus du sol. */
export interface MenuSpot {
  x: number
  up: number
}

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max))
/** À cheval sur deux moniteurs, le menu se pose sur le plus haut des deux sols. */
const under = (left: number, lift: (x: number) => number) =>
  Math.max(lift(left + 1), lift(left + MENU_WIDTH - 1))

/** Où le poser dans la fenêtre : toujours dedans, même sur un écran plus petit qu'avant. */
export function placeMenu(spot: MenuSpot, width: number, height: number, lift: (x: number) => number) {
  const left = clamp(spot.x, 1) * Math.max(0, width - MENU_WIDTH)
  const floor = under(left, lift)
  return { left, bottom: floor + clamp(spot.up, Math.max(0, height - floor - MENU_MIN_HEIGHT)) }
}

/** La place à retenir pour un menu lâché là ; `menu` est sa hauteur : il ne sort pas par le haut. */
export function spotAt(
  left: number,
  bottom: number,
  { width, height, menu }: { width: number; height: number; menu: number },
  lift: (x: number) => number,
): MenuSpot {
  const room = Math.max(1, width - MENU_WIDTH)
  const x = clamp(left, room)
  const floor = under(x, lift)
  return { x: x / room, up: clamp(bottom - floor, Math.max(0, height - floor - Math.max(menu + 16, MENU_MIN_HEIGHT))) }
}

/**
 * L'application relancée ouvre le menu général, ou le laisse sur son onglet.
 * Sans créature, l'accueil est déjà à l'écran : rien ne le recouvre.
 */
export function menuOnRelaunch(panel: Panel | null, creatures: number): Panel | null {
  if (!creatures || isGeneral(panel)) return panel
  return 'collection'
}
