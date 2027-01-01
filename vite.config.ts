import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { version } from './package.json'

export default defineConfig({
  plugins: [vue()],
  define: {
    __BUILT__: Date.now(),
    __VERSION__: JSON.stringify(version.split('.').slice(0, 2).join('.')),
  },
  clearScreen: false,
  // La fenêtre du guide (PC) a sa propre page.
  build: {
    rollupOptions: { input: ['index.html', 'guide.html'] },
    // Les couches portées sont nombreuses : chacune reste un fichier, chargé quand on
    // la porte, au lieu d'alourdir le code de toute l'application.
    assetsInlineLimit: (file: string) => (/[\\/]acc-[^\\/]+\.png$/.test(file) ? false : undefined),
  },
  server: { port: 1420, strictPort: true },
})
