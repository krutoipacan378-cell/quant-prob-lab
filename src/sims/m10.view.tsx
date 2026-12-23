import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { BETS, SHIFT, spreadAt, STEPS, TRADERS } from './m10.compute.ts'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'kelly' | 'maker'>('kelly')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'kelly', t: 'Келли' }, { v: 'maker', t: 'Маркетмейкер' }]} />
      </div>
      {mode === 'kelly' ? <Kelly /> : <Maker />}
    </>
  )
}

/** Степень десяти словами: 0.01, 1, 100, 1 000. */
const money = (e: number) => (e < -4 || e > 5 ? `10${[...String(e)].map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])).join('')}` : e < 0 ? (10 ** e).toFixed(-e) : (10 ** e).toLocaleString('ru-RU'))

function Kelly() {
  const [p, setP] = useState(0.6), [f, setF] = useState(0.2)
  const sim = useSim<{ growth: number; below: number; paths: number[][] }>('m10/kelly', { p, f })
  const theory = p * Math.log(1 + f) + (1 - p) * Math.log(1 - f), best = Math.max(0, 2 * p - 1)
  const spec = useMemo<PlotSpec>(() => {
    const end = (theory * BETS) / Math.LN10
    const spread = 2.2 * Math.sqrt(BETS * p * (1 - p)) * Math.log10((1 + f) / (1 - f))
    const lo = Math.min(-1, Math.floor(end - spread)), hi = Math.max(1, Math.ceil(end + spread))
    const step = Math.max(1, Math.ceil((hi - lo) / 6))
    const ticks = []
    for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t)
    return {
      x: [0, BETS], y: [lo, hi], xTicks: [0, 25, 50, 75, 100], yTicks: ticks, fmtY: money,
      draw: ({ line, g, x0, x1, y0, y1, color }) => {
        g.save(); g.beginPath(); g.rect(x0, y1, x1 - x0, y0 - y1); g.clip()
        line([[0, 0], [BETS, 0]], color('axis'), 1.5)
        g.globalAlpha = 0.5
        for (const path of sim.data?.paths ?? []) line(path.map((v, i) => [i, v]), color('exp'), 1.25)
        g.globalAlpha = 1
        line([[0, 0], [BETS, end]], color('theory'), 3)
        g.restore()
      },
      tip: (x) => {
        const k = Math.min(BETS, Math.max(0, Math.round(x)))
        return { x: k, y: (end * k) / BETS, text: `После ${k} ставок обычный капитал ${approx(Math.exp(theory * k))}` }
      },
    }
  }, [p, f, theory, sim.data])
  const kind = best === 0 ? 'Перевеса нет, лучше не ставить совсем.'
    : theory < 0 ? 'Ставки слишком большие: перевес есть, а капитал не растёт.'
      : f > best + 0.02 ? 'Ставишь больше Келли: риска больше, а рост медленнее.'
        : f < best - 0.02 ? 'Ставишь меньше Келли: рост медленнее, зато спокойнее.' : 'Это и есть Келли, быстрее расти нельзя.'
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.growth ?? null} what="Рост логарифма капитала за ставку"
      lead="Начинаешь с 1 доллара и делаешь 100 ставок. Угадал: ставка удваивается, нет: пропадает. Какую долю капитала ставить?"
      axis="Капитал, логарифмическая шкала" xAxis="Сколько ставок сделано"
      note={`Келли советует долю $${approx(best)}$. ${kind}${sim.data ? ` В минусе после ${BETS} ставок ${(sim.data.below * 100).toFixed(0)}% игроков.` : ''}`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />обычный рост</span>
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />первые 30 игроков</span>
          <span><i className="spot" style={{ background: 'var(--chart-axis)' }} />1 доллар</span>
        </div>
        <Plot spec={spec} label={`Капитал за ${BETS} ставок. Рост логарифма за ставку: по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.growth)}` : ''}`} />
      </>}>
      <Slider label={<Inline s="Шанс выигрыша $p$" />} value={p} min={0.5} max={0.8} step={0.01} onChange={(v) => setP(+v.toFixed(2))} show={num} />
      <Slider label={<Inline s="Доля капитала $f$" />} value={f} min={0.02} max={0.9} step={0.02} onChange={(v) => setF(+v.toFixed(2))} show={num} />
    </SimFrame>
  )
}

function Maker() {
  const [s, setS] = useState(4), [share, setShare] = useState(0.2)
  const sim = useSim<{ mean: number[] }>('m10/maker', { share })
  const day = (x: number) => TRADERS * ((1 - share) * x * (1 - x / SHIFT) + share * (x - SHIFT))
  const theory = day(s), i0 = Math.round((s / SHIFT) * (STEPS - 1)), best = Math.min(SHIFT, SHIFT / 2 / (1 - share))
  const spec = useMemo<PlotSpec>(() => ({
    x: [0, SHIFT], y: [-105, 55], xTicks: [0, 2, 4, 6, 8, 10], yTicks: [-100, -50, 0, 50],
    draw: ({ line, dot, color }) => {
      line([[0, 0], [SHIFT, 0]], color('axis'), 1.5)
      line([[s, -105], [s, 55]], color('axis'), 1)
      line(Array.from({ length: 101 }, (_, i): [number, number] => [i / 10, day(i / 10)]), color('theory'), 3)
      // при ширине 10 знающим уже всё равно, торговать ли: точку не ставим
      sim.data?.mean.forEach((m, i) => { if (i < STEPS - 1) dot(spreadAt(i), m, color('exp'), i === i0 ? 6 : 3.5) })
    },
    tip: (x) => { const c = Math.min(SHIFT, Math.max(0, x)); return { x: c, y: day(c), text: `Отступ ${c.toFixed(1)}: за день ${day(c).toFixed(1)}` } },
  }), [s, share, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.mean[i0] ?? null} what="Прибыль маркетмейкера за день"
      lead="Справедливая цена 50, настоящая 40 или 60. Ты покупаешь по $50 - s$ и продаёшь по $50 + s$. За день приходят 20 трейдеров, часть из них знает настоящую цену."
      axis="Прибыль за день" xAxis="Отступ от справедливой цены"
      note={`${share ? 'Знающие забирают у тебя $10 - s$ за сделку, остальные платят' : 'Знающих нет, каждая сделка приносит тебе'} $s$, но при большом отступе ${share ? 'реже соглашаются' : 'соглашаются реже'}. ${best < SHIFT ? `Лучший отступ около $${approx(best)}$, он приносит $${approx(day(best))}$ за день.` : 'Когда цену знает половина, заработать нельзя: можно только терять меньше.'}`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />теория</span>
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />опыт</span>
        </div>
        <Plot spec={spec} label={`Прибыль за день при разных отступах. При отступе ${num(s)}: по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.mean[i0])}` : ''}. Лучший отступ ${approx(best)}`} />
      </>}>
      <Slider label={<Inline s="Отступ $s$" />} value={s} min={0} max={9.5} step={0.5} onChange={setS} show={num} />
      <Slider label="Доля знающих цену" value={share} min={0} max={0.5} step={0.05} onChange={(v) => setShare(+v.toFixed(2))} show={num} />
    </SimFrame>
  )
}
