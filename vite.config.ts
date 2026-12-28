import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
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
    {
      // список файлов сборки для работы без интернета; версия меняется вместе с любым файлом
      name: 'offline',
      apply: 'build',
      writeBundle({ dir }) {
        const all = readdirSync(dir!, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/'))
        const files = all.filter((f) => !/\.(ttf|woff|map)$|sw\.js$|\.nojekyll$/.test(f)).sort(), hash = createHash('sha256')
        files.forEach((f) => hash.update(readFileSync(f)))
        const src = readFileSync(new URL('./scripts/sw.js', import.meta.url), 'utf8'), root = `${dir!.replaceAll('\\', '/')}/`
        const list = files.map((f) => `./${f.slice(f.indexOf(root) + root.length)}`.replace(/^\.\/index\.html$/, './'))
        writeFileSync(`${dir}/sw.js`, src.replace('__FILES__', JSON.stringify(list)).replace('__VERSION__', hash.update(src).digest('hex').slice(0, 12)))
      },
    },
  ],
  worker: { format: 'es' },
  server: { port: 5188, strictPort: true },
})
