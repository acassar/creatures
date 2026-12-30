import { createApp, ref } from 'vue'
import App from './App.vue'
import { followDaylight } from './decor'
import { isHome, setUpHome } from './home'
import { reactiveWith } from './i18n'
import './style.css'

if (isHome) {
  setUpHome()
  // Le paysage derrière les créatures.
  followDaylight()
}

reactiveWith(ref)
createApp(App).mount('#app')
