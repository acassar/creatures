<script setup lang="ts">
import { worn } from '../core/items'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { FLAT, SKY_SCALE, fieldOf, flies, layerAt, scaleAt } from '../core/field'
import { isHome } from '../home'
import { HATCH_SHOW, TRICK_EVERY_MS, TRICK_MS, flairOf, showsOff } from '../core/flair'
import { mood, requests } from '../core/game'
import { mouthOf } from '../core/mouths'
import type { Cue } from '../core/scenes'
import { CROSS_MS, floorAt, type Floor, type Side } from '../core/world'
import { STAGE_XP, stageFor, visibleAptitudes } from '../core/rules'
import { playSound } from '../sound'
import { SPECIES } from '../core/species'
import { givenName } from '../core/title'
import type { Creature, Mood } from '../core/types'
import {
  ANIMATIONS,
  COLUMNS,
  EGG_ANIMATIONS,
  FRAME,
  MOOD_ANIMATIONS,
  accessoryUrl,
  iconUrl,
  sheetUrl,
  wornUrl,
  type AnimationName,
  type Icon,
} from './sprites'
import Flair from './Flair.vue'
import Smell from './Smell.vue'

const props = defineProps<{
  creature: Creature
  away: boolean
  /** Position de départ, en part de la largeur : chacune la sienne. */
  start: number
  action: AnimationName | null
  /** Change à chaque soin, pour rejouer ses effets. */
  turn: number
  paused: boolean
  /** Pseudo de l'ami, pour une créature en visite. */
  owner?: string
  /** Moniteurs couverts par la fenêtre ; vide : un seul, de toute sa largeur. */
  floors: Floor[]
  /** Le moniteur où un ordre la garde. */
  bounds: Floor | null
  /** Bords qui donnent sur un autre écran. */
  neighbors: { left: boolean; right: boolean }
  /** Bord vers lequel un ordre l'envoie. */
  leaveTo: Side | null
  /** Bord par lequel elle arrive ou repart, en ce moment. */
  enter: Side | null
  exit: Side | null
  /** Sa part de la scène en cours, à deux. */
  cue?: Cue
  /** Course vers le carton ou hors de l'écran, et l'image de ce qu'elle porte. */
  errand?: { x: number; carry: string | null }
  /** Position d'apparition, pour une créature qui n'arrive que porter une friandise. */
  from?: number
  /** Son éclosion reste à montrer : jusque-là, c'est un œuf. */
  sealed?: boolean
  /** Elle tient une lettre dans la bouche, qu'on n'a pas encore prise. */
  letter?: boolean
  /** Son éclosion reste à montrer, et on peut la voir. */
  hatching?: boolean
  /** Hors de vue (cachée, plein écran) : elle se tait. */
  muted?: boolean
  /** Son menu est ouvert : elle vient devant. */
  front?: boolean
  /** Ce qui la désigne quand on touche plusieurs fois au même endroit. */
  tap?: string
}>()
const emit = defineEmits<{
  select: []
  move: [x: number]
  /** Sa hauteur dans le pré ou le ciel ; 0 : devant. */
  depth: [height: number]
  drag: [dragging: boolean]
  /** Arrivée à un bord qu'elle veut passer. */
  edge: [side: Side]
  /** Son éclosion a été montrée jusqu'au bout. */
  hatched: []
}>()

/** Les humeurs où elle se promène ; dans les autres, elle reste sur place. */
const WANDERING: Mood[] = ['happy', 'request', 'curious', 'playful', 'cuddly', 'excited', 'grumpy']

/** Les couvre-chefs cachent le béret ; tout ce qui va sur le visage, les lunettes. */
const HIDES_BERET = ['cap', 'flower', 'crown', 'straw', 'bobble', 'partyhat', 'wizard', 'pirate', 'halo']
const SCALE = 3
const SIZE = FRAME * SCALE
const WALK_SPEED = 40
/** Sous un ordre, elle court. */
const RUN_SPEED = 160
/** Fraîchement arrivée, elle ne repart pas d'elle-même. */
const SETTLE_MS = 45_000
/** Part des promenades qui mènent sur un autre écran. */
const TRAVEL_ODDS = 0.2

