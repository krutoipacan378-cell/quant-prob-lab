// Публикация на GitHub Pages: собирает сайт и отправляет dist в ветку gh-pages. Запуск: npm run deploy
import { execSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
const run = (c, cwd = '.') => execSync(c, { stdio: 'inherit', cwd })
const ask = (c) => execSync(c).toString().trim()
const remote = ask('git remote get-url origin')
if (!remote.includes('quant-prob-lab')) throw new Error(`Чужой репозиторий: ${remote}`)
const name = ask('git config user.name'), email = ask('git config user.email')
run('npm test')
run('npm run build')
writeFileSync('dist/.nojekyll', '')
rmSync('dist/.git', { recursive: true, force: true })
run('git init -q -b gh-pages', 'dist')
run(`git config user.name "${name}"`, 'dist'); run(`git config user.email "${email}"`, 'dist')
run('git add -A', 'dist'); run('git commit -qm "Site build"', 'dist')
run(`git push -f ${remote} gh-pages`, 'dist')
rmSync('dist/.git', { recursive: true, force: true })
console.log('Готово. Сайт обновится через 1–2 минуты.')
