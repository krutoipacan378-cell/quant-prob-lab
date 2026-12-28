import { useEffect, useReducer } from 'react'
import { MODULES } from './content/modules.ts'
import { dayKey, dueIds } from './engine/progress.ts'
import { applyUpdate, useUpdate } from './offline.ts'
import { storageStatus, update, useProgress } from './engine/store.ts'
import { useRoute } from './router.ts'
import { ModuleScreen } from './screens/ModuleScreen.tsx'
import { Drill } from './screens/Drill.tsx'
import { Formulas } from './screens/Formulas.tsx'
import { Interview } from './screens/Interview.tsx'
import { Modules } from './screens/Modules.tsx'
import { ProgressScreen } from './screens/ProgressScreen.tsx'
import { Review } from './screens/Review.tsx'
import { Today } from './screens/Today.tsx'
import { Train } from './screens/Train.tsx'
import { ErrorBoundary } from './ui/ErrorBoundary.tsx'
import { Icon, type IconName } from './ui/kit.tsx'
import { Brand } from './ui/Field.tsx'

const NAV: { id: string; t: string; short?: string; icon: IconName }[] = [
  { id: '', t: 'Сегодня', icon: 'today' },
  { id: 'modules', t: 'Модули', icon: 'modules' },
  { id: 'train', t: 'Тренировки', icon: 'train' },
  { id: 'review', t: 'Повторение', short: 'Повтор', icon: 'review' },
  { id: 'progress', t: 'Прогресс', icon: 'progress' },
]

export const toggleTheme = () =>
  update((p) => ({ ...p, settings: { ...p.settings, theme: p.settings.theme === 'dark' ? 'light' : 'dark' } }))

/** Страница, открытая через полночь, сама переходит на новый день: серия, план и повторения считаются заново. */
function useToday() {
  const [day, look] = useReducer(() => dayKey(), undefined, () => dayKey())
  useEffect(() => {
    const t = setInterval(look, 30_000)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look) }
  }, [])
  return day
}

const TRAIN: Record<string, string> = { drill: 'Счёт в уме', interview: 'Интервью' }

export function App() {
  useToday()
  const p = useProgress()
  const route = useRoute()
  const fresh = useUpdate()
  const [page = '', arg, sub = 'notes'] = route
  const due = dueIds(p).length
  const focus = (page === 'm' && (sub === 'practice' || sub === 'boss')) || (['review', 'drill', 'interview'].includes(page) && arg === 'go')
  const theme = p.settings.theme
  // над картинкой модуля верхняя полоса прозрачная
  const stage = !['modules', 'review', 'progress', 'train', 'formulas'].includes(page) && !(page === 'interview' && arg) && (page !== 'm' || MODULES[Number(arg)])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', theme === 'dark' ? '#12151b' : '#f1f3f6')
    dispatchEvent(new Event('themechange'))
  }, [theme])
  const path = route.slice(0, 3).join('/')
  useEffect(() => { scrollTo(0, 0) }, [path])
  const mod = page === 'm' ? MODULES[Number(arg)] : undefined
  const title = mod ? `${{ notes: 'Конспект', sim: 'Симуляция', practice: 'Практика', boss: 'Босс', summary: 'Сводка' }[sub] ?? 'Конспект'}, модуль ${mod.n}` : TRAIN[page] ?? (page === 'formulas' ? 'Формулы' : undefined) ?? NAV.find((n) => n.id === page)?.t ?? 'Сегодня'
  useEffect(() => { document.title = `${title} | Quant Prob Lab` }, [title])

  return (
    <div className={`app${focus ? ' app--focus' : ''}${stage ? ' app--stage' : ''}`}>
      <nav className="nav" aria-label="Основная">
        <a className="nav__brand" href="#/"><Brand />Quant Prob Lab</a>
        {NAV.map((n) => (
          <a key={n.id} className="nav__link" href={`#/${n.id}`} aria-current={page === n.id || (n.id === 'modules' && (page === 'm' || page === 'formulas')) || (n.id === 'train' && page in TRAIN) ? 'page' : undefined}>
            <Icon n={n.icon} />{n.short ? <><span className="only-phone">{n.short}</span><span className="only-desktop">{n.t}</span></> : <span>{n.t}</span>}
            {n.id === 'train' && p.interview && <span className="nav__count nav__live" role="img" aria-label="идёт интервью" />}
            {n.id === 'review' && due > 0 && <span className="nav__count" aria-label={`к повторению: ${due}`}>{due}</span>}
          </a>
        ))}
        <div className="nav__foot">
          <button className="btn btn--icon" type="button" onClick={toggleTheme} aria-label="Сменить тему" title="Сменить тему"><Icon n="theme" /></button>
        </div>
      </nav>
      <main className="app__main">
        <ErrorBoundary at={path}>
        {page === 'm' ? <ModuleScreen n={Number(arg)} sub={sub} extra={route[3]} />
          : page === 'modules' ? <Modules />
            : page === 'review' ? <Review run={arg === 'go'} />
              : page === 'drill' ? <Drill run={arg === 'go'} />
              : page === 'train' ? <Train />
              : page === 'formulas' ? <Formulas />
              : page === 'interview' ? <Interview sub={arg} n={Number(sub)} />
              : page === 'progress' ? <ProgressScreen />
                : <Today />}
        </ErrorBoundary>
      </main>
      {fresh && !focus && storageStatus.ok && <div className="toast toast--act" role="status">Вышла новая версия<button className="btn btn--small" type="button" onClick={applyUpdate}>Обновить</button></div>}
      {!storageStatus.ok && <div className="toast" role="alert">Браузер не даёт сохранять прогресс. Проверь, не открыт ли приватный режим.</div>}
    </div>
  )
}