const born = Date.now()
const fieldNow = () => (isHome ? fieldOf(window.innerWidth, window.innerHeight) : FLAT)
const field = ref(fieldNow())
/** Sa place vers le fond du pré, ou sa hauteur en vol. */
const depth = ref(0)
let depthGoal: number | null = null
const climbing = ref(false)
const flyer = computed(() => flies(props.creature.species) && stage.value !== 'egg' && !!field.value.sky)
const within = (min: number, max: number) => min + Math.random() * (max - min)
/** Où elle va de haut en bas : devant quand on a affaire à elle. */
function depthTarget(): number | null {
  const { meadow, sky } = field.value
  if (
    props.front ||
    props.errand ||
    props.cue ||
    props.action ||
    props.letter ||
    props.leaveTo ||
    hatch.value ||
    stage.value === 'egg'
  )
    return (depthGoal = 0)
  if (flyer.value) {
    // Elle se pose pour dormir, et reprend l'air d'elle-même.
    const asleep = currentMood.value === 'sleep'
    if (asleep && (depthGoal === null || depthGoal > meadow)) depthGoal = within(0, meadow)
    if (!asleep && (depthGoal === null || depthGoal < sky!.min)) depthGoal = within(sky!.min, sky!.max)
  } else if (depthGoal !== null && depthGoal > meadow) depthGoal = meadow
  return depthGoal
}
function climb(dt: number) {
  const goal = depthTarget()
  if (goal === null) return void (climbing.value = false)
  const hurried = goal === 0 || flyer.value
  const move = (hurried ? RUN_SPEED * 2 : WALK_SPEED) * dt
  const delta = goal - depth.value
  climbing.value = Math.abs(delta) > move
  depth.value = climbing.value ? depth.value + Math.sign(delta) * move : goal
}

/** Le bord qu'elle va passer de son propre chef. */
let outing: Side | null = null
/** Demande de passage envoyée : on attend la réponse sans la répéter. */
let asked = 0
const edgeX = (side: Side) => (side === 'left' ? 0 : Math.max(0, window.innerWidth - SIZE))
const outside = (side: Side) => (side === 'left' ? -SIZE : window.innerWidth)
/** Passage d'un bord en cours : position de départ, d'arrivée et heure. */
let crossing: { from: number; to: number; since: number } | null = null
const travelling = ref(false)
function startCrossing(from: number, to: number) {
  crossing = { from, to, since: performance.now() }
  travelling.value = true
  x.value = from
  facingLeft.value = to < from
  target.value = null
  lift.value = 0
  drag = null
  // Partie pendant qu'on la tenait : la fenêtre doit redevenir traversable.
  if (dragging.value) emit('drag', false)
  dragging.value = false
}

const x = ref(props.from ?? Math.round(window.innerWidth * props.start))
const lift = ref(0)
const facingLeft = ref(false)
const frame = ref(0)
const target = ref<number | null>(null)
let drag: { dx: number; dy: number; startX: number; startY: number; moved: boolean } | null = null
const dragging = ref(false)
/** En route vers sa place dans une scène. */
const moving = ref(false)

// Une visiteuse ne dort pas la nuit (son maître ne pourrait pas la réveiller), et une
// course tient éveillée.
const currentMood = computed(() =>
  mood(props.creature, props.away, props.owner || props.errand ? undefined : Date.now()),
)
/** La rareté qui se voit : elle règle l'éclosion et les animations. */
const tier = computed(() => flairOf(props.creature.species, props.creature.variant))

