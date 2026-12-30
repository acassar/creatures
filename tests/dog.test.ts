import { describe, expect, it } from 'vitest'
import { addEgg, newGame, rename, update } from '../src/core/game'
import { give, openGift } from '../src/core/gifts'
import { carnet } from '../src/core/carnet'
import { drawSpecies } from '../src/core/rules'
import { parseSave } from '../src/core/save'
import { title } from '../src/core/title'
import { FLIES, POOP_EVERY, STINK, newSmell, tickSmell } from '../src/core/smell'

const today = '2026-12-29'
/** Un tirage qui tombe dans la tranche du chien. */
const lucky = () => 0.697

describe('le chien, unique', () => {
  it('[MYS-01] sort dans 0,5 % des tirages, pris sur les communes', () => {
    const rolls = Array.from({ length: 1000 }, (_, i) => drawSpecies((i + 0.5) / 1000, 0))
    expect(rolls.filter((s) => s === 'dog')).toHaveLength(5)
    expect(drawSpecies(lucky(), 0, ['dog'])).not.toBe('dog')
  })

  it("[MYS-01] n'a qu'une rareté, même sauvegardé ou reçu dans une autre couleur", () => {
    // Un œuf légendaire : sa tranche commune s'arrête à 10 %, la couleur tirée serait rare.
    const rolls = [0.097, 0, 0.2]
    const drawn = addEgg(newGame(today), () => rolls.shift()!, 'legendary')
    expect(drawn.creatures[0]).toMatchObject({ species: 'dog', variant: 'common' })
    const old = update(drawn, 1, (c) => ({ ...c, variant: 'epic', xp: 9000 }))
    expect(parseSave(JSON.stringify({ state: old }), today)!.state.creatures[0]!.variant).toBe('common')
    const gift = { kind: 'egg', species: 'dog', variant: 'legendary' } as const
    const received = openGift(newGame(today), { id: 'a', from: 'abcdefabcdef', name: '', gift })
    expect(received.creatures[0]!.variant).toBe('common')
    expect(carnet(old.creatures).find((p) => p.species === 'dog')!.variants).toHaveLength(1)
  })

  it("[MYS-02] n'arrive qu'une fois", () => {
    const state = addEgg(addEgg(newGame(today), lucky, 'common'), lucky, 'common')
    expect(state.creatures.map((c) => c.species === 'dog')).toEqual([true, false])
    expect(state.uniques).toEqual(['dog'])
  })

  it('[MYS-02] ne revient pas après avoir été offert', () => {
    const two = addEgg(addEgg(newGame(today), lucky, 'common'), lucky, 'common')
    const given = give(two, { kind: 'egg', id: 1 })
    const loaded = parseSave(JSON.stringify({ state: given }), today)!.state
    expect(addEgg(loaded, lucky, 'common').creatures.at(-1)!.species).not.toBe('dog')
  })

  it('[MYS-02] reçu en cadeau, il compte comme obtenu', () => {
    const state = openGift(newGame(today), {
      id: 'a',
      from: 'abcdefabcdef',
      name: '',
      gift: { kind: 'egg', species: 'dog', variant: 'common' },
    })
    expect(state.uniques).toEqual(['dog'])
  })
})

describe('Monch', () => {
  const egg = addEgg(newGame(today), lucky, 'common')
  const hatched = update(egg, 1, (c) => ({ ...c, xp: 9000 }))

  it('[MYS-04] [OEUF-07] porte son nom une fois éclos, pas avant', () => {
    expect(title(egg.creatures[0]!)).not.toBe('Monch')
    expect(title(hatched.creatures[0]!)).toBe('Monch')
  })

  it('[MYS-04] ne se renomme pas, même s’il a été nommé dans l’œuf', () => {
    expect(rename(hatched, 1, 'Rex').creatures[0]!.nickname).toBe('')
    const named = update(rename(egg, 1, 'Rex'), 1, (c) => ({ ...c, xp: 9000 }))
    expect(title(named.creatures[0]!)).toBe('Monch')
  })
})

describe('odeur, mouches et crottes', () => {
  const zero = () => 0

  it("[MYS-05] alterne l'odeur et les mouches", () => {
    let smell = newSmell(zero)
    expect([smell.stink.on, smell.flies.on]).toEqual([true, false])
    smell = tickSmell(smell, STINK.on[0], false, zero).smell
    // Les premières mouches arrivent plus vite que les suivantes.
    expect([smell.stink.on, smell.flies.on]).toEqual([false, true])
    smell = tickSmell(smell, FLIES.on[0], false, zero).smell
    expect(smell.flies).toEqual({ on: false, left: FLIES.off[0] })
  })

  it('[MYS-05] ne fait une crotte que réveillée et posée', () => {
    const asleep = tickSmell(newSmell(zero), 10_000, false, zero)
    expect(asleep.pooped).toBe(false)
    const awake = tickSmell(asleep.smell, 10_000, true, zero)
    expect(awake).toMatchObject({ pooped: true, smell: { poop: POOP_EVERY[0] } })
  })
})
