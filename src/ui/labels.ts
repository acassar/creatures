import { t, words } from '../i18n'
import { isUnique } from '../core/species'
import { isSpecial, itemRarity, type ItemId, type Slot } from '../core/items'
import type { Aptitude, Mood, Rarity, Species, Stage, Variant } from '../core/types'

export const MOODS = words<Mood>({
  happy: ['Joyeux', 'Happy', 'Fröhlich'],
  curious: ['Curieux', 'Curious', 'Neugierig'],
  playful: ['Joueur', 'Playful', 'Verspielt'],
  cuddly: ['Câlin', 'Cuddly', 'Verschmust'],
  dreamy: ['Rêveur', 'Dreamy', 'Verträumt'],
  focused: ['Concentré', 'Focused', 'Konzentriert'],
  excited: ['Surexcité', 'Excited', 'Aufgedreht'],
  dance: ['Danse', 'Dancing', 'Tanzt'],
  tired: ['Fatigué', 'Tired', 'Müde'],
  grumpy: ['Grognon', 'Grumpy', 'Mürrisch'],
  request: ['Réclame', 'Asking for you', 'Will etwas'],
  bored: ["S'ennuie", 'Bored', 'Gelangweilt'],
  sulk: ['Boude', 'Sulking', 'Schmollt'],
  angry: ['Fâché', 'Angry', 'Wütend'],
  sleep: ['Dort', 'Asleep', 'Schläft'],
  celebrate: ['Fait la fête', 'Celebrating', 'Feiert'],
})
export const STAGES = words<Stage>({
  egg: ['Œuf', 'Egg', 'Ei'],
  baby: ['Bébé', 'Baby', 'Baby'],
  child: ['Enfant', 'Child', 'Kind'],
  teen: ['Ado', 'Teen', 'Teenager'],
  adult: ['Adulte', 'Adult', 'Erwachsen'],
  senior: ['Senior', 'Senior', 'Senior'],
})
export const VARIANTS = words<Variant>({
  common: ['commune', 'common', 'gewöhnlich'],
  rare: ['rare', 'rare', 'selten'],
  epic: ['épique', 'epic', 'episch'],
  legendary: ['légendaire', 'legendary', 'legendär'],
})
export const EGG_NAMES = words<Variant>({
  common: ['Œuf commun', 'Common egg', 'Gewöhnliches Ei'],
  rare: ['Œuf rare', 'Rare egg', 'Seltenes Ei'],
  epic: ['Œuf épique', 'Epic egg', 'Episches Ei'],
  legendary: ['Œuf légendaire', 'Legendary egg', 'Legendäres Ei'],
})
/** La rareté seule, accordée à « œuf », « objet » ou « cosmétique ». */
export const EGG_TIERS = words<Variant>({
  common: ['commun', 'common', 'gewöhnlich'],
  rare: ['rare', 'rare', 'selten'],
  epic: ['épique', 'epic', 'episch'],
  legendary: ['légendaire', 'legendary', 'legendär'],
})
/** La rareté d'une espèce. */
export const RARITIES = words<Rarity>({
  common: ['commune', 'common', 'gewöhnlich'],
  rare: ['rare', 'rare', 'selten'],
  epic: ['épique', 'epic', 'episch'],
  legendary: ['légendaire', 'legendary', 'legendär'],
  unique: ['unique', 'unique', 'einzigartig'],
})
/** La couleur d'une créature ; une espèce unique n'en a qu'une, on dit sa rareté. */
export const colorLabel = (species: Species, variant: Variant) =>
  isUnique(species)
    ? RARITIES.unique
    : `${t('Variante', 'Variant', 'Variante')} ${VARIANTS[variant]}`

export const APTITUDES = words<Aptitude>({
  code: ['Codeur', 'Coder', 'Programmierer'],
  game: ['Gamer', 'Gamer', 'Gamer'],
  creative: ['Créatif', 'Creative', 'Kreativ'],
  music: ['Mélomane', 'Music lover', 'Musikfan'],
})

export const SLOT_NAMES = words<Slot>({
  head: ['Chapeau', 'Hat', 'Hut'],
  face: ['Visage', 'Face', 'Gesicht'],
  neck: ['Cou', 'Neck', 'Hals'],
  body: ['Corps', 'Body', 'Körper'],
})
/** La rareté d'un objet ou cosmétique ; « ★ » pour celui d'un trio. */
export const itemTier = (id: ItemId) => `${EGG_TIERS[itemRarity(id)]}${isSpecial(id) ? ' ★' : ''}`
