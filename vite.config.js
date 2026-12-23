import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' 使构建产物可直接部署到 GitHub Pages 任意子路径
export default defineConfig({
  base: '/Pharma-Supply-Chain-lab/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
})
