/**
 * Deux menus distincts : le menu général (l'appli) et celui d'une créature,
 * ouvert en la touchant. Le carton a le sien.
 */
export const GENERAL = ['collection', 'friends', 'settings', 'guide'] as const

/** Invitation permanente au serveur Discord du jeu. */
export const DISCORD_URL = 'https://discord.gg/7CBfyQEbKS'

export type Panel = 'status' | 'box' | (typeof GENERAL)[number]

export const isGeneral = (panel: Panel | null) => (GENERAL as readonly (Panel | null)[]).includes(panel)

/**
 * L'application relancée ouvre le menu général, ou le laisse sur son onglet.
 * Sans créature, l'accueil est déjà à l'écran : rien ne le recouvre.
 */
export function menuOnRelaunch(panel: Panel | null, creatures: number): Panel | null {
  if (!creatures || isGeneral(panel)) return panel
  return 'collection'
}
