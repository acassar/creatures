import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  define: { __BUILT__: Date.now() },
  clearScreen: false,
  // La fenêtre du guide (PC) a sa propre page.
  build: { rollupOptions: { input: ['index.html', 'guide.html'] } },
  server: { port: 1420, strictPort: true },
})
