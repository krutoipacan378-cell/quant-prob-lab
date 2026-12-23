import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { parse } from 'yaml'

type Any = Record<string, unknown>
const pick = (o: Any, keys: string[]) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]))

export default defineConfig({
  base: './', // относительные пути: сайт живёт в подпапке GitHub Pages
  plugins: [
    react(),
    {
      name: 'yaml',
      transform(src, id) {
        const [file, query] = id.split('?')
        if (!file.endsWith('.yaml')) return
        let data = parse(src)
        // ?index: лёгкий список для карты модулей, без текстов задач и конспекта
        if (query?.includes('index')) {
          data = Array.isArray(data)
            ? data.map((p: Any) => pick(p, ['id', 'topic', 'level', 'boss', 'range', 'title', 'params']))
            : data.sections.map((s: Any) => pick(s, ['topic', 'title', 'en']))
        }
        return { code: `export default ${JSON.stringify(data)}`, map: null }
      },
    },
  ],
  worker: { format: 'es' },
  server: { port: 5188, strictPort: true },
})
