import { parseVisitor } from '../src/friends.js'
import { describe, expect, it } from 'vitest'
import { summarize } from '../src/summary.js'

const data = JSON.stringify({
  state: {
    creatures: [{ id: 1, xp: 100, gauges: { hunger: 100, play: 100 }, outing: { until: 5000 } }],
    nextRequest: { id: 1, need: 'hunger', at: 9000 },
  },
})

describe('résumé pendant une sortie', () => {
  it('rien à réclamer dehors, puis la demande prévue après le retour', () => {
    expect(summarize(data, 1000)).toMatchObject({ need: null, count: 1 })
    expect(summarize(data, 9000)).toMatchObject({ need: 'hunger' })
  })

  it('[SOIN-04] annonce la demande d’une autre créature rentrée que la première', () => {
    const two = JSON.stringify({
      state: {
        creatures: [
          { id: 1, xp: 100, gauges: { hunger: 100, play: 100 } },
          { id: 2, xp: 100, gauges: { hunger: 60, play: 100 } },
        ],
        nextRequest: { id: 2, need: 'hunger', at: 9000 },
      },
    })
    expect(summarize(two, 9000)).toMatchObject({ id: 1, need: 'hunger' })
  })
})

describe('nom d’une visiteuse', () => {
  const sent = { id: 1, species: 'cat', stage: 'adult', variant: 'common', aptitudes: [] }

  it('[AFF-03] passe au serveur, et un nom trop long ou vide est écarté', () => {
    expect(parseVisitor({ ...sent, nickname: 'Pistache' })?.nickname).toBe('Pistache')
    expect(parseVisitor({ ...sent, nickname: 'x'.repeat(21) })).not.toHaveProperty('nickname')
    expect(parseVisitor({ ...sent, nickname: '' })).not.toHaveProperty('nickname')
  })
})