/** L'éclosion : l'œuf tremble, puis éclate. Interrompue, elle reprendra du début. */
const hatch = ref<'shake' | 'burst' | null>(null)
let hatchTimer: number | undefined
watch(
  () => !!props.hatching,
  (due) => {
    window.clearTimeout(hatchTimer)
    hatch.value = due ? 'shake' : null
    if (!due) return
    // Moins d'animations demandées : elle est simplement éclose.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hatch.value = null
      return emit('hatched')
    }
    const { shake, burst } = HATCH_SHOW[tier.value]
    hatchTimer = window.setTimeout(() => {
      hatch.value = 'burst'
      hatchTimer = window.setTimeout(() => emit('hatched'), burst)
    }, shake)
  },
  { immediate: true },
)

/** Avant d'éclater, on ne voit que la coquille. */
const stage = computed(() =>
  props.sealed && hatch.value !== 'burst' ? 'egg' : stageFor(props.creature.xp),
)

const walking = computed(
  () =>
    !hatch.value &&
    (travelling.value || moving.value || climbing.value || (target.value !== null && !props.action)) &&
    !dragging.value &&
    stage.value !== 'egg',
)

/** Tenue par la souris, ou en train de retomber. */
const held = computed(() => stage.value !== 'egg' && (dragging.value || lift.value > 0))
const landed = ref(false)
let landTimer: number | undefined
watch(
  () => !dragging.value && lift.value === 0,
  (onGround, was) => {
    if (!onGround || was !== false) return
    landed.value = true
    window.clearTimeout(landTimer)
    landTimer = window.setTimeout(() => (landed.value = false), 350)
  },
)

/** La ligne de la planche pour chaque pose d'une scène. */
const POSES = {
  wait: 'idle',
  joy: 'joy',
  rally: 'play',
  eat: 'eat',
  dance: 'walk',
  sleep: 'sleep',
} as const

const animation = computed(() => {
  if (hatch.value) return hatch.value === 'shake' ? EGG_ANIMATIONS.crack : ANIMATIONS.joy
  if (stage.value === 'egg') {
    // L'œuf se fissure dans le dernier tiers avant d'éclore.
    return props.creature.xp > (STAGE_XP.baby * 2) / 3 ? EGG_ANIMATIONS.crack : EGG_ANIMATIONS.idle
  }
  if (held.value) return ANIMATIONS.held
  if ((travelling.value || props.leaveTo) && walking.value) return ANIMATIONS.walk
  if (props.errand && walking.value) return ANIMATIONS.walk
  if (props.action) return ANIMATIONS[props.action]
  if (props.cue) return ANIMATIONS[moving.value ? 'walk' : POSES[props.cue.pose]]
  const current = currentMood.value
  if (walking.value && WANDERING.includes(current)) return ANIMATIONS.walk
  return ANIMATIONS[MOOD_ANIMATIONS[current]]
})

/** Ce qu'elle vit à l'instant : un soin en cours passe avant l'humeur. */
const scene = computed(() => {
  if (hatch.value) return `hatch-${hatch.value}`
  if (stage.value === 'egg') return 'egg'
  if (held.value) return 'held'
  return props.action ?? props.cue?.pose ?? currentMood.value
})

/** Un compagnon peu commun fait de lui-même un tour quand tout va bien. */
const CONTENT = ['happy', 'curious', 'playful', 'cuddly', 'dreamy']
const showing = ref(false)
let trickTimer: number | undefined
function planTrick() {
  const { min, max } = TRICK_EVERY_MS
  trickTimer = window.setTimeout(() => {
    showing.value = showsOff(tier.value) && CONTENT.includes(scene.value) && !walking.value && !props.paused
    trickTimer = window.setTimeout(() => {
      showing.value = false
      planTrick()
    }, TRICK_MS)
  }, min + Math.random() * (max - min))
}
/** Sa rareté se voit à chaque joie, et dans ses tours. */
const trick = computed(
  () =>
    showsOff(tier.value) &&
    !walking.value &&
    // Un saut de scène ou un atterrissage passent avant.
    !props.cue?.leap &&
    !landed.value &&
    (['joy', 'eat', 'play', 'celebrate'].includes(props.action ?? scene.value) ||
      (showing.value && CONTENT.includes(scene.value))) &&
    !['egg', 'held', 'hatch-shake', 'hatch-burst'].includes(scene.value),
)

