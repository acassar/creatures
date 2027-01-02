import { expect, test } from 'vitest'
import { parseProfile } from '../src/friends'

test('[AMI-01] le serveur garde 50 amis, pas un de plus', () => {
  const friends = Array.from({ length: 51 }, (_, i) => i.toString(16).padStart(12, '0'))
  const profile = parseProfile({ name: 'moi', friends, creatures: [] })
  expect(profile?.friends).toEqual(friends.slice(0, 50))
})
