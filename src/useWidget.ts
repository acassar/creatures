/** Sur téléphone : tient le widget à jour et exécute les soins demandés depuis lui. */
import { onMounted, onUnmounted, watch } from 'vue'
import { bridge } from './bridge'
import { requests } from './core/game'
import { picture, title, widgetCreature, type Picture } from './core/widget'
import { MOODS } from './ui/labels'
import { ANIMATIONS, FRAME, accessoryUrl, sheetUrl } from './ui/sprites'
import type { Game } from './useGame'

/** Agrandissement de l'image : le pixel art doit rester net. */
const SCALE = 4
/** Sans réponse du serveur au bout de ce délai, le soin s'applique ici. */
const CONNECT_WAIT_MS = 8000

/** La ligne de la planche qui dit son humeur. */
const ROWS = {
  happy: ANIMATIONS.idle,
  request: ANIMATIONS.request,
  bored: ANIMATIONS.bored,
  sulk: ANIMATIONS.sulk,
  angry: ANIMATIONS.angry,
  sleep: ANIMATIONS.sleep,
  celebrate: ANIMATIONS.joy,
}

const load = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })

async function draw({ species, stage, variant, aptitudes, mood }: Picture): Promise<string> {
  const layers = [
    sheetUrl(species, stage, variant),
    ...aptitudes.map((a) => accessoryUrl(species, stage, a)),
  ]
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = FRAME * SCALE
  const context = canvas.getContext('2d')!
  context.imageSmoothingEnabled = false
  const row = stage === 'egg' ? 0 : ROWS[mood].row
  for (const image of await Promise.all(layers.map(load))) {
    context.drawImage(image, 0, row * FRAME, FRAME, FRAME, 0, 0, canvas.width, canvas.height)
  }
  return canvas.toDataURL('image/png').split(',')[1]!
}

export function useWidget(game: Game) {
  const widget = bridge.widget
  if (!widget) return

  watch(
    () => {
      const creature = widgetCreature(game.state.value.creatures)
      if (!game.ready.value || !creature) return ''
      const shown = picture(creature, false)
      return JSON.stringify({
        picture: shown,
        title: title(creature),
        status:
          shown.stage === 'egg'
            ? 'Il éclot avec ton activité'
            : requests(creature).length
              ? MOODS[shown.mood]
              : MOODS.happy,
        care: shown.stage !== 'egg',
      })
    },
    async (json) => {
      if (!json) return
      const next = JSON.parse(json)
      try {
        await widget.show({
          title: next.title,
          status: next.status,
          care: next.care,
          image: await draw(next.picture),
        })
      } catch (error) {
        console.error('Widget', error)
      }
    },
    { immediate: true },
  )

  /** Attend la partie du serveur : un soin appliqué avant serait écrasé par elle. */
  async function settled() {
    const { url, key } = game.settings.value.sync
    const since = Date.now()
    const waiting = () =>
      !game.ready.value ||
      (!!url && !!key && !['leader', 'follower'].includes(game.syncStatus.value))
    while (waiting() && Date.now() - since < CONNECT_WAIT_MS) {
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    return game.ready.value
  }

  async function answer() {
    if (document.visibilityState !== 'visible') return
    const need = await widget!.launch()
    if (!need || !(await settled())) return
    const creature = widgetCreature(game.state.value.creatures)
    if (creature) game.care(creature.id, need)
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', answer)
    void answer()
  })
  onUnmounted(() => document.removeEventListener('visibilitychange', answer))
}
