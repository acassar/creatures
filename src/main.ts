import { createApp } from 'vue'
import App from './App.vue'
import { bridge } from './bridge'
import { isHome, setUpHome } from './home'
import './style.css'

// Dans une vue étroite, les panneaux prennent toute la largeur.
if (bridge.device === 'vscode') document.documentElement.classList.add('embedded')

// Dans l'application du téléphone, le même décor que la page, sans veille bloquée.
if (bridge.mobile) document.documentElement.classList.add('home', 'mobile')
if (isHome) setUpHome()

createApp(App).mount('#app')
