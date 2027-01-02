import { cleanName, newCreature, newGame, shownCount, withUnique } from './game'
import { MAX_OPENED, MAX_TREATS } from './gifts'
import { isItem, outfitOf, parseItems, worn, type ItemId } from './items'
import { parseLetters } from './letters'
import { isPlace, parseOuting } from './outings'
import { ALERT_MAX, MAX_FRIENDS, MAX_SHOWN, STAGE_XP } from './rules'
import { SPECIES, colorOf } from './species'
import { TEMPERS } from './temper'
import { ALERT_KINDS, type Alerts, type Creature, type GameState, type Settings, type Species, type Variant } from './types'

export const DEFAULT_SETTINGS: Settings = {
  demand: 'normal',
  alerts: { letters: 0, attention: 0, friends: 0, news: 0 },
  games: [],
  paused: false,
  sync: { url: '', key: '' },
}

export interface Save {
  state: GameState
  settings: Settings
}

const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback

const VARIANTS = ['common', 'rare', 'epic', 'legendary']

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []

function parseCreature(raw: any, id: number): Creature {
  const base = newCreature(id, 'elephant', () => 0)
  const species = Object.hasOwn(SPECIES, raw?.species) ? raw.species : 'elephant'
  return {
    ...base,
    id: num(raw?.id, id),
    species,
    variant: colorOf(species, VARIANTS.includes(raw?.variant) ? raw.variant : 'common'),
    shell: [1, 2, 3].includes(raw?.shell) ? raw.shell : 0,
    egg: VARIANTS.includes(raw?.egg) ? raw.egg : 'common',
    nickname: typeof raw?.nickname === 'string' ? cleanName(raw.nickname) : '',
    xp: num(raw?.xp, 0),
    gauges: { hunger: num(raw?.gauges?.hunger, 100), play: num(raw?.gauges?.play, 100) },
    ignoredSeconds: num(raw?.ignoredSeconds, 0),
    aptitudes: {
      code: num(raw?.aptitudes?.code, 0),
      game: num(raw?.aptitudes?.game, 0),
      creative: num(raw?.aptitudes?.creative, 0),
      music: num(raw?.aptitudes?.music, 0),
    },
    awakeUntil: num(raw?.awakeUntil, 0),
    temper: TEMPERS.includes(raw?.temper) ? raw.temper : null,
    temperSeconds: num(raw?.temperSeconds, 0),
    shown: raw?.shown !== false,
    // Avant les quatre emplacements, un seul cosmétique : `wearing`.
    outfit: outfitOf([raw?.wearing, ...Object.values(raw?.outfit ?? {})]),
    outing: parseOuting(raw?.outing),
    ...(raw?.bound === true && { bound: true as const }),
    ...(raw?.unseen === true && { unseen: true as const }),
  }
}

/** Avant les sujets : « 1 ou 3 par jour » valait pour les demandes et les nouvelles. */
function parseAlerts(raw: any): Alerts {
  const old = raw === 'rare' ? 1 : raw === 'often' ? 3 : 0
  const from: any = typeof raw === 'object' && raw ? raw : { attention: old, news: old }
  return Object.fromEntries(
    ALERT_KINDS.map((k) => [k, Math.max(0, Math.min(ALERT_MAX, Math.floor(num(from[k], 0))))]),
  ) as Alerts
}

