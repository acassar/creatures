import {
  ANGRY_AFTER,
  BORED_AFTER,
  CARE_BONUS_XP,
  CELEBRATE_SECONDS,
  DAILY_ACTIVITY_XP,
  DAILY_CARE_BONUSES,
  DAILY_MEETINGS,
  DAILY_STEP_XP,
  DAILY_SUCCESSES,
  IDLE_AFTER_SECONDS,
  MAX_CREATURES,
  MAX_FRIENDS,
  MAX_NAME,
  MAX_SHOWN,
  MEETING_XP,
  REQUEST_BELOW,
  SUCCESS_CODE_MINUTES,
  STEPS_PER_XP,
  SUCCESS_XP,
  SULK_AFTER,
  XP_PER_ACTIVE_SECOND,
  drainPerSecond,
  drawSpecies,
  drawVariant,
  eggTier,
  stageFor,
} from './rules'
import { TEMPER_MIN, nextTemper, outdated } from './temper'
import type { Activity, Creature, Demand, GameState, Mood, Need, Species } from './types'

export const NEEDS: Need[] = ['hunger', 'play']

/** Partie neuve : aucune créature tant que le premier œuf n'est pas reçu. */
export function newGame(today: string): GameState {
  return {
    version: 2,
    creatures: [],
    playerXp: 0,
    day: { date: today, activityXp: 0, careBonuses: 0, successes: 0, stepXp: 0, met: [] },
    away: false,
    pocketSince: 0,
    name: '',
    friends: [],
  }
}

export function newCreature(
  id: number,
  species: Species,
  random: () => number = Math.random,
): Creature {
  return {
    id,
    species,
    nickname: '',
    variant: drawVariant(random()),
    xp: 0,
    gauges: { hunger: 100, play: 100 },
    ignoredSeconds: 0,
    aptitudes: { code: 0, game: 0, creative: 0, music: 0 },
    celebrateSeconds: 0,
    temper: null,
    temperSeconds: 0,
    shown: true,
    pocket: false,
  }
}

export const shownCount = (state: GameState) => state.creatures.filter((c) => c.shown).length

/** Ajoute un œuf tiré au sort ; il se montre s'il reste une place. */
export function addEgg(state: GameState, random: () => number = Math.random): GameState {
  if (state.creatures.length >= MAX_CREATURES) return state
  const id = Math.max(0, ...state.creatures.map((c) => c.id)) + 1
  const egg = newCreature(id, drawSpecies(random(), random()), random)
  egg.shown = shownCount(state) < MAX_SHOWN
  return { ...state, creatures: [...state.creatures, egg] }
}

/** Le premier œuf, tiré au sort comme les suivants. */
export function startGame(state: GameState, random?: () => number): GameState {
  return state.creatures.length ? state : addEgg(state, random)
}

