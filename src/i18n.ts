/**
 * Français, anglais, allemand. Chaque texte porte ses trois versions là où il est
 * affiché : `t('Soins', 'Care', 'Pflege')`. La langue vient de l'appareil, et se
 * change dans les réglages ; elle reste propre à chacun, hors de la sauvegarde.
 */
import { ref } from 'vue'

export type Lang = 'fr' | 'en' | 'de'

const KEY = 'creatures-lang'
const isLang = (v: unknown): v is Lang => v === 'fr' || v === 'en' || v === 'de'

/** La première langue connue de l'appareil ; l'anglais pour toutes les autres. */
export function detect(preferred: readonly string[]): Lang {
  return preferred.map((l) => l.slice(0, 2).toLowerCase()).find(isLang) ?? 'en'
}

// Hors d'un navigateur (les tests), le français.
const stored = typeof window === 'undefined' ? null : localStorage.getItem(KEY)
const device = typeof window === 'undefined' ? 'fr' : detect(navigator.languages)

/** Le choix des réglages ; vide : la langue de l'appareil. */
export const choice = ref<Lang | ''>(isLang(stored) ? stored : '')
export const lang = (): Lang => choice.value || device

function mark() {
  if (typeof document !== 'undefined') document.documentElement.lang = lang()
}
mark()

export function setLang(next: string) {
  choice.value = isLang(next) ? next : ''
  if (choice.value) localStorage.setItem(KEY, choice.value)
  else localStorage.removeItem(KEY)
  mark()
}

export const t = (fr: string, en: string, de: string): string => ({ fr, en, de })[lang()]

/** Des libellés rangés par clé, traduits au moment où on les lit. */
export function words<K extends string>(all: Record<K, [string, string, string]>): Record<K, string> {
  const out = {} as Record<K, string>
  for (const key of Object.keys(all) as K[]) {
    const [fr, en, de]: [string, string, string] = all[key]
    Object.defineProperty(out, key, { enumerable: true, get: () => t(fr, en, de) })
  }
  return out
}
