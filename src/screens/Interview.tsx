// Interview Mode: #/interview настройка и результаты, #/interview/go само интервью, #/interview/r/N разбор.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { bankOf, findProblem, loadBanks, moduleOf, MODULES, problemsOf, READY } from '../content/modules.ts'
import { valToTeX } from '../engine/expr.ts'
import { preview } from '../engine/grade.ts'
import { begin, byModule, complete, edit, judge, pick, PLANS, rightOf, rightTotal, type Plan } from '../engine/interview.ts'
import { instantiate } from '../engine/problem.ts'
import type { InterviewItem, LiveInterview, Outcome, Progress } from '../engine/progress.ts'
import { getProgress, update, useProgress } from '../engine/store.ts'
import type { Problem } from '../engine/types.ts'
import { go } from '../router.ts'
import { Field } from '../ui/Field.tsx'
import { crossings, INTERVIEW } from '../ui/fields.ts'
import { Keys, pressKey, touch } from '../ui/Keys.tsx'
import { Icon, plural, Seg, tasks, useWide } from '../ui/kit.tsx'
import { Inline, Rich, Tex } from '../ui/Rich.tsx'
import { clock, Timer } from '../ui/Timer.tsx'
import { useLoad } from '../ui/useLoad.ts'
import { useOverflow } from '../ui/useOverflow.ts'

const modsOf = (items: { id: string }[]) => [...new Set(items.map((i) => i.id.slice(0, 3)))]
const minutes = (s: number) => plural(Math.max(1, Math.round(s / 60)), 'минуту', 'минуты', 'минут')
const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })

const short = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace(' ', '\u00a0')

// ---------- картинка: игла Бюффона ----------
const needles = (right: number) => Math.min(INTERVIEW.count - INTERVIEW.lines, INTERVIEW.start + INTERVIEW.step * right)
const Needles = ({ right, was, ...rest }: { right: number; was?: number; cx?: number; cy?: number; zoom?: number }) => (
  <Field n={INTERVIEW.n} solved={0} total={0} zoom={1} runs={INTERVIEW.lines + needles(right)} was={was === undefined ? undefined : INTERVIEW.lines + needles(was)} fresh={was !== undefined && was < right} {...rest} />
)

// ---------- конец интервью ----------
/** Разбор, который открыли сразу после интервью: новые иглы падают на глазах. */
let fresh = -1
let nothing = false
let busy = false
/** Записать время открытой задачи: его считает экран задачи. */
let flush: (() => void) | null = null

async function finishNow(): Promise<void> {
  const live = getProgress().interview
  if (!live || busy) return
  busy = true
  flush?.()
  const now = Date.now()
  try {
    const bank = await loadBanks(modsOf(live.items)), n = getProgress().interviews.length
    update((p) => (p.interview ? complete(p, p.interview, bank, now) : p))
    const saved = getProgress().interviews.length > n
    fresh = saved ? n : -1; nothing = !saved
    go(saved ? `interview/r/${n}` : 'interview')
  } finally { busy = false }
}

export function Interview({ sub, n }: { sub?: string; n: number }) {
  if (sub === 'go') return <Run />
  if (sub === 'r') return <Result key={n} n={n} />
  return <Home />
}

// ---------- настройка ----------
const passed = (p: Progress) => READY.filter((m) => problemsOf(m.id).every((q) => p.solved[q.id])).map((m) => m.id)
let chosen: { plan: number; mods: string[] } | null = null

function Home() {
  const p = useProgress(), wide = useWide(), right = rightTotal(p), n = needles(right)
  const hits = useMemo(() => crossings(n), [n])
  return (
    <>
      <header className="cover stage">
        <Needles right={right} />
        <div className="cover__in drill__cover">
          <p lang="en">Interview Mode</p>
          <h1 className="cover__title">{p.interview ? 'Интервью идёт' : 'Интервью'}</h1>
          {!p.interview && <><p className="cover__about">Игла Бюффона: каждый верный ответ бросает на пол ещё {INTERVIEW.step} игл, по доле пересечений с линиями считается число пи.</p>
          <p className="field-note num">Игл {n.toLocaleString('ru-RU')}, пересечений {hits.toLocaleString('ru-RU')}{wide ? ', отсюда' : ','} <span className="nobr"><Tex t={`\\pi \\approx ${((2 * n) / hits).toFixed(2)} \\pm ${(Math.PI * Math.sqrt((Math.PI / 2 - 1) / n)).toFixed(2)}`} /></span></p></>}
        </div>
      </header>
      <div className="page"><div className="split">
        {p.interview ? <Going live={p.interview} /> : <SetupView p={p} />}
        <History p={p} />
      </div></div>
    </>
  )
}