function parseState(s: any, today: string): GameState | null {
  if (!s || (s.version !== 1 && s.version !== 2)) return null
  const state = newGame(today)
  if (s.version === 1) {
    if (typeof s.xp !== 'number') return null
    // La V1 n'avait qu'un éléphant. Sa variante, tirée à l'éclosion, l'est ici s'il
    // est encore dans l'œuf.
    const elephant = parseCreature(s, 1)
    if (!VARIANTS.includes(s.variant) && elephant.xp < STAGE_XP.baby) {
      elephant.variant = newCreature(1, 'elephant').variant
    }
    state.creatures = [elephant]
    state.playerXp = elephant.xp
  } else {
    if (!Array.isArray(s.creatures)) return null
    state.creatures = s.creatures.map((c: unknown, i: number) =>
      parseCreature(c, i + 1),
    )
    state.playerXp = num(s.playerXp, 0)
    while (shownCount(state) > MAX_SHOWN) state.creatures.findLast((c) => c.shown)!.shown = false
    if (state.creatures.length && !shownCount(state)) state.creatures[0]!.shown = true
  }
  state.outingEggAt = num(s.outingEggAt, 0)
  state.autoXp = num(s.autoXp, 0)
  state.starters = strings(s.starters)
    .filter((x): x is Variant => VARIANTS.includes(x))
    .slice(0, 3)
  state.items = parseItems(s.items)
  state.treats = (Array.isArray(s.treats) ? s.treats : [])
    .filter((x: any) => typeof x?.id === 'string' && typeof x.from === 'string')
    .map((x: any) => ({ id: x.id, from: x.from.slice(0, 20) }))
    .slice(-MAX_TREATS)
  state.letters = parseLetters(s.letters)
  state.found =
    isItem(s.found?.item) && typeof s.found.id === 'number' && typeof s.found.at === 'number'
      ? {
          id: s.found.id,
          item: s.found.item,
          at: s.found.at,
          ...(s.found.egg === true && { egg: true }),
          ...(isItem(s.found.also) && { also: s.found.also }),
          ...(s.found.seen === true && { seen: true }),
        }
      : null
  state.fused =
    isItem(s.fused?.item) && typeof s.fused.at === 'number' ? { item: s.fused.item, at: s.fused.at } : null
  state.trios = [...new Set(strings(s.trios))].filter(isPlace)
  state.day = {
    date: typeof s.day?.date === 'string' ? s.day.date : today,
    xp: {
      care: num(s.day?.xp?.care, 0),
      outings: num(s.day?.xp?.outings, 0),
      friends: num(s.day?.xp?.friends, 0),
    },
    activeSeconds: num(s.day?.activeSeconds, 0),
    met: strings(s.day?.met),
  }
  // Sauvegarde d'avant ce champ : seul un PC détecte des aptitudes.
  state.computer =
    s.computer ?? state.creatures.some((c) => Object.values(c.aptitudes).some((m) => m > 0))
  state.computer = state.computer === true
  // Avant `drainedAt`, seule la partie sans PC tenait `seenAt` à jour : avec un PC,
  // cette date est périmée et viderait les jauges d'un coup.
  const stale = s.drainedAt === undefined && state.computer
  state.drainedAt = stale ? 0 : num(s.drainedAt ?? s.seenAt, 0)
  const next = stale ? null : s.nextRequest
  if (next && (next.need === 'hunger' || next.need === 'play')) {
    state.nextRequest = { id: num(next.id, 0), need: next.need, at: num(next.at, 0) }
  }
  state.name = typeof s.name === 'string' ? s.name.slice(0, 20) : ''
  state.friends = strings(s.friends).slice(0, MAX_FRIENDS)
  state.opened = strings(s.opened).slice(-MAX_OPENED)
  state.given = (Array.isArray(s.given) ? s.given : []).filter(Number.isInteger)
  state.trades = num(s.trades, 0)
  state.uniques = [...strings(s.uniques), ...state.creatures.map((c) => c.species)]
    .filter((x): x is Species => Object.hasOwn(SPECIES, x))
    .reduce(withUnique, [] as Species[])
  // Un œuf offert ne revient pas avec une vieille copie.
  state.creatures = state.creatures.filter((c) => !state.given.includes(c.id))
  // Ce qu'on a déjà est au carnet, même venu d'avant les carnets.
  state.seen = [
    ...new Set<ItemId>([
      ...strings(s.seen).filter(isItem),
      ...(Object.keys(state.items) as ItemId[]),
      ...state.creatures.flatMap((c) => worn(c.outfit)),
    ]),
  ]
  // Au lancement on repart éveillé : pas de fête à chaque démarrage.
  return state
}

/** Lit une sauvegarde en complétant ce qui manque ; `null` si elle est illisible. */
export function parseSave(json: string, today: string): Save | null {
  let raw: any
  try {
    raw = JSON.parse(json)
  } catch {
    return null
  }
  const state = parseState(raw?.state, today)
  if (!state) return null
  const c = raw.settings ?? {}
  const settings: Settings = {
    demand: ['calm', 'normal', 'demanding'].includes(c.demand) ? c.demand : 'normal',
    games: Array.isArray(c.games) ? c.games.filter((g: unknown) => typeof g === 'string') : [],
    paused: c.paused === true,
    alerts: parseAlerts(c.alerts),
    sync: {
      url: typeof c.sync?.url === 'string' ? c.sync.url : '',
      key: typeof c.sync?.key === 'string' ? c.sync.key : '',
    },
  }
  return { state, settings }
}