const need = computed<Icon>(() => (requests(props.creature)[0] === 'play' ? 'ball' : 'apple'))

const bubble = computed<Icon | null>(() =>
  !hatch.value &&
  (['request', 'bored', 'sulk', 'angry'].includes(scene.value) ||
    // En pleine scène, elle réclame toujours.
    (props.cue && currentMood.value === 'request'))
    ? need.value
    : null,
)

/** Elle ne fait du bruit que si on peut la voir (AFF-07). */
const sound: typeof playSound = (name) => {
  if (!props.muted) playSound(name)
}
watch(
  () => [props.action, props.turn] as const,
  ([action]) => {
    if (action === 'joy' || action === 'eat' || action === 'play') sound(action)
  },
)
watch(scene, (now) => {
  if (now === 'celebrate') sound('celebrate')
})
watch(hatch, (now) => {
  if (now) sound(now === 'shake' ? 'crack' : `hatch-${tier.value}`)
})
// L'humeur et non la bulle : une caresse cache la bulle un instant, sans nouvelle demande.
watch(
  () => ['request', 'bored', 'sulk', 'angry'].includes(currentMood.value),
  (asking) => {
    if (asking) sound('request')
  },
)

// Symboles animés autour d'elle : [image, nombre].
const EFFECTS: Partial<Record<string, [Icon, number]>> = {
  sleep: ['sleep', 3],
  celebrate: ['spark', 6],
  joy: ['heart', 4],
  angry: ['anger', 2],
  sulk: ['cloud', 1],
  eat: ['apple', 1],
  play: ['ball', 1],
  curious: ['question', 1],
  playful: ['ball', 1],
  cuddly: ['heart', 2],
  dreamy: ['bubbles', 2],
  focused: ['code', 1],
  excited: ['spark', 3],
  dance: ['note', 3],
  tired: ['sleep', 1],
  grumpy: ['scribble', 1],
}
const effect = computed(() => EFFECTS[scene.value])
// Les plus rares scintillent en permanence.
const glints = computed(() =>
  props.creature.variant === 'legendary' ? 4 : props.creature.variant === 'epic' ? 2 : 0,
)

// Boudeuse, elle tourne le dos ; fâchée, elle fait face pour qu'on le voie.
const mirrored = computed(() => facingLeft.value !== (scene.value === 'sulk'))

/** La lettre qu'elle porte : à sa bouche, du côté où elle regarde. */
const envelope = computed(() => {
  const carries = props.letter || props.errand?.carry === iconUrl('letter')
  if (!carries || stage.value === 'egg') return null
  const [x, y] = mouthOf(props.creature.species, stage.value)
  const across = x * SCALE - 15
  return { left: `${mirrored.value ? SIZE - across - 33 : across}px`, top: `${y * SCALE - 6}px` }
})

// Les accessoires des aptitudes apparaissent à partir de l'enfance.
const layers = computed(() => {
  const { species, variant, shell, egg } = props.creature
  const base = sheetUrl(species, stage.value, variant, shell, egg)
  if (stage.value === 'egg') return [base]
  const { outfit } = props.creature
  // Ce qu'on lui met prend la place de l'accessoire d'aptitude au même endroit.
  const hidden = [
    outfit.face && 'code',
    outfit.head && HIDES_BERET.includes(outfit.head) && 'creative',
  ]
  const aptitudes = stage.value === 'baby' ? [] : visibleAptitudes(props.creature)
  const layers = aptitudes
    .filter((a) => !hidden.includes(a))
    .map((a) => accessoryUrl(species, stage.value, a))
  // Du corps vers la tête : ce qui est plus haut passe par-dessus.
  for (const id of worn(outfit).reverse()) layers.push(wornUrl(species, stage.value, id))
  // La première couche est au-dessus.
  return [...layers.reverse(), base]
})