/** Попытка одна: если есть задачи без ответа, конец со второго нажатия. */
function Finish({ left, end, main }: { left: number; end: () => void; main?: boolean }) {
  const [sure, setSure] = useState(false)
  return (
    <button className={`btn${main ? ' btn--primary btn--wide' : ''}`} type="button" onBlur={() => setSure(false)} onClick={() => (left && !sure ? setSure(true) : end())}>
      <span aria-live="polite">{sure ? `Точно закончить? Без ответа: ${left}` : main ? 'Закончить интервью' : 'Закончить'}</span>
    </button>
  )
}

/** Интервью уже идёт: можно вернуться или закончить. */
function Going({ live }: { live: LiveInterview }) {
  const done = live.items.filter((i) => i.input.trim()).length
  const [error, setError] = useState(false)
  const end = () => { setError(false); finishNow().catch(() => setError(true)) }
  return (
    <section className="result">
      <h2 className="sr-only">Идущее интервью</h2>
      <div className="interview__going"><Timer until={live.until} total={live.sec} onEnd={end} warn={60} say="Осталась минута" /><span className="muted">Ответов {done} из {live.items.length}</span></div>
      <p className="muted">Часы не останавливаются, даже если закрыть страницу. Когда время выйдет, ответы проверятся сами.</p>
      {error && <p>Задачи не загрузились. Проверь интернет.</p>}
      <div className="chips"><a className="btn btn--primary" href="#/interview/go">Продолжить</a><Finish left={live.items.length - done} end={end} /></div>
    </section>
  )
}

function SetupView({ p }: { p: Progress }) {
  const [ready] = useState(() => passed(p))
  const [s, setS] = useState(() => chosen ?? { plan: 0, mods: ready.length ? ready : modsOf(p.interviews.at(-1)?.items ?? []) })
  const [empty] = useState(() => { const x = nothing; nothing = false; return x })
  const set = (x: Partial<typeof s>) => { const next = { ...s, ...x }; chosen = next; setS(next) }
  const plan: Plan = PLANS[s.plan], all = READY.map((m) => m.id), full = s.mods.length === all.length
  const start = () => {
    const banks = all.filter((id) => s.mods.includes(id)).map(bankOf)
    update((x) => begin(x, plan, pick(banks, x, plan.count, Math.random), Date.now()))
    go('interview/go')
  }
  return (
    <section className="drill__setup" aria-label="Настройка">
      {empty && <p role="status">Не было ни одного ответа, поэтому интервью не записано.</p>}
      <div>
        <Seg wide label="Длина" value={s.plan} onChange={(v) => set({ plan: v })} options={PLANS.map((x, i) => ({ v: i, t: `${tasks(x.count)}, ${x.sec / 60} мин` }))} />
        <p className="muted drill__about">Этих задач нет в практике. Подсказок нет, попытка одна, верно или нет, узнаешь в конце. Пока идёт время, к любой задаче можно вернуться.</p>
      </div>
      <div>
        <div className="interview__mods"><h2 id="mods">Модули</h2><button className="btn btn--quiet" type="button" onClick={() => set({ mods: full ? [] : all })}>{full ? 'Снять все' : 'Отметить все'}</button></div>
        <div className="chips" role="group" aria-labelledby="mods">
          {READY.map((m) => {
            const on = s.mods.includes(m.id)
            return <button key={m.id} type="button" className="chip" aria-pressed={on} onClick={() => set({ mods: on ? s.mods.filter((x) => x !== m.id) : [...s.mods, m.id] })}>{on && <Icon n="ok" />}{m.title}</button>
          })}
        </div>
        <p className="muted drill__about">{ready.length ? 'Пройденные модули отмечены сразу, остальные можно добавить.' : p.interviews.length ? 'Отмечены темы прошлого интервью.' : 'Пройденных модулей пока нет. Отметь темы, которые уже знаешь.'}</p>
      </div>
      <div className="drill__start"><button className="btn btn--primary btn--wide" type="button" disabled={!s.mods.length} onClick={start}>{s.mods.length ? 'Начать интервью' : 'Выбери хотя бы один модуль'}</button></div>
    </section>
  )
}

