<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { mood, requests } from '../core/game'
import { STAGE_XP, stageFor, visibleAptitudes } from '../core/rules'
import type { Creature } from '../core/types'
import {
  ANIMATIONS,
  COLUMNS,
  EGG_ANIMATIONS,
  FRAME,
  accessoryUrl,
  iconUrl,
  sheetUrl,
  type AnimationName,
  type Icon,
} from './sprites'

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
}>()
const emit = defineEmits<{ select: []; move: [x: number]; drag: [dragging: boolean] }>()

const SCALE = 3
const SIZE = FRAME * SCALE
const WALK_SPEED = 40

const x = ref(Math.round(window.innerWidth * props.start))
const lift = ref(0)
const facingLeft = ref(false)
const frame = ref(0)
const target = ref<number | null>(null)
let drag: { dx: number; dy: number; startX: number; startY: number; moved: boolean } | null = null
const dragging = ref(false)

const stage = computed(() => stageFor(props.creature.xp))
const currentMood = computed(() => mood(props.creature, props.away))
const walking = computed(
  () => target.value !== null && !props.action && !dragging.value && stage.value !== 'egg',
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

const animation = computed(() => {
  if (stage.value === 'egg') {
    // L'œuf se fissure dans le dernier tiers avant d'éclore.
    return props.creature.xp > (STAGE_XP.baby * 2) / 3 ? EGG_ANIMATIONS.crack : EGG_ANIMATIONS.idle
  }
  if (held.value) return ANIMATIONS.held
  if (props.action) return ANIMATIONS[props.action]
  switch (currentMood.value) {
    case 'sleep':
      return ANIMATIONS.sleep
    case 'celebrate':
      return ANIMATIONS.joy
    case 'sulk':
      return ANIMATIONS.sulk
    case 'angry':
      return ANIMATIONS.angry
    case 'bored':
      return ANIMATIONS.bored
    case 'request':
      return walking.value ? ANIMATIONS.walk : ANIMATIONS.request
    default:
      return walking.value ? ANIMATIONS.walk : ANIMATIONS.idle
  }
})

/** Ce qu'elle vit à l'instant : un soin en cours passe avant l'humeur. */
const scene = computed(() => {
  if (stage.value === 'egg') return 'egg'
  if (held.value) return 'held'
  return props.action ?? currentMood.value
})

const need = computed<Icon>(() => (requests(props.creature)[0] === 'play' ? 'ball' : 'apple'))

const bubble = computed<Icon | null>(() =>
  ['request', 'bored', 'sulk', 'angry'].includes(scene.value) ? need.value : null,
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
}
const effect = computed(() => EFFECTS[scene.value])
// Les plus rares scintillent en permanence.
const glints = computed(() =>
  props.creature.variant === 'legendary' ? 4 : props.creature.variant === 'epic' ? 2 : 0,
)

// Boudeuse, elle tourne le dos ; fâchée, elle fait face pour qu'on le voie.
const mirrored = computed(() => facingLeft.value !== (scene.value === 'sulk'))

// Les accessoires des aptitudes apparaissent à partir de l'enfance.
const layers = computed(() => {
  const { species, variant } = props.creature
  const base = sheetUrl(species, stage.value, variant)
  if (stage.value === 'egg' || stage.value === 'baby') return [base]
  const worn = visibleAptitudes(props.creature).map((a) => accessoryUrl(species, stage.value, a))
  return [...worn.reverse(), base]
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

onMounted(() => {
  const dt = 0.05
  moveTimer = window.setInterval(() => {
    if (dragging.value) return
    // La fenêtre peut avoir changé de taille (résolution, écran).
    const right = Math.max(0, window.innerWidth - SIZE)
    x.value = Math.min(x.value, right)
    if (target.value !== null) target.value = Math.min(target.value, right)
    if (lift.value > 0) lift.value = Math.max(0, lift.value - 900 * dt)
    const calm = currentMood.value === 'happy' || currentMood.value === 'request'
    if (!calm || props.paused || props.action || stage.value === 'egg') {
      target.value = null
      return
    }
    if (target.value === null) {
      if (Math.random() < 0.006) target.value = Math.random() * (window.innerWidth - SIZE)
      return
    }
    const delta = target.value - x.value
    facingLeft.value = delta < 0
    const move = WALK_SPEED * dt
    if (Math.abs(delta) <= move) target.value = null
    else x.value += Math.sign(delta) * move
  }, dt * 1000)
})
onUnmounted(() => {
  window.clearInterval(frameTimer)
  window.clearInterval(moveTimer)
  window.clearTimeout(landTimer)
})

function down(e: PointerEvent) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag = {
    dx: e.clientX - x.value,
    dy: e.clientY + lift.value,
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
    emit('drag', true)
  }
  x.value = Math.min(Math.max(0, e.clientX - drag.dx), window.innerWidth - SIZE)
  lift.value = Math.min(Math.max(0, drag.dy - e.clientY), window.innerHeight - SIZE)
}
function up() {
  if (drag && !drag.moved) emit('select')
  if (dragging.value) emit('drag', false)
  drag = null
  dragging.value = false
  target.value = null
}
</script>

<template>
  <div class="creature" :style="{ left: `${x}px`, bottom: `${lift}px` }">
    <div v-if="owner" class="visitor-name" :style="{ left: `${SIZE / 2}px` }">{{ owner }}</div>
    <div v-if="paused" class="bubble">⏸</div>
    <div v-else-if="bubble" class="bubble" :class="`bubble-${scene}`">
      <img :src="iconUrl(bubble)" alt="" />
    </div>
    <div
      class="body"
      :class="[`body-${scene}`, stage !== 'egg' && `aura-${creature.variant}`, { landed }]"
    >
      <div
        class="sprite hit"
        :style="sprite"
        @pointerdown="down"
        @pointermove="movePointer"
        @pointerup="up"
        @pointercancel="up"
      />
    </div>
    <div v-if="effect && !paused" :key="`${scene}-${turn}`" class="effects" :class="`effects-${scene}`">
      <img v-for="n in effect[1]" :key="n" :src="iconUrl(effect[0])" :class="`fx fx-${n}`" alt="" />
    </div>
    <div v-if="stage !== 'egg' && glints" class="effects glints">
      <img v-for="n in glints" :key="n" :src="iconUrl('spark')" :class="`fx fx-${n}`" alt="" />
    </div>
  </div>
</template>
