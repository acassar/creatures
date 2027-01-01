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
  build: { rollupOptions: { input: ['index.html', 'guide.html'] } },
  server: { port: 1420, strictPort: true },
})