const SHOWN = 8
function History({ p }: { p: Progress }) {
  const list = p.interviews.map((r, i) => ({ r, i })).reverse(), by = byModule(p)
  return (
    <section>
      <h2 className="h2">Результаты</h2>
      {!list.length ? <p className="muted">Здесь появятся прошлые интервью с разбором каждой задачи. Нерешённые задачи придут в повторение.</p> : <>
        <ul className="rows">{list.slice(0, SHOWN).map(({ r, i }) => (
          <li key={i}><span className="interview__score num"><b>{rightOf(r)}</b> из {r.items.length}</span><span className="row__body muted">{short(r.at)}, {Math.max(1, Math.round(r.used / 60))}&nbsp;мин</span><a className="btn btn--small" href={`#/interview/r/${i}`} aria-label={`Разбор интервью, ${day(r.at)}, верно ${rightOf(r)} из ${r.items.length}`}>Разбор</a></li>
        ))}</ul>
        <h2 className="h2 interview__by">Верно по модулям</h2>
        <table className="table"><thead className="sr-only"><tr><th>Модуль</th><th>Верно</th></tr></thead><tbody>
          {by.map((x) => <tr key={x.mod}><td>{MODULES.find((m) => m.id === x.mod)!.title}</td><td className="n">{x.ok} из {x.all}</td></tr>)}
        </tbody></table>
      </>}
    </section>
  )
}

// ---------- интервью ----------
const Failed = ({ retry }: { retry: () => void }) => <div className="page"><div className="empty"><p>Задачи не загрузились. Проверь интернет.</p><button className="btn" type="button" onClick={retry}>Попробовать ещё раз</button></div></div>

function useBanks(items: { id: string }[]) {
  const key = modsOf(items).join()
  return useLoad(useCallback(() => loadBanks(key.split(',').filter(Boolean)), [key]))
}

function Run() {
  const live = useProgress().interview
  // после конца адрес уже ведёт на разбор: его не трогаем
  useEffect(() => { if (!live && location.hash === '#/interview/go') go('interview') }, [live])
  return live && <Session live={live} />
}

function Session({ live }: { live: LiveInterview }) {
  const { data, error, retry } = useBanks(live.items), total = live.items.length
  // после перезагрузки открываем первую задачу без ответа
  const [at, setAt] = useState(() => { const i = live.items.findIndex((x) => !x.input.trim()); return i < 0 ? total : i })
  const [lost, setLost] = useState(false)
  const end = () => { setLost(false); finishNow().catch(() => setLost(true)) }
  if (error || lost) return <Failed retry={lost ? end : retry} />
  if (!data) return <div className="page" aria-busy="true" />
  const top = <>
    <a className="btn btn--icon" href="#/interview" aria-label="Выйти, часы продолжат идти" title="Выйти, часы продолжат идти"><Icon n="close" /></a>
    <Timer until={live.until} total={live.sec} onEnd={end} warn={60} say="Осталась минута" />
  </>
  if (at >= total) return <Answers live={live} bank={data} top={top} open={setAt} end={end} />
  return <Question key={at} problem={data.get(live.items[at].id)!} live={live} at={at} top={top} open={setAt} />
}

