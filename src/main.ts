import { createApp, ref } from 'vue'
import App from './App.vue'
import { bridge } from './bridge'
import { followDaylight } from './decor'
import { isHome, setUpHome } from './home'
import { reactiveWith } from './i18n'
import './style.css'

// Dans une vue étroite, les panneaux prennent toute la largeur.
if (bridge.device === 'vscode') document.documentElement.classList.add('embedded')

if (isHome) {
  setUpHome()
  // Le paysage derrière les créatures.
  followDaylight()
}

reactiveWith(ref)
createApp(App).mount('#app')
