// Счёт в уме: настройка, игра на время, итог. Адреса: #/drill и #/drill/go.
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { DEFAULT, hit, keyOf, OPS, setupOf, sprint, TEST, testOrder, testQuestion, TIMES, type Op, type Question, type Setup } from '../engine/drill.ts'
import { bestOf, dayKey, drillsOf, recordDrill, solvedDrills } from '../engine/progress.ts'
import { getProgress, update, useProgress } from '../engine/store.ts'
import { go } from '../router.ts'
import { Field } from '../ui/Field.tsx'
import { DRILL } from '../ui/fields.ts'
import { Icon, plural, Seg, useWide } from '../ui/kit.tsx'
import { Inline } from '../ui/Rich.tsx'

const touch = () => matchMedia('(pointer: coarse)').matches
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const minutes = (s: number) => plural(s / 60, 'минуту', 'минуты', 'минут')
const examples = (n: number) => plural(n, 'пример', 'примера', 'примеров')
const signed = (n: number) => (n < 0 ? `−${-n}` : String(n))

/** Что запускать по #/drill/go. Без настройки, например после перезагрузки, возвращаемся на первый экран. */
let chosen: Setup | null = null
const last = (): Setup => setupOf(getProgress().drills.at(-1)?.k ?? '') ?? DEFAULT

export function Drill({ run }: { run: boolean }) {
  const [round, setRound] = useState(0)
  useEffect(() => { if (run && !chosen) go('drill') }, [run])
  if (!run) return <SetupView />
  return chosen && <Round key={round} setup={chosen} again={() => setRound(round + 1)} />
}

/** Сколько чисел открыто на спирали: каждый верный ответ открывает следующее. */
const numbers = (ok: number) => Math.min(DRILL.count, DRILL.start + ok)
/** Масштаб, при котором открытая часть спирали занимает нужную долю поля. */
const fit = (ok: number, part: number) => part * Math.sqrt(DRILL.count / numbers(ok))
const points = (n: number) => `${plural(Math.abs(n), 'балл', 'балла', 'баллов').replace(/^\d+ /, '')} из 80`

// ---------- настройка ----------
function SetupView() {
  const p = useProgress(), wide = useWide()
  const [s, setS] = useState<Setup>(() => chosen ?? last())
  const set = (x: Partial<Setup>) => setS((o) => ({ ...o, ...x }))
  const toggle = (op: Op) => { const ops = s.ops.includes(op) ? s.ops.filter((o) => o !== op) : [...s.ops, op]; if (ops.length) set({ ops }) }
  const key = keyOf(s), ok = solvedDrills(p), test = s.mode === 'test'
  const start = () => { chosen = s; go('drill/go') }
  return (
    <>
      <header className="cover stage">
        <Field n={DRILL.n} solved={0} total={0} runs={numbers(ok)} cx={wide ? 0.76 : 0.94} cy={wide ? 0.6 : 0.5} zoom={fit(ok, wide ? 0.68 : 0.66)} />
        <div className="cover__in drill__cover">
          <p lang="en">Mental math</p>
          <h1 className="cover__title">Счёт в уме</h1>
          <p className="cover__about">Каждый верный ответ открывает следующее число на спирали. Простые числа горят ярче.</p>
          <p className="field-note num">Решено примеров: {ok.toLocaleString('ru-RU')}. Чисел на картинке: {numbers(ok).toLocaleString('ru-RU')}</p>
        </div>
      </header>
      <div className="page"><div className="split">
        <section className="drill__setup" aria-label="Настройка">
          <div>
            <Seg wide label="Режим" value={s.mode} onChange={(mode) => set({ mode })} options={[{ v: 'sprint', t: 'На скорость' }, { v: 'test', t: '80 за 8 минут' }]} />
            <p className="muted drill__about">{test
              ? 'Как в тесте Optiver: 80 вопросов, по 4 варианта ответа. Верно +1, неверно −1, пропуск 0. Есть десятичные и обыкновенные дроби, проценты, пропущенные числа.'
              : 'Как на Zetamac: реши как можно больше, пока идёт время. Верный ответ засчитывается сам, без Enter.'}</p>
          </div>
          {!test && <>
            <div><h2>Время</h2><Seg wide label="Время" value={s.sec} onChange={(sec) => set({ sec })} options={TIMES.map((v) => ({ v, t: `${v / 60} мин` }))} /></div>
            <div><h2>Числа</h2><Seg wide label="Числа" value={s.hard ? 1 : 0} onChange={(v) => set({ hard: v === 1 })} options={[{ v: 0, t: 'Обычные' }, { v: 1, t: 'Крупные' }]} />
              <p className="muted drill__about">{s.hard ? 'Сложение трёхзначных, умножение двузначных на двузначные.' : 'Сложение до 100, умножение на числа от 2 до 12.'}</p></div>
            <div><h2 id="ops">Действия</h2><div className="chips" role="group" aria-labelledby="ops">
              {OPS.map((o) => <button key={o.v} type="button" className="chip" aria-pressed={s.ops.includes(o.v)} onClick={() => toggle(o.v)}>{s.ops.includes(o.v) && <Icon n="ok" />}{o.t}</button>)}
            </div></div>
          </>}
          <div className="drill__start"><button className="btn btn--primary btn--wide" type="button" onClick={start}>Начать</button></div>
        </section>
        <section><h2 className="h2">Рекорд</h2><Record k={key} /></section>
      </div></div>
    </>
  )
}