const sprite = computed(() => {
  const col = frame.value % animation.value.frames
  return {
    width: `${SIZE}px`,
    height: `${SIZE}px`,
    backgroundImage: layers.value.map((url) => `url("${url}")`).join(', '),
    backgroundSize: `${SIZE * COLUMNS}px auto`,
    backgroundPosition: `-${col * SIZE}px -${animation.value.row * SIZE}px`,
    transform: mirrored.value ? 'scaleX(-1)' : 'none',
  }
})

let frameTimer: number | undefined
let moveTimer: number | undefined

watch(
  () => animation.value.ms,
  (ms) => {
    window.clearInterval(frameTimer)
    frameTimer = window.setInterval(() => frame.value++, ms)
  },
  { immediate: true },
)
watch(x, (v) => emit('move', v), { immediate: true })
watch(depth, (v) => emit('depth', v), { immediate: true })
/** En l'air, sans qu'on la tienne. */
const flying = computed(() => flyer.value && !dragging.value && depth.value > field.value.meadow)
const size = computed(() =>
  flying.value ? SKY_SCALE : scaleAt(depth.value + lift.value, field.value),
)
const place = computed(() => ({
  left: `${x.value}px`,
  bottom: `${ground.value + depth.value + lift.value}px`,
  ...(field.value.meadow > 0 && {
    transform: `scale(${size.value})`,
    zIndex: dragging.value ? 8 : layerAt(depth.value, field.value),
  }),
}))
/** Le bas du moniteur sous ses pieds. */
const ground = computed(() => floorAt(props.floors, x.value + SIZE / 2)?.lift ?? 0)

watch(
  () => [props.enter, props.exit] as const,
  ([enter, exit], was) => {
    if (exit) startCrossing(x.value, outside(exit))
    else if (enter && (!was || enter !== was[0] || was[1])) {
      startCrossing(outside(enter), edgeX(enter))
    } else if (was?.[1]) {
      crossing = null
      travelling.value = false
      x.value = Math.min(Math.max(0, x.value), edgeX('right'))
    }
  },
  { immediate: true },
)

function ask(side: Side) {
  if (Date.now() - asked < 3000) return
  asked = Date.now()
  emit('edge', side)
}

