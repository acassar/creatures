<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { mood, requests } from '../core/game'
import { STAGE_XP, stageFor } from '../core/rules'
import type { GameState } from '../core/types'
import { ANIMATIONS, COLUMNS, EGG_ANIMATIONS, FRAME, sheetUrl, type AnimationName } from './sprites'

const props = defineProps<{ state: GameState; action: AnimationName | null; paused: boolean }>()
const emit = defineEmits<{ select: []; move: [x: number]; drag: [dragging: boolean] }>()

const SCALE = 3
const SIZE = FRAME * SCALE
const WALK_SPEED = 40

const x = ref(Math.round(window.innerWidth * 0.75))
const lift = ref(0)
const facingLeft = ref(false)
const frame = ref(0)
const target = ref<number | null>(null)
let drag: { dx: number; dy: number; startX: number; startY: number; moved: boolean } | null = null
const dragging = ref(false)

const stage = computed(() => stageFor(props.state.xp))
const currentMood = computed(() => mood(props.state))
const walking = computed(
  () => target.value !== null && !props.action && !dragging.value && stage.value !== 'egg',
)

const animation = computed(() => {
  if (stage.value === 'egg') {
    // L'œuf se fissure dans le dernier tiers avant d'éclore.
    return props.state.xp > (STAGE_XP.baby * 2) / 3 ? EGG_ANIMATIONS.crack : EGG_ANIMATIONS.idle
  }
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
    default:
      return walking.value ? ANIMATIONS.walk : ANIMATIONS.idle
  }
})

const bubble = computed(() => {
  if (stage.value === 'egg' || props.action) return ''
  if (props.paused) return '⏸'
  const m = currentMood.value
  if (m === 'sleep') return 'z z'
  if (m === 'happy' || m === 'celebrate') return ''
  const need = requests(props.state)[0]
  const icon = need === 'hunger' ? '🍎' : '⚽'
  return m === 'angry' ? `💢 ${icon}` : m === 'sulk' ? `… ${icon}` : icon
})

// Fâchée, elle tourne le dos à ce qu'elle regardait.
const mirrored = computed(() => facingLeft.value !== (currentMood.value === 'angry' && !props.action))

const sprite = computed(() => {
  const col = frame.value % animation.value.frames
  return {
    width: `${SIZE}px`,
    height: `${SIZE}px`,
    backgroundImage: `url(${sheetUrl(stage.value, props.state.variant)})`,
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
    x.value = Math.min(x.value, Math.max(0, window.innerWidth - SIZE))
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
    <div v-if="bubble" class="bubble">{{ bubble }}</div>
    <div
      class="sprite hit"
      :style="sprite"
      @pointerdown="down"
      @pointermove="movePointer"
      @pointerup="up"
      @pointercancel="up"
    />
  </div>
</template>
