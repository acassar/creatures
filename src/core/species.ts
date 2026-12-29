import { words } from '../i18n'
import type { Rarity, Species } from './types'

const NAMES = words<Species>({
  elephant: ['Éléphant', 'Elephant', 'Elefant'],
  cat: ['Chat', 'Cat', 'Katze'],
  frog: ['Grenouille', 'Frog', 'Frosch'],
  duck: ['Canard', 'Duck', 'Ente'],
  fox: ['Renard', 'Fox', 'Fuchs'],
  axolotl: ['Axolotl', 'Axolotl', 'Axolotl'],
  owl: ['Hibou', 'Owl', 'Eule'],
  llama: ['Lama', 'Llama', 'Lama'],
  redpanda: ['Panda roux', 'Red panda', 'Roter Panda'],
  octopus: ['Pieuvre', 'Octopus', 'Krake'],
  dragon: ['Dragon', 'Dragon', 'Drache'],
  dog: ['Chien', 'Dog', 'Hund'],
})

const species = (id: Species, rarity: Rarity, traits: { smelly?: boolean } = {}) => ({
  rarity,
  ...traits,
  get name() {
    return NAMES[id]
  },
})

export const SPECIES: Record<Species, { name: string; rarity: Rarity; smelly?: boolean }> = {
  elephant: species('elephant', 'common'),
  cat: species('cat', 'common'),
  frog: species('frog', 'common'),
  duck: species('duck', 'common'),
  fox: species('fox', 'rare'),
  axolotl: species('axolotl', 'rare'),
  owl: species('owl', 'rare'),
  llama: species('llama', 'rare'),
  redpanda: species('redpanda', 'epic'),
  octopus: species('octopus', 'epic'),
  dragon: species('dragon', 'legendary'),
  dog: species('dog', 'unique', { smelly: true }),
}

export const ALL_SPECIES = Object.keys(SPECIES) as Species[]

export const isUnique = (s: Species) => SPECIES[s].rarity === 'unique'