onMounted(() => {
  planTrick()
  // Chacune sa place au départ, du devant vers le fond.
  if (flyer.value) depth.value = within(field.value.sky!.min, field.value.sky!.max)
  // Une porteuse arrive par le bord, devant.
  else if (stage.value !== 'egg' && !props.front && props.from === undefined)
    depth.value = (1 - props.start) * field.value.meadow
  depthGoal = depth.value
  const dt = 0.05
  moveTimer = window.setInterval(() => {
    field.value = fieldNow()
    if (!dragging.value) climb(dt)
    if (crossing) {
      const done = Math.min(1, (performance.now() - crossing.since) / CROSS_MS)
      x.value = crossing.from + (crossing.to - crossing.from) * done
      // Partie, elle attend hors champ d'être retirée.
      if (done === 1 && !props.exit) {
        crossing = null
        travelling.value = false
      }
      return
    }
    if (dragging.value) return
    // Une course : elle peut sortir de l'écran, donc avant de la borner.
    if (props.errand && !props.leaveTo) {
      if (lift.value > 0) lift.value = Math.max(0, lift.value - 900 * dt)
      outing = null
      moving.value = Math.abs(props.errand.x - x.value) >= 1
      if (moving.value) {
        target.value = props.errand.x
        step(props.errand.x, RUN_SPEED * dt)
      } else target.value = null
      return
    }
    // Une éclosion se regarde sur place.
    if (hatch.value) {
      target.value = null
      outing = null
      if (lift.value > 0) lift.value = Math.max(0, lift.value - 900 * dt)
      return
    }
    // La fenêtre peut avoir changé de taille (résolution, écran).
    const right = Math.max(0, window.innerWidth - SIZE)
    x.value = Math.min(Math.max(0, x.value), right)
    if (target.value !== null) target.value = Math.min(target.value, right)
    if (lift.value > 0) lift.value = Math.max(0, lift.value - 900 * dt)
    // Un ordre passe avant l'humeur ; un œuf glisse aussitôt.
    if (props.leaveTo) {
      outing = null
      target.value = edgeX(props.leaveTo)
      if (stage.value === 'egg' || Math.abs(target.value - x.value) < 1) return ask(props.leaveTo)
      return step(target.value, RUN_SPEED * dt)
    }
    const { bounds } = props
    if (bounds) {
      const min = Math.min(bounds.left, right)
      const max = Math.max(min, Math.min(right, bounds.left + bounds.width - SIZE))
      if (x.value < min - 1 || x.value > max + 1) {
        outing = null
        target.value = x.value < min ? min : max
        return step(target.value, RUN_SPEED * dt)
      }
    }
    if (props.cue) {
      outing = null
      const goal = Math.max(0, Math.min(props.cue.x, right))
      moving.value = Math.abs(goal - x.value) >= 1
      if (moving.value) {
        target.value = goal
        step(goal, (props.cue.run ? RUN_SPEED : WALK_SPEED) * dt)
      } else {
        target.value = null
        facingLeft.value = props.cue.face === 'left'
      }
      return
    }
    // La scène finie, elle reste où elle est.
    if (moving.value) {
      moving.value = false
      target.value = null
    }
    if (!WANDERING.includes(currentMood.value) || props.paused || props.action || stage.value === 'egg') {
      target.value = null
      outing = null
      return
    }
    if (target.value === null) {
      // Un tour commencé se finit sur place.
      if (showing.value || Math.random() >= 0.006) return
      const sides = (['left', 'right'] as const).filter((s) => props.neighbors[s])
      const free = !props.owner && !bounds && Date.now() - born > SETTLE_MS
      if (free && sides.length && Math.random() < TRAVEL_ODDS) {
        outing = sides[Math.floor(Math.random() * sides.length)]!
        target.value = edgeX(outing)
      } else {
        const min = bounds ? Math.min(bounds.left, right) : 0
        const max = bounds ? Math.min(right, bounds.left + bounds.width - SIZE) : right
        target.value = min + Math.random() * Math.max(0, max - min)
        const { meadow, sky } = field.value
        depthGoal = flyer.value ? within(sky!.min, sky!.max) : within(0, meadow)
      }
      return
    }
    if (outing && Math.abs(target.value - x.value) <= WALK_SPEED * dt) {
      x.value = target.value
      target.value = null
      ask(outing)
      outing = null
      return
    }
    step(target.value, WALK_SPEED * dt)
  }, dt * 1000)
})
onUnmounted(() => {
  window.clearInterval(frameTimer)
  window.clearInterval(moveTimer)
  window.clearTimeout(landTimer)
  window.clearTimeout(hatchTimer)
  window.clearTimeout(trickTimer)
})

function step(goal: number, move: number) {
  const delta = goal - x.value
  facingLeft.value = delta < 0
  if (Math.abs(delta) <= move) {
    x.value = goal
    if (!props.leaveTo) target.value = null
  } else x.value += Math.sign(delta) * move
}