function Question({ problem, live, at, top, open }: { problem: Problem; live: LiveInterview; at: number; top: React.ReactNode; open: (at: number) => void }) {
  const item = live.items[at], total = live.items.length
  const q = useMemo(() => instantiate(problem, item.v), [problem, item.v])
  const view = useMemo(() => preview(item.input, q.vars), [item.input, q.vars])
  const [keys, setKeys] = useState(true)
  const input = useRef<HTMLInputElement>(null), head = useRef<HTMLHeadingElement>(null), since = useRef(0)
  const scroll = useOverflow<HTMLDivElement>('.katex-display', q)
  const right = rightTotal(getProgress())

  const save = (text?: string) => {
    const now = Math.min(Date.now(), live.until), ms = now - since.current
    since.current = now
    update((p) => edit(p, at, { input: text, ms }))
  }
  useEffect(() => {
    since.current = Date.now()
    flush = save
    if (touch()) head.current?.focus({ preventScroll: true }); else input.current?.focus()
    scrollTo(0, 0)
    const s = scroll.current!
    if (touch() && s.scrollHeight > s.clientHeight + 4) setKeys(false)
    return () => { save(); flush = null }
  }, []) // eslint-disable-line
  const more = () => { const s = scroll.current; if (s) s.dataset.more = String(s.scrollHeight - s.clientHeight - s.scrollTop > 4) }
  useEffect(() => { more(); document.fonts.ready.then(more) })

  const next = (e: FormEvent) => { e.preventDefault(); open(at + 1) }
  const press = (v: string) => { const el = input.current!; if (pressKey(el, v)) save(el.value) }
  return (
    <div className="problem problem--live" data-keys={keys ? 'open' : 'closed'}>
      <div className="problem__work">
        <header className="problem__top">{top}<span className="problem__count">{at + 1} из {total}</span></header>
        <div className="problem__scroll" ref={scroll} onScroll={more}>
          <section className="problem__sheet">
            <h1 className="sr-only" id="q-n" ref={head} tabIndex={-1}>Задача {at + 1} из {total}</h1>
            <div className="problem__text" id="q-text"><Rich s={q.text} /></div>
          </section>
        </div>
        <form className="problem__dock" onSubmit={next} onKeyDown={(e) => { if (e.repeat && e.key === 'Enter') e.preventDefault() }}>
          <div className="problem__help">
            {at > 0 && <button type="button" className="btn btn--quiet" onClick={() => open(at - 1)}>Предыдущая</button>}
            <button type="button" className="btn btn--quiet problem__solve" onClick={() => open(total)}>Список задач</button>
          </div>
          <div className="answer" data-state={!view ? 'empty' : 'error' in view ? 'unreadable' : 'ok'}>
            <div className="answer__preview" id="q-view" aria-live="polite">
              {!view ? (q.range ? 'Разумная оценка числом' : 'Точно или хотя бы три значащие цифры') : 'tex' in view ? <Tex t={view.tex} block /> : <><Icon n="warn" /><span>{view.error}</span></>}
            </div>
            <input ref={input} className="answer__input" value={item.input} onChange={(e) => save(e.target.value)} onClick={() => setKeys(true)} inputMode={touch() ? 'none' : 'text'}
              aria-label="Ответ" aria-describedby="q-n q-text q-view" aria-invalid={Boolean(view && 'error' in view)} placeholder="Ответ" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={120} />
          </div>
          <Keys press={press} />
          <button className="btn btn--primary btn--wide" type="submit">{at + 1 < total ? 'Следующая задача' : 'К списку задач'}</button>
        </form>
      </div>
      <aside className="problem__art stage" aria-hidden="true"><Needles right={right} /></aside>
    </div>
  )
}

/** Ответ так, как его набрали. */
function Given({ text, vars, brief }: { text: string; vars?: string[]; brief?: boolean }) {
  if (brief && text.length > 16) return <>{text}</>
  const v = preview(text, vars)
  return v && 'tex' in v ? <Tex t={v.tex} /> : <>{text}</>
}

function Answers({ live, bank, top, open, end }: { live: LiveInterview; bank: Map<string, Problem>; top: React.ReactNode; open: (at: number) => void; end: () => void }) {
  const head = useRef<HTMLHeadingElement>(null), left = live.items.filter((i) => !i.input.trim()).length
  useEffect(() => { scrollTo(0, 0); head.current?.focus({ preventScroll: true }) }, [])
  return (
    <div className="interview__check">
      <header className="problem__top">{top}</header>
      <h1 className="page__title drill__head" ref={head} tabIndex={-1}>Список задач</h1>
      <p className="muted">{left ? `Без ответа: ${left}. Нажми на задачу, чтобы вернуться к ней.` : 'Ответы есть везде. Нажми на задачу, чтобы вернуться к ней.'}</p>
      <ol className="asked">
        {live.items.map((x, i) => <li key={x.id}><button type="button" onClick={() => open(i)}><span className="num"><span className="sr-only">Задача </span>{i + 1}</span><span className="asked__text"><Inline s={instantiate(bank.get(x.id)!, x.v).text.split('\n')[0]} /></span>{x.input.trim() ? <span className="asked__given"><Given text={x.input} brief /></span> : <span className="muted">без ответа</span>}</button></li>)}
      </ol>
      <Finish left={left} end={end} main />
    </div>
  )
}