/** Montre ou met au repos ; il en reste toujours au moins une affichée. */
export function setShown(state: GameState, id: number, shown: boolean): GameState {
  const count = shownCount(state)
  const target = state.creatures.find((c) => c.id === id)
  if (!target || target.shown === shown) return state
  if (shown ? count >= MAX_SHOWN : count <= 1) return state
  return update(state, id, (c) => ({ ...c, shown, pocket: c.pocket && shown }))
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

const dayFor = (state: GameState, today: string) =>
  state.day.date === today
    ? { ...state.day }
    : { date: today, activityXp: 0, careBonuses: 0, successes: 0, stepXp: 0, met: [] }

export interface TickOptions {
  seconds: number
  today: string
  demand: Demand
  random?: () => number
  ignoreDailyCap?: boolean
  /** Heure locale : la nuit, elle fatigue. */
  hour?: number
}

export function tick(state: GameState, activity: Activity, opts: TickOptions): GameState {
  const { seconds, today, demand } = opts
  const day = dayFor(state, today)

  if (!isActive(activity)) {
    const creatures = state.creatures.map((c) => ({ ...c, celebrateSeconds: 0 }))
    return { ...state, creatures, day, away: true }
  }
  // Sans créature, rien à faire grandir : le premier œuf n'est pas reçu.
  if (!state.creatures.length) return { ...state, day, away: false }

  const room = opts.ignoreDailyCap ? Infinity : Math.max(0, DAILY_ACTIVITY_XP - day.activityXp)
  const gained = Math.min(room, seconds * XP_PER_ACTIVE_SECOND)
  day.activityXp += gained
  const minutes = seconds / 60

  const creatures = state.creatures.map((c) => {
    if (!c.shown) return c
    const hatched = stageFor(c.xp) !== 'egg'
    const next: Creature = {
      ...c,
      xp: c.xp + gained,
      gauges: { ...c.gauges },
      aptitudes: { ...c.aptitudes },
      celebrateSeconds: Math.max(0, c.celebrateSeconds - seconds),
    }
    if (activity.category !== 'other') next.aptitudes[activity.category] += minutes
    if (activity.music) next.aptitudes.music += minutes
    if (hatched) {
      if (state.away) next.celebrateSeconds = CELEBRATE_SECONDS
      for (const need of NEEDS) {
        next.gauges[need] = Math.max(0, next.gauges[need] - seconds * drainPerSecond(need, demand))
      }
    }
    next.ignoredSeconds = requests(next).length ? next.ignoredSeconds + seconds : 0
    if (hatched) {
      next.temperSeconds -= seconds
      if (next.temperSeconds <= 0 || outdated(next, activity)) {
        const longDay = day.activityXp >= DAILY_ACTIVITY_XP
        const context = { activity, hour: opts.hour, longDay }
        Object.assign(next, nextTemper(next, context, opts.random ?? Math.random))
      }
    }
    return next
  })

  return earnEggs({ ...state, creatures, day, away: false }, gained, opts.random)
}

/** Compte l'XP du joueur et donne un œuf à chaque palier franchi. */
function earnEggs(state: GameState, gained: number, random?: () => number): GameState {
  const playerXp = state.playerXp + gained
  let next = { ...state, playerXp }
  for (let t = eggTier(state.playerXp); t < eggTier(playerXp); t++) next = addEgg(next, random)
  return next
}

/** Nourrir ou jouer. Répondre à une demande rapporte un bonus, 3 fois par jour. */
export function care(state: GameState, id: number, need: Need, today: string): GameState {
  const c = state.creatures.find((x) => x.id === id)
  if (!c || !c.shown || stageFor(c.xp) === 'egg') return state
  const day = dayFor(state, today)
  const bonus = c.gauges[need] < REQUEST_BELOW && day.careBonuses < DAILY_CARE_BONUSES
  if (bonus) day.careBonuses += 1
  return update({ ...state, day }, id, (x) => ({
    ...x,
    xp: x.xp + (bonus ? CARE_BONUS_XP : 0),
    gauges: { ...x.gauges, [need]: 100 },
    // Un soin suffit à la réconcilier.
    ignoredSeconds: 0,
    temper: null,
    temperSeconds: TEMPER_MIN,
  }))
}

/** Un commit ou une tâche réussie : de l'XP et un peu d'aptitude « codeur ». */
export function success(state: GameState, today: string, random?: () => number): GameState {
  const day = dayFor(state, today)
  if (!state.creatures.length || day.successes >= DAILY_SUCCESSES) return state
  day.successes += 1
  const creatures = state.creatures.map((c) =>
    c.shown
      ? {
          ...c,
          xp: c.xp + SUCCESS_XP,
          aptitudes: { ...c.aptitudes, code: c.aptitudes.code + SUCCESS_CODE_MINUTES },
          celebrateSeconds: stageFor(c.xp) === 'egg' ? 0 : CELEBRATE_SECONDS,
        }
      : c,
  )
  return earnEggs({ ...state, creatures, day }, SUCCESS_XP, random)
}

/** Emporte une créature affichée sur le téléphone, ou la ramène. */
export function setPocket(
  state: GameState,
  id: number,
  pocket: boolean,
  now = Date.now(),
): GameState {
  const target = state.creatures.find((c) => c.id === id)
  if (!target || target.pocket === pocket || (pocket && !target.shown)) return state
  return {
    ...state,
    pocketSince: pocket ? now : state.pocketSince,
    creatures: state.creatures.map((c) =>
      c.id === id ? { ...c, pocket } : pocket ? { ...c, pocket: false } : c,
    ),
  }
}

/** Les pas faits avec la créature emportée, jusqu'au plafond du jour. */
export function walk(state: GameState, steps: number, today: string, random?: () => number): GameState {
  const day = dayFor(state, today)
  const walker = state.creatures.find((c) => c.pocket)
  const gained = Math.min(DAILY_STEP_XP - day.stepXp, steps / STEPS_PER_XP)
  if (!walker || !(gained > 0)) return state
  day.stepXp += gained
  const next = update({ ...state, day }, walker.id, (c) => ({ ...c, xp: c.xp + gained }))
  return earnEggs(next, gained, random)
}

/** Le pseudo du joueur, montré aux amis. */
export function setName(state: GameState, name: string): GameState {
  return { ...state, name: cleanName(name) }
}

export const cleanName = (name: string) => name.trim().slice(0, MAX_NAME).trim()

/** Nomme une créature ; un nom vide lui rend celui de son espèce. */
export function rename(state: GameState, id: number, nickname: string): GameState {
  return update(state, id, (c) => ({ ...c, nickname: cleanName(nickname) }))
}

export function setFriend(state: GameState, code: string, friend: boolean): GameState {
  const others = state.friends.filter((f) => f !== code)
  if (!friend) return { ...state, friends: others }
  if (!/^[0-9a-f]{12}$/.test(code) || others.length >= MAX_FRIENDS) return state
  return { ...state, friends: [...others, code] }
}

/** Ses créatures croisent celles d'un ami : un peu d'XP et la fête. */
export function meet(state: GameState, code: string, today: string): GameState {
  const day = dayFor(state, today)
  if (state.away || !state.friends.includes(code)) return state
  if (day.met.includes(code) || day.met.length >= DAILY_MEETINGS) return state
  day.met = [...day.met, code]
  const creatures = state.creatures.map((c) =>
    c.shown && stageFor(c.xp) !== 'egg'
      ? { ...c, xp: c.xp + MEETING_XP, celebrateSeconds: CELEBRATE_SECONDS }
      : c,
  )
  return { ...state, creatures, day }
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
    need && c.shown && stageFor(c.xp) !== 'egg'
      ? { ...c, gauges: { ...c.gauges, [need]: 100 }, ignoredSeconds: 0 }
      : c,
  )
  return { ...met, creatures, away: state.away }
}

export function mood(c: Creature, away: boolean): Mood {
  if (away) return 'sleep'
  if (c.celebrateSeconds > 0) return 'celebrate'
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
