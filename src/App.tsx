import { useEffect } from 'react'
import { MODULES } from './content/modules.ts'
import { dueIds } from './engine/progress.ts'
import { storageStatus, update, useProgress } from './engine/store.ts'
import { useRoute } from './router.ts'
import { ModuleScreen } from './screens/ModuleScreen.tsx'
import { Drill } from './screens/Drill.tsx'
import { Interview } from './screens/Interview.tsx'
import { Modules } from './screens/Modules.tsx'
import { ProgressScreen } from './screens/ProgressScreen.tsx'
import { Review } from './screens/Review.tsx'
import { Today } from './screens/Today.tsx'
import { Icon, type IconName } from './ui/kit.tsx'
import { Brand } from './ui/Field.tsx'

// short: на телефоне шесть пунктов в ряд
const NAV: { id: string; t: string; short?: string; icon: IconName }[] = [
  { id: '', t: 'Сегодня', icon: 'today' },
  { id: 'modules', t: 'Модули', icon: 'modules' },
  { id: 'drill', t: 'Счёт', icon: 'drill' },
  { id: 'interview', t: 'Интервью', icon: 'interview' },
  { id: 'review', t: 'Повторение', short: 'Повтор', icon: 'review' },
  { id: 'progress', t: 'Прогресс', icon: 'progress' },
]

export const toggleTheme = () =>
  update((p) => ({ ...p, settings: { ...p.settings, theme: p.settings.theme === 'dark' ? 'light' : 'dark' } }))

export function App() {
  const p = useProgress()
  const route = useRoute()
  const [page = '', arg, sub = 'notes'] = route
  const due = dueIds(p).length
  const focus = (page === 'm' && (sub === 'practice' || sub === 'boss')) || (['review', 'drill', 'interview'].includes(page) && arg === 'go')
  const theme = p.settings.theme
  // над картинкой модуля верхняя полоса прозрачная
  const stage = !['modules', 'review', 'progress'].includes(page) && !(page === 'interview' && arg) && (page !== 'm' || MODULES[Number(arg)])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', theme === 'dark' ? '#12151b' : '#f1f3f6')
    dispatchEvent(new Event('themechange'))
  }, [theme])
  const path = route.slice(0, 3).join('/')
  useEffect(() => { scrollTo(0, 0) }, [path])
  const mod = page === 'm' ? MODULES[Number(arg)] : undefined
  const title = mod ? `${{ notes: 'Конспект', sim: 'Симуляция', practice: 'Практика', boss: 'Босс', summary: 'Сводка' }[sub] ?? 'Конспект'}, модуль ${mod.n}` : NAV.find((n) => n.id === page)?.t ?? 'Сегодня'
  useEffect(() => { document.title = `${title} | Quant Prob Lab` }, [title])

  return (
    <div className={`app${focus ? ' app--focus' : ''}${stage ? ' app--stage' : ''}`}>
      <nav className="nav" aria-label="Основная">
        <a className="nav__brand" href="#/"><Brand />Quant Prob Lab</a>
        {NAV.map((n) => (
          <a key={n.id} className="nav__link" href={`#/${n.id}`} aria-current={page === n.id || (page === 'm' && n.id === 'modules') ? 'page' : undefined}>
            <Icon n={n.icon} />{n.short ? <><span className="only-phone">{n.short}</span><span className="only-desktop">{n.t}</span></> : <span>{n.t}</span>}
            {n.id === 'interview' && p.interview && <span className="nav__count nav__live" role="img" aria-label="идёт" />}
            {n.id === 'review' && due > 0 && <span className="nav__count" aria-label={`к повторению: ${due}`}>{due}</span>}
          </a>
        ))}
        <div className="nav__foot">
          <button className="btn btn--icon" type="button" onClick={toggleTheme} aria-label="Сменить тему" title="Сменить тему"><Icon n="theme" /></button>
        </div>
      </nav>
      <main className="app__main">
        {page === 'm' ? <ModuleScreen n={Number(arg)} sub={sub} extra={route[3]} />
          : page === 'modules' ? <Modules />
            : page === 'review' ? <Review run={arg === 'go'} />
              : page === 'drill' ? <Drill run={arg === 'go'} />
              : page === 'interview' ? <Interview sub={arg} n={Number(sub)} />
              : page === 'progress' ? <ProgressScreen />
                : <Today />}
      </main>
      {!storageStatus.ok && <div className="toast" role="alert">Браузер не даёт сохранять прогресс. Проверь, не открыт ли приватный режим.</div>}
    </div>
  )
}
