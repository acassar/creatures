/**
 * Les petits sons (AFF-07), fabriqués par le navigateur : aucun fichier. Coupés tant
 * qu'on ne les active pas ; le choix est propre à l'appareil, hors de la sauvegarde.
 */
import { ref } from 'vue'
import type { Rarity } from './core/types'

const KEY = 'creatures-sound'

/** Une note : hauteur de départ et d'arrivée (Hz), début et durée (s). */
type Note = [from: number, to: number, at: number, length: number, wave?: OscillatorType]

const arpeggio = (freqs: number[], step: number, length: number): Note[] =>
  freqs.map((f, i) => [f, f, i * step, length, 'triangle'])

export const SOUNDS = {
  /** Caresse et autres joies. */
  joy: [[660, 990, 0, 0.09], [880, 1320, 0.1, 0.12]],
  eat: [[240, 150, 0, 0.07, 'square'], [230, 140, 0.16, 0.07, 'square'], [220, 130, 0.32, 0.07, 'square']],
  play: [[300, 700, 0, 0.12], [350, 820, 0.18, 0.12]],
  celebrate: arpeggio([523, 659, 784, 1047], 0.09, 0.14),
  /** Elle réclame. */
  request: [[700, 520, 0, 0.14], [700, 480, 0.22, 0.2]],
  /** La coquille craque. */
  crack: [[180, 90, 0, 0.05, 'square'], [200, 100, 0.35, 0.05, 'square'], [220, 110, 0.6, 0.05, 'square']],
  /** Retour de sortie, cadeau ou lettre qui arrive. */
  news: arpeggio([784, 988, 1175], 0.12, 0.22),
  'hatch-common': arpeggio([523, 659, 784], 0.11, 0.25),
  'hatch-rare': arpeggio([523, 659, 784, 1047], 0.11, 0.3),
  'hatch-epic': arpeggio([523, 659, 784, 1047, 1319], 0.12, 0.35),
  'hatch-legendary': arpeggio([392, 523, 659, 784, 1047, 1319, 1568], 0.12, 0.45),
  'hatch-unique': arpeggio([392, 494, 587, 784, 587, 784, 988, 1175, 1568], 0.13, 0.5),
} satisfies Record<string, Note[]> & Record<`hatch-${Rarity}`, Note[]>

export type Sound = keyof typeof SOUNDS

const VOLUME = 0.08
/** Toutes font la fête en même temps : un même son ne se superpose pas. */
const SAME_MS = 400

const stored = typeof window === 'undefined' ? null : localStorage.getItem(KEY)
export const soundOn = ref(stored === '1')

let context: AudioContext | undefined
const last: Partial<Record<Sound, number>> = {}

/** Le navigateur n'ouvre le son que pendant un geste : on l'y prépare. */
function unlock() {
  if (!soundOn.value) return
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
}
if (typeof window !== 'undefined') window.addEventListener('pointerdown', unlock, true)

export function setSound(on: boolean) {
  soundOn.value = on
  localStorage.setItem(KEY, on ? '1' : '0')
  if (!on) return
  unlock()
  // Un aperçu, le temps que le son s'ouvre.
  void context!.resume().then(() => playSound('joy'))
}

export function playSound(name: Sound) {
  if (!soundOn.value || document.visibilityState === 'hidden') return
  context ??= new AudioContext()
  // Pas encore ouvert : rien n'est mis en attente, sinon tout éclaterait d'un coup.
  if (context.state !== 'running') return
  const now = Date.now()
  if (now - (last[name] ?? 0) < SAME_MS) return
  last[name] = now
  for (const [from, to, at, length, wave] of SOUNDS[name] as Note[]) {
    const start = context.currentTime + at
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.type = wave ?? 'sine'
    tone.frequency.setValueAtTime(from, start)
    tone.frequency.exponentialRampToValueAtTime(to, start + length)
    // Le carré sonne bien plus fort que les autres.
    gain.gain.setValueAtTime(wave === 'square' ? VOLUME / 3 : VOLUME, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + length)
    tone.connect(gain).connect(context.destination)
    tone.start(start)
    tone.stop(start + length)
  }
}
