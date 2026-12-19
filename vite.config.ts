import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { parse } from 'yaml'

export default defineConfig({
  base: './', // относительные пути: сайт живёт в подпапке GitHub Pages
  plugins: [
    react(),
    { name: 'yaml', transform: (src, id) => (/\.yaml$/.test(id) ? { code: `export default ${JSON.stringify(parse(src))}`, map: null } : undefined) },
  ],
  worker: { format: 'es' },
  server: { port: 5188, strictPort: true },
})
