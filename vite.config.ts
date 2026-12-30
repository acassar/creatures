import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => ({
  // La vue VS Code lit ses fichiers par des adresses relatives.
  base: mode === 'vscode' ? './' : '/',
  build: { outDir: mode === 'vscode' ? 'vscode/web' : 'dist' },
  plugins: [vue()],
  define: { __BUILT__: Date.now() },
  clearScreen: false,
  server: { port: 1420, strictPort: true },
}))
