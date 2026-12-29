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
})
