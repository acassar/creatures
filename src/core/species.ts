import { words } from '../i18n'
import type { Rarity, Species, Variant } from './types'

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

/** `fixedName` : le nom qu'elle porte une fois éclose, sans pouvoir en changer. */
interface Traits {
  smelly?: boolean
  fixedName?: string
}

const species = (id: Species, rarity: Rarity, traits: Traits = {}) => ({
  rarity,
  ...traits,
  get name() {
    return NAMES[id]
  },
})

export const SPECIES: Record<Species, { name: string; rarity: Rarity } & Traits> = {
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
  dog: species('dog', 'unique', { smelly: true, fixedName: 'Monch' }),
}

export const ALL_SPECIES = Object.keys(SPECIES) as Species[]

export const isUnique = (s: Species) => SPECIES[s].rarity === 'unique'

/** Une espèce unique n'a qu'une rareté, pas de variantes de couleurs. */
export const colorOf = (s: Species, variant: Variant): Variant => (isUnique(s) ? 'common' : variant)
