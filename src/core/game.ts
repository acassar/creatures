import {
  ANGRY_AFTER,
  AWAKE_SECONDS,
  BORED_AFTER,
  AUTO_XP_PER_DAY,
  CARE_POINTS_PER_XP,
  CELEBRATE_SECONDS,
  DAILY_CAPS,
  DAILY_MEETINGS,
  EGG_ODDS,
  FIRST_HATCH_MS,
  HATCH_MS,
  LONG_DAY_SECONDS,
  IDLE_AFTER_SECONDS,
  MAX_FRIENDS,
  MAX_NAME,
  MAX_SHOWN,
  MEETING_XP,
  REQUEST_BELOW,
  STAGE_XP,
  SULK_AFTER,
  drainPerSecond,
  drawRarity,
  drawSpecies,
  drawVariant,
  eggTier,
  stageFor,
  type XpSource,
} from './rules'
import { colorOf, isUnique } from './species'
import { asleep, drainTime } from './sleep'
import { fixedName } from './title'
import { TEMPER_MIN, nextTemper, outdated } from './temper'
import type { Activity, Creature, Demand, GameState, Mood, Need, Shell, Species, Variant } from './types'

export const NEEDS: Need[] = ['hunger', 'play']

const newDay = (date: string): GameState['day'] => ({
  date,
  xp: { care: 0, outings: 0, friends: 0 },
  activeSeconds: 0,
  met: [],
})

/** Partie neuve : aucune créature tant que le premier œuf n'est pas reçu. */
export function newGame(today: string): GameState {
  return {
    version: 2,
    creatures: [],
    playerXp: 0,
    autoXp: 0,
    starters: [],
    items: {},
    treats: [],
    letters: [],
    found: null,
    fused: null,
    seen: [],
    trios: [],
    outingEggAt: 0,
    day: newDay(today),
    away: false,
    computer: false,
    drainedAt: 0,
    nextRequest: null,
    name: '',
    friends: [],
    opened: [],
    given: [],
    uniques: [],
    trades: 0,
  }
}

export function newCreature(
  id: number,
  species: Species,
  random: () => number = Math.random,
  egg: Variant = 'common',
): Creature {
  return {
    id,
    species,
    nickname: '',
    variant: colorOf(species, drawVariant(random(), egg)),
    egg,
    shell: 0,
    xp: 0,
    gauges: { hunger: 100, play: 100 },
    ignoredSeconds: 0,
    aptitudes: { code: 0, game: 0, creative: 0, music: 0 },
    celebrateSeconds: 0,
    awakeUntil: 0,
    temper: null,
    temperSeconds: 0,
    shown: true,
    outfit: {},
    outing: null,
  }
}

export const shownCount = (state: GameState) => state.creatures.filter((c) => c.shown).length

export const nextId = (state: GameState) =>
  Math.max(0, ...state.given, ...state.creatures.map((c) => c.id)) + 1

/** Ajoute un œuf tiré au sort, de la rareté donnée ou tirée ; il se montre s'il reste une place. */
export function addEgg(
  state: GameState,
  random: () => number = Math.random,
  rarity?: Variant,
): GameState {
  const id = nextId(state)
  const obtained = [...state.uniques, ...state.creatures.map((c) => c.species)]
  const shellRarity = rarity ?? drawRarity(random(), EGG_ODDS)
  const species = drawSpecies(random(), random(), obtained, shellRarity)
  const egg = newCreature(id, species, random, shellRarity)
  egg.shown = shownCount(state) < MAX_SHOWN
  return { ...state, creatures: [...state.creatures, egg], uniques: withUnique(state.uniques, egg.species) }
}

/** Retient une espèce unique obtenue. */
export const withUnique = (uniques: Species[], species: Species): Species[] =>
  isUnique(species) && !uniques.includes(species) ? [...uniques, species] : uniques

/** Avant le premier œuf : les raretés des trois proposés, tirées une seule fois. */
export function offerStarters(state: GameState, random: () => number = Math.random): GameState {
  if (state.creatures.length || state.starters.length) return state
  return { ...state, starters: [1, 2, 3].map(() => drawRarity(random(), EGG_ODDS)) }
}

/**
 * Le premier œuf, choisi à l'accueil avec le pseudo : on voit sa rareté, ce qu'il
 * contient reste tiré au sort comme pour les suivants.
 */