const HINT = {
  sprint: 'Ориентир для 2 минут с обычными числами и четырьмя действиями: 45–55 уже хороший уровень, выше 55 ждут в трейдинге. Это отзывы кандидатов, фирмы порог не называют.',
  test: 'По отзывам кандидатов проходят с 55–70 баллами. Сама фирма порог не называет.',
}
/** Лучший результат и последние попытки с такими же настройками. */
function Record({ k }: { k: string }) {
  const p = useProgress(), best = bestOf(p, k), s = setupOf(k)!
  return (
    <div className="result">
      {best === undefined ? <p className="muted">С такими настройками ещё не было ни одной попытки.</p> : <>
        <div className="result__main"><span className="result__value">{signed(best)}</span><span className="muted">{s.mode === 'test' ? points(best) : `за ${minutes(s.sec)}`}</span></div>
        <Attempts k={k} />
      </>}
      {(s.mode === 'test' || k === keyOf(DEFAULT)) && <p className="muted">{HINT[s.mode]}</p>}
    </div>
  )
}

const SHOWN = 10
function Attempts({ k }: { k: string }) {
  const p = useProgress(), list = drillsOf(p, k), a = list.slice(-SHOWN).map((d) => d.s), top = Math.max(1, ...a), low = Math.min(0, ...a), px = 130 / (top - low)
  if (a.length < 2) return null
  return (
    <div>
      <div className="attempts" role="img" aria-label={`Последние попытки: ${a.map(signed).join(', ')}`} style={{ ['--up' as string]: `${top * px + 18}px`, height: 130 + (low < 0 ? 36 : 18) }}>
        {a.map((v, i) => <span key={i} data-neg={v < 0 ? '' : undefined}><b>{signed(v)}</b><i style={{ height: Math.max(2, Math.abs(v) * px) }} data-now={i === a.length - 1 ? '' : undefined} /></span>)}
      </div>
      <p className="muted attempts__note">{list.length > SHOWN ? `Последние ${SHOWN} попыток` : `Все попытки: ${list.length}`}, справа самая новая</p>
    </div>
  )
}

// ---------- игра ----------
type Done = { q: Question; given: string | null; ms: number }

function Round({ setup, again }: { setup: Setup; again: () => void }) {
  const [log, setLog] = useState<Done[] | null>(null)
  const [before] = useState(() => ({ best: bestOf(getProgress(), keyOf(setup)), ok: solvedDrills(getProgress()) }))
  const end = (all: Done[]) => {
    const ok = all.filter((d) => d.given === d.q.answer).length, bad = all.filter((d) => d.given !== null).length - ok
    if (all.length) update((p) => recordDrill(p, { k: keyOf(setup), at: dayKey(), s: setup.mode === 'test' ? ok - bad : ok, ok, bad }))
    setLog(all)
  }
  return log ? <Result setup={setup} log={log} before={before} again={again} /> : <Game setup={setup} end={end} />
}

function Timer({ until, total, onEnd }: { until: number; total: number; onEnd: () => void }) {
  const left = () => Math.max(0, until - Date.now()), [ms, setMs] = useState(left)
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  useEffect(() => {
    const t = setInterval(() => { const x = left(); setMs(x); if (x === 0) { clearInterval(t); end.current() } }, 100)
    return () => clearInterval(t)
  }, [until])
  const s = Math.ceil(ms / 1000)
  return <><span className="sr-only" role="status">{s <= 10 ? 'Осталось 10 секунд' : ''}</span><span className="timer" role="timer" data-low={s <= 10 ? '' : undefined}><span className="timer__n">{clock(s)}</span><span className="timer__bar"><i style={{ ['--v' as string]: `${(ms / 1000 / total) * 100}%` }} /></span></span></>
}

