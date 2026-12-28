import { describe, expect, it } from 'vitest'
import { newCreature } from '../src/core/game'
import { STAGE_XP } from '../src/core/rules'
import { picture, title, widgetCreature } from '../src/core/widget'

const egg = newCreature(1, 'cat', () => 0)
const cat = { ...newCreature(2, 'cat', () => 0), xp: STAGE_XP.child }

describe('widget', () => {
  it('préfère une créature éclose, parmi les affichées', () => {
    expect(widgetCreature([egg, cat])).toBe(cat)
    expect(widgetCreature([egg, { ...cat, shown: false }])).toBe(egg)
    expect(widgetCreature([])).toBeUndefined()
  })
  it("ne révèle pas l'espèce d'un œuf", () => {
    expect(title(egg)).toBe('Un œuf mystérieux')
    expect(title(cat)).toBe('Chat')
  })
  it('suit son âge et son humeur', () => {
    expect(picture(cat, false)).toMatchObject({ stage: 'child', mood: 'happy' })
    expect(picture(cat, true).mood).toBe('sleep')
  })
})