// ---------- разбор ----------
const MARK: Record<Outcome, { icon: 'ok' | 'no' | 'warn'; t: string }> = {
  right: { icon: 'ok', t: 'Верно' }, wrong: { icon: 'no', t: 'Неверно' }, coarse: { icon: 'warn', t: 'Слишком грубо' }, empty: { icon: 'warn', t: 'Без ответа' },
}

function Result({ n }: { n: number }) {
  const p = useProgress(), r = p.interviews[n], head = useRef<HTMLHeadingElement>(null)
  const [now] = useState(() => { const x = fresh === n; fresh = -1; return x })
  const { data, error, retry } = useBanks(r?.items ?? [])
  useEffect(() => { scrollTo(0, 0); head.current?.focus({ preventScroll: true }) }, [data])
  if (!r) return <div className="page"><div className="empty"><h1 className="page__title">Такого интервью нет</h1><a className="btn" href="#/interview">К интервью</a></div></div>
  if (error) return <Failed retry={retry} />
  if (!data) return <div className="page" aria-busy="true" />
  const right = rightOf(r), total = rightTotal(p), left = r.items.filter((i) => p.srs[i.id]).length
  return (
    <div className="page">
      <h1 className="page__title drill__head" ref={head} tabIndex={-1}>{now ? (r.used >= r.sec ? 'Время вышло' : 'Интервью окончено') : `Интервью, ${day(r.at)}`}</h1>
      <div className="split">
        <div className="result split__side">
          <div>
            <div className="result__main"><span className="result__value">{right}</span><span className="muted">из {r.items.length} задач</span></div>
            <p className="result__note">За {minutes(r.used)} из {r.sec / 60}.{left > 0 && ` В очереди на повторение: ${tasks(left)}, числа будут другие.`}</p>
          </div>
          <div className="chips"><a className="btn btn--primary" href="#/interview">Новое интервью</a>{left > 0 && <a className="btn" href="#/review">К повторению</a>}</div>
          <div className="stage done-art interview__art"><Needles right={total} was={now ? total - right : undefined} /></div>
        </div>
        <section><h2 className="h2">Разбор</h2>
          {r.items.map((x, i) => <Asked key={x.id} x={x} n={i + 1} problem={data.get(x.id)} />)}
        </section>
      </div>
    </div>
  )
}

function Asked({ x, n, problem }: { x: InterviewItem & { r: Outcome }; n: number; problem?: Problem }) {
  const box = useOverflow<HTMLDetailsElement>('.katex-display', problem)
  if (!problem || !findProblem(x.id)) return null
  const q = instantiate(problem, x.v), { icon, t } = MARK[x.r], why = x.r === 'wrong' || x.r === 'coarse' ? judge(problem, x).why : undefined
  return (
    <details className="ask" ref={box}>
      <summary><span className="ask__mark" data-r={x.r}><Icon n={icon} />{x.r === 'right' && <span className="sr-only">{t}</span>}</span><span className="row__body"><span className="row__title">{n}. {q.title}</span><span className="muted ask__meta">{x.r === 'right' ? '' : `${t}. `}{moduleOf(x.id).title}, {clock(Math.round(x.ms / 1000))}</span></span><Icon n="right" /></summary>
      <div className="ask__body">
        <Rich s={q.text} />
        <dl className="ask__pair">
          {x.r !== 'empty' && <div><dt>Твой ответ</dt><dd><Given text={x.input} vars={q.vars} /></dd></div>}
          <div><dt>{q.range ? 'Наша оценка' : 'Верный ответ'}</dt><dd>{q.range ? Math.round(q.value.x).toLocaleString('ru-RU') : <Tex t={valToTeX(q.value)} />}</dd></div>
        </dl>
        {why && <p>{why.includes('$') ? <Rich s={why} /> : why}</p>}
        <h3>Решение</h3>
        <Rich s={q.solution} />
      </div>
    </details>
  )
}
