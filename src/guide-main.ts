/** La fenêtre du guide, sur PC : rien que la lecture, à part des créatures. */
import { createApp, h, ref } from 'vue'
import { reactiveWith } from './i18n'
import './style.css'
import Guide from './ui/Guide.vue'

reactiveWith(ref)
// La langue changée dans les réglages : la fenêtre ouverte suit.
window.addEventListener('storage', (e) => e.key === 'creatures-lang' && location.reload())
createApp({ render: () => h('div', { class: 'panel sheet' }, [h(Guide)]) }).mount('#app')