function Game({ setup, end }: { setup: Setup; end: (log: Done[]) => void }) {
  const test = setup.mode === 'test', total = test ? TEST.sec : setup.sec
  const [until] = useState(() => Date.now() + total * 1000)
  const [order] = useState(() => testOrder(Math.random))
  const make = (i: number, prev?: string): Question => {
    for (;;) { const q = test ? testQuestion(i, Math.random, order) : sprint(setup, Math.random); if (q.show !== prev) return q }
  }
  const [q, setQ] = useState(() => make(0)), [text, setText] = useState('')
  const log = useRef<Done[]>([]), since = useRef(0), over = useRef(false), input = useRef<HTMLInputElement>(null)
  useEffect(() => { since.current = performance.now(); if (!touch()) input.current?.focus() }, [])

  const finish = () => { if (over.current) return; over.current = true; end(log.current) }
  const take = (given: string | null) => {
    if (over.current) return
    const now = performance.now()
    log.current.push({ q, given, ms: now - since.current })
    since.current = now
    if (test && log.current.length === TEST.count) return finish()
    setQ(make(log.current.length, q.show)); setText('')
  }
  const type = (v: string) => { const t = v.replace(/[^\d.,]/g, '').slice(0, 9); if (hit(t, q.answer)) take(q.answer); else setText(t) }
  // палец ещё на экране, а вопрос уже новый: слишком быстрый второй тап не считаем
  const choose = (o: string | null, e: MouseEvent) => { if (e.detail === 0 || performance.now() - since.current > 200) take(o) }
  const act = useRef(take)
  useEffect(() => { act.current = take })
  const opts = useRef(q.options)
  useEffect(() => { opts.current = q.options })
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // фокус ушёл из поля после клика мимо: цифра всё равно попадает в ответ
      if (!test) { if (/^[\d.,]$|^Backspace$/.test(e.key)) input.current?.focus(); return }
      if (e.repeat) return
      const o = opts.current?.[+e.key - 1]
      if (o) act.current(o); else if (e.key === '0') act.current(null)
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [test])

  // выход посреди игры стирает попытку, поэтому после первого ответа нужно второе нажатие
  const [ask, setAsk] = useState(0)
  useEffect(() => { if (!ask) return; const t = setTimeout(() => setAsk(0), 4000); return () => clearTimeout(t) }, [ask])
  const leave = (e: MouseEvent) => {
    if (!log.current.length || (ask && performance.now() - ask > 400)) return
    e.preventDefault()
    if (!ask) setAsk(performance.now())
  }

  const n = log.current.length, size = q.show.includes('$') ? 'tex' : q.show.length > 8 ? 'long' : undefined
  return (
    <div className="drill" data-mode={setup.mode}>
      <header className="drill__top">
        <a className={`btn${ask ? '' : ' btn--icon'}`} href="#/drill" onClick={leave} aria-label={ask ? undefined : 'Выйти без записи результата'} title="Выйти без записи результата">{ask ? 'Выйти?' : <Icon n="close" />}</a>
        <span className="sr-only" role="status">{ask ? 'Нажми ещё раз, чтобы выйти. Результат не запишется.' : ''}</span>
        <Timer until={until} total={total} onEnd={finish} />
        <span className="drill__score">{test ? <><b>{n + 1}</b> из {TEST.count}</> : <><b>{n}</b> решено</>}</span>
      </header>
      <div className="drill__stage" onMouseDown={(e) => { if (e.target !== input.current) e.preventDefault() }}>
        <p className="drill__expr" data-size={size} aria-live="polite"><Inline s={q.show} /></p>
        {!test && <input ref={input} className="drill__input" aria-label="Ответ" value={text} onChange={(e) => type(e.target.value)} inputMode={touch() ? 'none' : 'decimal'} autoComplete="off" />}
      </div>
      {test ? (
        <div className="drill__dock" onKeyDown={(e) => { if (e.repeat && e.key === 'Enter') e.preventDefault() }}>
          <div className="choices" role="group" aria-label="Варианты ответа">
            {q.options!.map((o, i) => <button key={i} className="btn" type="button" onClick={(e) => choose(o, e)}><kbd className="only-desktop">{i + 1}</kbd><span><Inline s={o} /></span></button>)}
          </div>
          <button className="btn btn--quiet" type="button" onClick={(e) => choose(null, e)}><kbd className="only-desktop">0</kbd>Пропустить</button>
        </div>
      ) : (
        <div className="keys keys--num" role="group" aria-label="Цифры">
          {['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'back'].map((k) => (
            <button key={k} data-v={k} type="button" className={`key${/\d/.test(k) ? '' : ' key--op'}`} aria-label={k === 'back' ? 'Стереть' : k === '.' ? 'Точка' : undefined}
              onPointerDown={(e) => e.preventDefault()} onClick={() => type(k === 'back' ? text.slice(0, -1) : text + k)}>{k === 'back' ? <Icon n="back" /> : k}</button>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------- итог ----------
const sec = (ms: number) => `${(ms / 1000).toFixed(1)} с`
const solved = (x: Question) => (x.show.includes('?') ? <Inline s={x.show.replace('?', x.answer)} /> : <><Inline s={x.show} /> = <Inline s={x.answer} /></>)

function Result({ setup, log, before, again }: { setup: Setup; log: Done[]; before: { best?: number; ok: number }; again: () => void }) {
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { scrollTo(0, 0); head.current?.focus({ preventScroll: true }) }, [])
  const test = setup.mode === 'test'
  const right = log.filter((d) => d.given === d.q.answer), wrong = log.filter((d) => d.given !== null && d.given !== d.q.answer), skipped = log.length - right.length - wrong.length
  const score = test ? right.length - wrong.length : right.length, { best } = before
  const slow = [...log].sort((a, b) => b.ms - a.ms).slice(0, 5), mean = log.reduce((s, d) => s + d.ms, 0) / log.length
  const note = !log.length ? 'Ни одного ответа, результат не записан.'
    : best === undefined ? 'Первый результат с такими настройками.'
      : score > best ? `Новый рекорд, прошлый был ${signed(best)}.` : score === best ? 'Ровно как рекорд.' : `До рекорда не хватило ${best - score}.`
  return (
    <div className="page">
      <h1 className="page__title drill__head" ref={head} tabIndex={-1}>{test && log.length === TEST.count ? 'Все вопросы пройдены' : 'Время вышло'}</h1>
      <div className="split">
        <div className="result">
          <div>
            <div className="result__main"><span className="result__value">{signed(score)}</span><span className="muted">{test ? points(score) : `${examples(score).replace(/^\d+ /, '')} за ${minutes(setup.sec)}`}</span></div>
            <p className="result__note">{note}{log.length > 0 && ` В среднем ${sec(mean)} на ${test ? 'вопрос' : 'пример'}.`}</p>
            {test && <p className="muted drill__about">Верно {right.length}, неверно {wrong.length}, пропущено {skipped}{log.length < TEST.count && `, не хватило времени на ${TEST.count - log.length}`}.</p>}
          </div>
          <div className="chips"><button className="btn btn--primary" type="button" onClick={again}>Ещё раз</button><a className="btn" href="#/drill">Настройки</a></div>
          <Attempts k={keyOf(setup)} />
        </div>
        <div className="result">
          <div className="stage done-art"><Field n={DRILL.n} solved={0} total={0} runs={numbers(before.ok + right.length)} was={numbers(before.ok)} fresh={right.length > 0} zoom={fit(before.ok + right.length, 0.86)} /></div>
          {right.length > 0 && <p className="muted">Чисел на спирали стало больше на {right.length}.</p>}
          {wrong.length > 0 && <section><h2 className="h2">Ошибки</h2>
            <table className="table"><thead className="sr-only"><tr><th>Верно</th><th>Твой ответ</th></tr></thead><tbody>{wrong.map((d, i) => <tr key={i}><td>{solved(d.q)}</td><td className="n muted">у тебя <Inline s={d.given!} /></td></tr>)}</tbody></table></section>}
          {slow.length > 0 && <section><h2 className="h2">Дольше всего</h2>
            <table className="table"><thead className="sr-only"><tr><th>Пример</th><th>Время</th></tr></thead><tbody>{slow.map((d, i) => <tr key={i}><td>{solved(d.q)}</td><td className="n">{sec(d.ms)}</td></tr>)}</tbody></table></section>}
        </div>
      </div>
    </div>
  )
}
