import { createApp } from 'vue'
import App from './App.vue'
import { bridge } from './bridge'
import './style.css'

// Dans une vue étroite, les panneaux prennent toute la largeur.
if (bridge.device === 'vscode') document.documentElement.classList.add('embedded')

createApp(App).mount('#app')
