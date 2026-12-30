import { describe, expect, it } from 'vitest'
import { SPECIES } from '../src/core/species'
import { detect, setLang } from '../src/i18n'

describe('langues', () => {
  it('[LANG-01] suit la première langue connue de l’appareil, sinon l’anglais', () => {
    expect(detect(['de-AT', 'en'])).toBe('de')
    expect(detect(['es-ES', 'fr-FR'])).toBe('fr')
    expect(detect(['es'])).toBe('en')
  })

  it('traduit les libellés au moment où on les lit', () => {
    globalThis.localStorage ??= { setItem() {}, removeItem() {} } as unknown as Storage
    setLang('de')
    expect(SPECIES.cat.name).toBe('Katze')
    setLang('')
    expect(SPECIES.cat.name).toBe('Chat')
  })
})
