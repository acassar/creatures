import { describe, expect, it } from 'vitest'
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
