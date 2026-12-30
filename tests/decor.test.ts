import { describe, expect, it } from 'vitest'
import { momentAt } from '../src/decor'

describe('décor de la maison', () => {
  it("[TEL-03] suit l'heure, aube comprise", () => {
    expect([0, 5, 6, 7, 8, 16, 17, 19, 20, 23].map(momentAt)).toEqual([
      'nuit', 'nuit', 'soir', 'soir', 'jour', 'jour', 'soir', 'soir', 'nuit', 'nuit',
    ])
  })
})
