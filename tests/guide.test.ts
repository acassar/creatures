import { describe, expect, it } from 'vitest'
import { commonBeforeUnique, oneIn, overall } from '../src/core/guide'

describe('guide', () => {
  it('[GUIDE-01] [RARE-02] annonce les chances des règles', () => {
    expect(Math.round(overall('common'))).toBe(60)
    expect(Math.round(commonBeforeUnique())).toBe(57)
    expect(Math.round(overall('legendary'))).toBe(2)
    expect(oneIn('legendary', 'legendary')).toBe(948)
  })
})
