/** Le décor de la maison suit l'heure du téléphone : jour, soir (aube comprise) ou nuit. */
export type Moment = 'jour' | 'soir' | 'nuit'

export function momentAt(hour: number): Moment {
  if (hour >= 8 && hour < 17) return 'jour'
  return (hour >= 6 && hour < 8) || (hour >= 17 && hour < 20) ? 'soir' : 'nuit'
}

export function followDaylight() {
  const paint = () => {
    document.documentElement.dataset.moment = momentAt(new Date().getHours())
  }
  paint()
  window.setInterval(paint, 60_000)
  // Au réveil du téléphone, sans attendre le prochain passage.
  document.addEventListener('visibilitychange', paint)
}
