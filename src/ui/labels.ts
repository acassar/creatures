import { words } from '../i18n'
import type { SceneKind } from '../core/scenes'
import type { Aptitude, Mood, Rarity, Stage, Variant } from '../core/types'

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
/** La rareté d'une espèce. */
export const RARITIES = words<Rarity>({
  common: ['commune', 'common', 'gewöhnlich'],
  rare: ['rare', 'rare', 'selten'],
  epic: ['épique', 'epic', 'episch'],
  legendary: ['légendaire', 'legendary', 'legendär'],
  unique: ['unique', 'unique', 'einzigartig'],
})
export const APTITUDES = words<Aptitude>({
  code: ['Codeur', 'Coder', 'Programmierer'],
  game: ['Gamer', 'Gamer', 'Gamer'],
  creative: ['Créatif', 'Creative', 'Kreativ'],
  music: ['Mélomane', 'Music lover', 'Musikfan'],
})

export const SCENE_NAMES = words<SceneKind>({
  salut: ['Se saluer', 'Say hello', 'Begrüßen'],
  balle: ['Balle', 'Ball', 'Ball'],
  gouter: ['Goûter', 'Snack', 'Imbiss'],
  danse: ['Danse', 'Dance', 'Tanz'],
  saute: ['Saute-mouton', 'Leapfrog', 'Bockspringen'],
  poursuite: ['Poursuite', 'Chase', 'Fangen'],
  sieste: ['Sieste', 'Nap', 'Nickerchen'],
})
