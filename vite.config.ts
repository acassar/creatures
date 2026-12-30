import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  define: { __BUILT__: Date.now() },
  clearScreen: false,
  server: { port: 1420, strictPort: true },
})
