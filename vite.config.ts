import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/doms-calendar/',
  plugins: [preact()],
  build: { rolldownOptions: { input: ['index.html', 'about/index.html'] } },
  // The local API allows the published site's origin only, so go through a proxy.
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
