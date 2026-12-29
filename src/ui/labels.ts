import type { SceneKind } from '../core/scenes'
import type { Aptitude, Mood, Stage, Variant } from '../core/types'

export const MOODS: Record<Mood, string> = {
  happy: 'Joyeux',
  curious: 'Curieux',
  playful: 'Joueur',
  cuddly: 'Câlin',
  dreamy: 'Rêveur',
  focused: 'Concentré',
  excited: 'Surexcité',
  dance: 'Danse',
  tired: 'Fatigué',
  grumpy: 'Grognon',
  request: 'Réclame',
  bored: "S'ennuie",
  sulk: 'Boude',
  angry: 'Fâché',
  sleep: 'Dort',
  celebrate: 'Fait la fête',
}
export const STAGES: Record<Stage, string> = {
  egg: 'Œuf',
  baby: 'Bébé',
  child: 'Enfant',
  teen: 'Ado',
  adult: 'Adulte',
  senior: 'Senior',
}
export const VARIANTS: Record<Variant, string> = {
  common: 'commune',
  rare: 'rare',
  epic: 'épique',
  legendary: 'légendaire',
}
export const APTITUDES: Record<Aptitude, string> = {
  code: 'Codeur',
  game: 'Gamer',
  creative: 'Créatif',
  music: 'Mélomane',
}

export const SCENE_NAMES: Record<SceneKind, string> = {
  salut: 'Se saluer',
  balle: 'Balle',
  gouter: 'Goûter',
  danse: 'Danse',
  saute: 'Saute-mouton',
  poursuite: 'Poursuite',
  sieste: 'Sieste',
}
