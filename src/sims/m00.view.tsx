import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'series' | 'area'>('series')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'series', t: 'Ряд' }, { v: 'area', t: 'Площадь' }]} />
      </div>
      {mode === 'series' ? <Series /> : <Area />}
    </>
  )
}

function Series() {
  const [q, setQ] = useState(0.8)
  const sim = useSim<{ mean: number; reach: number[] }>('m00/series', { q })
  const mean = 1 / (1 - q)
  const spec = useMemo<PlotSpec>(() => ({
    x: [0.25, 20.75], y: [0, 1], xTicks: [1, 5, 10, 15, 20], yTicks: [0, 0.5, 1],
    draw: ({ bar, line, dot, color }) => {
      sim.data?.reach.slice(0, 20).forEach((r, k) => bar(k + 1, r, 1, color('exp')))
      const pts = Array.from({ length: 20 }, (_, k): [number, number] => [k + 1, q ** k])
      line(pts, color('theory'), 2.5)
      pts.forEach(([x, y]) => dot(x, y, color('theory')))
    },
    tip: (x) => {
      const k = Math.min(20, Math.max(1, Math.round(x)))
      return { x: k, y: q ** (k - 1), text: `Попытка ${k}: теория ${(q ** (k - 1)).toFixed(3)}${sim.data ? `, опыт ${sim.data.reach[k - 1].toFixed(3)}` : ''}` }
    },
  }), [q, sim.data])
  return (
    <SimFrame sim={sim} theory={mean} exp={sim.data?.mean ?? null} what="Среднее число попыток"
      lead="Пробуем, пока не получится. Каждая попытка неудачна с вероятностью $q$. Сколько попыток уйдёт в среднем?"
      axis="Доля серий, в которых дошло до этой попытки" xAxis="Номер попытки"
      note="До попытки $k + 1$ доходит доля $q^k$. Сложи все столбики и получишь среднее число попыток: $1 + q + q^2 + \dots = \dfrac{1}{1 - q}$."
      plot={<Plot spec={spec} label={`Высота столбиков убывает: каждый составляет ${num(q)} от предыдущего. Среднее по теории ${approx(mean)}${sim.data ? `, в опыте ${approx(sim.data.mean)}` : ''}`} />}>
      <Slider label={<Inline s="Вероятность неудачи $q$" />} value={q} min={0.1} max={0.95} step={0.05} onChange={setQ} show={num} />
    </SimFrame>
  )
}

function Area() {
  const [n, setN] = useState(2), [b, setB] = useState(2)
  const sim = useSim<{ area: number; share: number; pts: [number, number, boolean][] }>('m00/area', { n, b })
  const top = b ** n, exact = b ** (n + 1) / (n + 1)
  const spec = useMemo<PlotSpec>(() => ({
    x: [0, b], y: [0, top], xTicks: [0, b / 2, b], yTicks: [0, top / 2, top],
    fmtY: (v) => approx(v, 3),
    draw: ({ g, X, Y, line, color }) => {
      for (const [x, y, ok] of sim.data?.pts ?? []) {
        g.globalAlpha = ok ? 0.9 : 0.4
        g.fillStyle = ok ? color('exp') : color('axis')
        g.beginPath(); g.arc(X(x), Y(y), ok ? 2 : 1.5, 0, 7); g.fill()
      }
      g.globalAlpha = 1
      line(Array.from({ length: 101 }, (_, i): [number, number] => [(b * i) / 100, ((b * i) / 100) ** n]), color('theory'), 2.5)
    },
    tip: (x) => { const c = Math.min(b, Math.max(0, x)); return { x: c, y: c ** n, text: `x = ${c.toFixed(2)}, высота ${(c ** n).toFixed(3)}` } },
  }), [n, b, top, sim.data])
  return (
    <SimFrame sim={sim} theory={exact} exp={sim.data?.area ?? null} what="Площадь под графиком"
      lead="Бросаем случайные точки в прямоугольник и считаем, какая доля попала под график $x^n$."
      axis="Высота графика" xAxis="x"
      note={`Площадь прямоугольника $${num(b)} \\cdot ${approx(top, 6)} = ${approx(b * top, 6)}$. Умножь её на долю попаданий${sim.data ? ` $${approx(sim.data.share)}$` : ''} и получишь интеграл. На рисунке первые 2500 точек.`}
      plot={<Plot spec={spec} label={`Площадь под графиком от 0 до ${num(b)}: по теории ${approx(exact)}${sim.data ? `, в опыте ${approx(sim.data.area)}` : ''}`} />}>
      <Slider label={<Inline s="Степень $n$" />} value={n} min={1} max={5} step={1} onChange={setN} />
      <Slider label={<Inline s="Правый конец $b$" />} value={b} min={0.5} max={3} step={0.5} onChange={setB} show={num} />
    </SimFrame>
  )
}
