import { describe, expect, it } from 'vitest'
import { desktopSync } from '../src/home'
import { movedTo } from '../src/core/link'
import { splitSyncLink } from '../src/core/link'

describe('adresse du téléphone', () => {
  it('sépare le serveur et le code', () => {
    expect(splitSyncLink(' https://c.exemple.fr/#code=abc123 ')).toEqual({
      url: 'https://c.exemple.fr',
      key: 'abc123',
    })
  })
  it('laisse une adresse simple', () => {
    expect(splitSyncLink('https://c.exemple.fr')).toBeNull()
  })
})

describe('adresse du serveur', () => {
  it('[SYNC-08] est préremplie sur PC, une adresse saisie restant', () => {
    expect(desktopSync({ url: '', key: '' })).toEqual({ url: 'https://creatures.nukeapps.fr', key: '' })
    expect(desktopSync({ url: 'https://autre.example', key: 'k' }).url).toBe('https://autre.example')
    expect(desktopSync({ url: '', key: 'k' }).url).toBe('')
  })

  it('[SYNC-09] ne change que pour une autre adresse https, sans chemin', () => {
    expect(movedTo('https://ancien.example/', 'https://creatures.nukeapps.fr')).toBe('https://creatures.nukeapps.fr')
    expect(movedTo('https://creatures.nukeapps.fr/', 'https://creatures.nukeapps.fr')).toBeNull()
    expect(movedTo('https://ancien.example', 'http://nukeapps.fr')).toBeNull()
    expect(movedTo('https://ancien.example', 'https://a@b.example')).toBeNull()
    expect(movedTo('https://ancien.example', undefined)).toBeNull()
  })
})