function down(e: PointerEvent) {
  if (crossing) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag = {
    dx: e.clientX - x.value,
    dy: e.clientY + ground.value + depth.value + lift.value,
    startX: e.clientX,
    startY: e.clientY,
    moved: false,
  }
}
function movePointer(e: PointerEvent) {
  if (!drag) return
  if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return
  if (!drag.moved) {
    drag.moved = true
    dragging.value = true
    // Tenue, sa hauteur est celle du doigt.
    lift.value += depth.value
    depth.value = 0
    emit('drag', true)
  }
  x.value = Math.min(Math.max(0, e.clientX - drag.dx), window.innerWidth - SIZE)
  const height = Math.min(drag.dy - e.clientY, window.innerHeight - SIZE)
  lift.value = Math.max(0, height - ground.value)
}
function up() {
  if (drag && !drag.moved) emit('select')
  const released = dragging.value
  if (released) {
    emit('drag', false)
    // Lâchée dans le pré, elle y reste ; une ailée reste où on la laisse.
    depth.value = flyer.value ? lift.value : Math.min(lift.value, field.value.meadow)
    lift.value -= depth.value
    depthGoal = depth.value
  }
  drag = null
  dragging.value = false
  target.value = null
  // Posée contre un bord : on la pousse sur l'écran d'à côté.
  if (released && !props.owner) {
    if (x.value <= 2 && props.neighbors.left) emit('edge', 'left')
    else if (x.value >= edgeX('right') - 2 && props.neighbors.right) emit('edge', 'right')
  }
}
</script>

<template>
  <!-- Une seule racine : `v-show` doit la cacher avec ses crottes. -->
  <div>
    <div class="creature" :class="{ flying }" :style="place">
      <div v-if="owner" class="visitor-name" :style="{ left: `${SIZE / 2}px` }">
        {{ givenName(creature) ? `${givenName(creature)} · ${owner}` : owner }}
      </div>
      <div v-if="paused" class="bubble">⏸</div>
      <div v-else-if="errand?.carry && !envelope" class="carried"><img :src="errand.carry" alt="" /></div>
      <div v-else-if="bubble && !errand" class="bubble" :class="`bubble-${scene}`">
        <img :src="iconUrl(bubble)" alt="" />
      </div>
      <div
        class="body"
        :class="[
          `body-${scene}`,
          `aura-${stage === 'egg' ? creature.egg : creature.variant}`,
          (hatch || trick) && `flair-body-${tier}`,
          trick && 'trick',
          cue?.leap && `leap-${cue.leap}`,
          { landed },
        ]"
      >
        <div
          class="sprite hit"
          :data-tap="tap"
          :style="sprite"
          @pointerdown="down"
          @pointermove="movePointer"
          @pointerup="up"
          @pointercancel="up"
        />
        <img v-if="envelope" class="mouth" :style="envelope" :src="iconUrl('letter')" alt="" />
      </div>
      <Flair v-if="hatch === 'burst'" :tier="tier" kind="hatch" :ms="HATCH_SHOW[tier].burst" />
      <Flair v-else-if="trick && !paused" :key="`trick-${turn}`" :tier="tier" kind="trick" />
      <Flair v-else-if="walking && !errand && showsOff(tier)" :tier="tier" kind="trail" :facing-left="facingLeft" />
      <div v-if="effect && !paused && !(errand && walking)" :key="`${scene}-${turn}`" class="effects" :class="`effects-${scene}`">
        <img v-for="n in effect[1]" :key="n" :src="iconUrl(effect[0])" :class="`fx fx-${n}`" alt="" />
      </div>
      <div v-if="stage !== 'egg' && glints" class="effects glints">
        <img v-for="n in glints" :key="n" :src="iconUrl('spark')" :class="`fx fx-${n}`" alt="" />
      </div>
    </div>
    <Smell
      v-if="stage !== 'egg' && !hatch && SPECIES[creature.species].smelly"
      :id="creature.id"
      :x="x + (SIZE * (1 - size)) / 2"
      :bottom="ground + depth + lift"
      :size="SIZE * size"
      :facing-left="mirrored"
      :floors="floors"
      :can-poop="!away && currentMood !== 'sleep' && !held && !travelling && !cue"
      :paused="paused"
    />
  </div>
</template>