export function startGame(
  state: GameState,
  random?: () => number,
  choice: { shell?: Shell; name?: string } = {},
): GameState {
  if (state.creatures.length) return state
  const next = addEgg(state, random, choice.shell ? state.starters[choice.shell - 1] : undefined)
  return {
    ...next,
    starters: [],
    name: cleanName(choice.name ?? '') || next.name,
    creatures: next.creatures.map((c) => ({ ...c, shell: choice.shell ?? 0 })),
  }
}

/** Montre ou met au repos ; il en reste toujours au moins une affichée. */
export function setShown(state: GameState, id: number, shown: boolean): GameState {
  const count = shownCount(state)
  const target = state.creatures.find((c) => c.id === id)
  if (!target || target.shown === shown) return state
  if (shown ? count >= MAX_SHOWN : count <= 1) return state
  return update(state, id, (c) => ({ ...c, shown }))
}

export function update(
  state: GameState,
  id: number,
  change: (c: Creature) => Creature,
): GameState {
  return { ...state, creatures: state.creatures.map((c) => (c.id === id ? change(c) : c)) }
}

/** Date locale au format AAAA-MM-JJ. */
export function localDate(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/** Un jeu au premier plan compte même sans clavier ni souris (manette). */
export function isActive(a: Activity): boolean {
  return a.category === 'game' || a.idleSeconds < IDLE_AFTER_SECONDS
}

export function requests(c: Creature): Need[] {
  if (stageFor(c.xp) === 'egg') return []
  return NEEDS.filter((n) => c.gauges[n] < REQUEST_BELOW)
}

export const dayFor = (state: GameState, today: string): GameState['day'] =>
  state.day.date === today ? { ...state.day, xp: { ...state.day.xp } } : newDay(today)

/** Les créatures affichées grandissent et l'œuf suivant avance d'autant. */
function grow(state: GameState, amount: number, random?: () => number): GameState {
  if (amount <= 0) return state
  // Un œuf ne grandit qu'avec le temps : son éclosion ne dépend pas des gains.
  const creatures = state.creatures.map((c) =>
    c.shown && stageFor(c.xp) !== 'egg' ? { ...c, xp: c.xp + amount } : c,
  )
  return earnEggs({ ...state, creatures }, amount, random)
}

/** Une XP gagnée par le joueur, dans la limite du jour pour sa source. */
export function reward(
  state: GameState,
  source: XpSource,
  amount: number,
  today: string,
  random?: () => number,
): GameState {
  const day = dayFor(state, today)
  const gained = Math.max(0, Math.min(amount, DAILY_CAPS[source] - day.xp[source]))
  day.xp[source] += gained
  return grow({ ...state, day }, gained, random)
}

/** Au-delà, une demande restée sans réponse la fait bouder. */
const MISSED_MS = 24 * 60 * 60_000

/** Un œuf affiché se rapproche de l'éclosion, sans compter pour l'œuf suivant. */
function hatch(c: Creature, gap: number, first: boolean): Creature {
  const gained = (gap / (first ? FIRST_HATCH_MS : HATCH_MS)) * STAGE_XP.baby
  const xp = Math.min(STAGE_XP.baby, c.xp + gained)
  return { ...c, xp, ...(xp >= STAGE_XP.baby && { unseen: true }) }
}

/** Un appareil a montré l'éclosion : aucun n'a plus à la garder en œuf. */
export function reveal(state: GameState, id: number): GameState {
  const creatures = state.creatures.map((c) => {
    if (c.id !== id || !c.unseen) return c
    const { unseen: _, ...seen } = c
    return seen
  })
  return { ...state, creatures }
}

/**
 * Ce qui suit l'heure, application ouverte ou fermée, avec ou sans PC : les jauges,
 * l'éclosion et l'XP automatique. `drainedAt` date le dernier calcul.
 */
export function drain(
  state: GameState,
  now: number,
  demand: Demand,
  random?: () => number,
): GameState {
  const gap = state.drainedAt ? Math.max(0, now - state.drainedAt) : 0
  if (!state.creatures.length) return { ...state, drainedAt: now }
  // Le tout premier œuf : il n'y a encore que lui. L'œuf offert pour le Discord, arrivé
  // avant son éclosion, ne le ralentit pas.
  const own = state.creatures.filter((c) => !c.bound)
  const first = (c: Creature) => state.creatures.length === 1 || (own.length === 1 && own[0] === c)
  const creatures = state.creatures.map((c) => {
    if (!c.shown) return c
    if (stageFor(c.xp) === 'egg') return hatch(c, gap, first(c))
    // En sortie aussi, les jauges baissent : seul le repos les fige.
    if (!gap) return c
    const gauges = { ...c.gauges }
    const worn = drainTime(c, now - gap, now)
    for (const need of NEEDS) {
      gauges[need] = Math.max(0, gauges[need] - (worn / 1000) * drainPerSecond(need, demand))
    }
    const after = { ...c, gauges }
    if (gap >= MISSED_MS && requests(after).length) {
      after.ignoredSeconds = Math.max(after.ignoredSeconds, SULK_AFTER)
    }
    return after
  })
  const auto = (gap / 86_400_000) * AUTO_XP_PER_DAY
  return grow({ ...state, creatures, drainedAt: now, autoXp: state.autoXp + auto }, auto, random)
}

export interface TickOptions {
  seconds: number
  today: string
  random?: () => number
  /** Heure locale : la nuit, elle fatigue. */
  hour?: number
  /** La date, pour savoir lesquelles dorment. */
  now?: number
}

export function tick(state: GameState, activity: Activity, opts: TickOptions): GameState {
  const { seconds, today } = opts
  const day = dayFor(state, today)

  if (!isActive(activity)) {
    const creatures = state.creatures.map((c) => ({ ...c, celebrateSeconds: 0 }))
    return { ...state, creatures, day, away: true }
  }
  // Sans créature : le premier œuf n'est pas reçu.
  if (!state.creatures.length) return { ...state, day, away: false }

  day.activeSeconds += seconds
  const minutes = seconds / 60

  const creatures = state.creatures.map((c) => {
    if (!c.shown) return c
    const hatched = stageFor(c.xp) !== 'egg'
    const next: Creature = {
      ...c,
      gauges: { ...c.gauges },
      aptitudes: { ...c.aptitudes },
      celebrateSeconds: Math.max(0, c.celebrateSeconds - seconds),
    }
    if (activity.category !== 'other') next.aptitudes[activity.category] += minutes
    if (activity.music) next.aptitudes.music += minutes
    if (hatched && !c.outing) {
      if (state.away) next.celebrateSeconds = CELEBRATE_SECONDS
    }
    // Endormie, elle ne réclame pas : rien n'est ignoré et l'humeur attend.
    if (c.outing || (opts.now !== undefined && asleep(c, opts.now))) return next
    next.ignoredSeconds = requests(next).length ? next.ignoredSeconds + seconds : 0
    if (hatched) {
      next.temperSeconds -= seconds
      if (next.temperSeconds <= 0 || outdated(next, activity)) {
        const longDay = day.activeSeconds >= LONG_DAY_SECONDS
        const context = { activity, hour: opts.hour, longDay }
        Object.assign(next, nextTemper(next, context, opts.random ?? Math.random))
      }
    }
    return next
  })

  return { ...state, creatures, day, away: false }
}

/** Compte l'XP du joueur et donne un œuf à chaque palier franchi. */
export function earnEggs(state: GameState, gained: number, random?: () => number): GameState {
  const playerXp = state.playerXp + gained
  let next = { ...state, playerXp }
  for (let t = eggTier(state.playerXp); t < eggTier(playerXp); t++) next = addEgg(next, random)
  return next
}

/** Nourrir ou jouer. Répondre à une demande rapporte de l'XP, jusqu'au plafond du jour. */
export function care(
  state: GameState,
  id: number,
  need: Need,
  today: string,
  random?: () => number,
  now: number = Date.now(),
): GameState {
  return refill(state, id, need, 100, today, random, now)
}

/** Elle a touché un objet lancé : un peu d'amusement. */
export function playToy(
  state: GameState,
  id: number,
  points: number,
  today: string,
  random?: () => number,
  now: number = Date.now(),
): GameState {
  return refill(state, id, 'play', points, today, random, now)
}

/** Remplit une jauge d'au plus `points`, avec les effets d'un soin. */
function refill(
  state: GameState,
  id: number,
  need: Need,
  points: number,
  today: string,
  random: (() => number) | undefined,
  now: number,
): GameState {
  const c = state.creatures.find((x) => x.id === id)
  if (!c || !c.shown || c.outing || stageFor(c.xp) === 'egg') return state
  const filled = Math.min(points, 100 - c.gauges[need])
  const earned = Math.floor(filled / CARE_POINTS_PER_XP)
  const next = update(state, id, (x) => ({
    ...x,
    gauges: { ...x.gauges, [need]: x.gauges[need] + filled },
    // Un soin suffit à la réconcilier.
    ignoredSeconds: 0,
    temper: null,
    temperSeconds: TEMPER_MIN,
    awakeUntil: now + AWAKE_SECONDS * 1000,
  }))
  return reward(next, 'care', earned, today, random)
}

/** Le pseudo du joueur, montré aux amis. */
export function setName(state: GameState, name: string): GameState {
  return { ...state, name: cleanName(name) }
}

export const cleanName = (name: string) => name.trim().slice(0, MAX_NAME).trim()

/** Nomme une créature ; un nom vide lui rend celui de son espèce. */
export function rename(state: GameState, id: number, nickname: string): GameState {
  return update(state, id, (c) => (fixedName(c) ? c : { ...c, nickname: cleanName(nickname) }))
}

const FRIEND_CODE = /^[0-9a-f]{12}$/

/** Un code collé ou recopié : sans espaces, en minuscules. */
export const cleanCode = (input: string) => input.replace(/\s/g, '').toLowerCase()

export type FriendRefusal = 'invalid' | 'own' | 'duplicate' | 'full'

/** Pourquoi ce code, déjà nettoyé, ne peut pas être ajouté ; `null` s'il le peut. */
export function friendRefusal(friends: string[], own: string, code: string): FriendRefusal | null {
  if (!FRIEND_CODE.test(code)) return 'invalid'
  if (code === own) return 'own'
  if (friends.includes(code)) return 'duplicate'
  return friends.length >= MAX_FRIENDS ? 'full' : null
}

export function setFriend(state: GameState, code: string, friend: boolean): GameState {
  const others = state.friends.filter((f) => f !== code)
  if (!friend) return { ...state, friends: others }
  if (!FRIEND_CODE.test(code) || others.length >= MAX_FRIENDS) return state
  return { ...state, friends: [...others, code] }
}

/** Ses créatures croisent celles d'un ami : de l'XP et la fête. */
export function meet(
  state: GameState,
  code: string,
  today: string,
  random?: () => number,
): GameState {
  const day = dayFor(state, today)
  if (state.away || !state.friends.includes(code)) return state
  if (day.met.includes(code) || day.met.length >= DAILY_MEETINGS) return state
  // Sans créature, ou toutes en sortie : la rencontre du jour reste à faire.
  const shown = state.creatures.filter((c) => c.shown)
  if (shown.every((c) => c.outing)) return state
  day.met = [...day.met, code]
  const creatures = state.creatures.map((c) =>
    c.shown && !c.outing && stageFor(c.xp) !== 'egg'
      ? { ...c, celebrateSeconds: CELEBRATE_SECONDS }
      : c,
  )
  return reward({ ...state, creatures, day }, 'friends', MEETING_XP, today, random)
}

export type Gift = 'hello' | 'treat' | 'ball'

/**
 * Rencontre en vrai, côte à côte : on devient amis, la fête, et le cadeau reçu.
 * Contrairement à la rencontre à distance, elle compte même PC inactif.
 */
export function encounter(state: GameState, code: string, gift: Gift, today: string): GameState {
  const friended = setFriend(state, code, true)
  const met = meet({ ...friended, away: false }, code, today)
  const need = gift === 'treat' ? 'hunger' : gift === 'ball' ? 'play' : null
  const creatures = met.creatures.map((c) =>
    need && c.shown && !c.outing && stageFor(c.xp) !== 'egg'
      ? { ...c, gauges: { ...c.gauges, [need]: 100 }, ignoredSeconds: 0 }
      : c,
  )
  return { ...met, creatures, away: state.away }
}

export function mood(c: Creature, away: boolean, now?: number): Mood {
  if (away) return 'sleep'
  if (c.celebrateSeconds > 0) return 'celebrate'
  if (now !== undefined && asleep(c, now)) return 'sleep'
  if (requests(c).length === 0) return c.temper ?? 'happy'
  if (c.ignoredSeconds >= ANGRY_AFTER) return 'angry'
  if (c.ignoredSeconds >= SULK_AFTER) return 'sulk'
  if (c.ignoredSeconds >= BORED_AFTER) return 'bored'
  return 'request'
}

/** Réunit l'activité de plusieurs appareils : le plus récemment utilisé l'emporte. */
export function mergeActivity(own: Activity, others: Activity[]): Activity {
  const all = [own, ...others]
  const best = all
    .filter(isActive)
    .sort(
      (a, b) =>
        Number(a.category === 'other') - Number(b.category === 'other') ||
        a.idleSeconds - b.idleSeconds,
    )[0]
  return best ? { ...best, music: all.some((a) => a.music) } : own
}
