import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

/**
 * 网页版专用构建配置（与 electron-vite 的桌面构建互不影响）。
 * 产物输出到 dist-web，由 server/index.ts 静态托管。
 */
export default defineConfig({
  root: '.',
  base: '/',
  resolve: {
    alias: {
      '@': resolve('src'),
      '@shared': resolve('shared')
    }
  },
  plugins: [vue()],
  build: {
    outDir: 'dist-web',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: resolve('index.html'),
      output: {
        manualChunks: {
          vendor: ['vue', 'vue-router', 'pinia', 'primevue'],
          pdf: ['pdfjs-dist']
        }
      }
    }
  },
  server: {
    host: true,
    port: 5173
  }
})
