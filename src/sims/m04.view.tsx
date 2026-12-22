import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'binom' | 'stick'>('binom')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'binom', t: 'Три распределения' }, { v: 'stick', t: 'Палка' }]} />
      </div>
      {mode === 'binom' ? <Binom /> : <Stick />}
    </>
  )
}

/** Вероятности k = 0…n по соседней: так нет огромных факториалов. */
function chain(from: number, n: number, next: (k: number) => number) {
  const out = [from]
  for (let k = 1; k <= n; k++) out.push(out[k - 1] * next(k))
  return out
}

function Binom() {
  const [n, setN] = useState(20), [p, setP] = useState(0.2)
  const sim = useSim<{ mean: number; share: number[] }>('m04/binom', { n, p })
  const mean = n * p, sd = Math.sqrt(n * p * (1 - p))
  const spec = useMemo<PlotSpec>(() => {
    const exact = chain((1 - p) ** n, n, (k) => ((n - k + 1) / k) * (p / (1 - p)))
    const pois = chain(Math.exp(-mean), n, (k) => mean / k)
    const lo = Math.max(0, Math.floor(mean - 4.5 * sd)), hi = Math.min(n, Math.ceil(Math.max(mean + 4.5 * sd, 4)))
    const ks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
    const top = Math.ceil(Math.max(...exact, ...pois, 1 / (sd * Math.sqrt(2 * Math.PI))) * 22) / 20, step = Math.max(1, Math.ceil((hi - lo) / 6))
    return {
      x: [lo - 0.7, hi + 0.7], y: [0, top], yTicks: [0, top / 2, top], xTicks: ks.filter((k) => (k - lo) % step === 0),
      draw: ({ bar, dot, line, color }) => {
        ks.forEach((k) => bar(k, sim.data?.share[k] ?? 0, 0.85, color('exp')))
        const bell = Array.from({ length: 121 }, (_, i): [number, number] => {
          const x = lo - 0.7 + ((hi - lo + 1.4) * i) / 120
          return [x, Math.exp(-((x - mean) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI))]
        })
        line(bell, color('3'), 2)
        line(ks.map((k) => [k, pois[k]]), color('4'), 2)
        ks.forEach((k) => dot(k, exact[k], color('theory'), 4))
      },
      tip: (x) => {
        const k = Math.min(hi, Math.max(lo, Math.round(x)))
        return { x: k, y: exact[k], text: `Успехов ${k}: теория ${exact[k].toFixed(3)}, Пуассон ${pois[k].toFixed(3)}${sim.data ? `, опыт ${sim.data.share[k].toFixed(3)}` : ''}` }
      },
    }
  }, [n, p, mean, sd, sim.data])
  return (
    <SimFrame sim={sim} theory={mean} exp={sim.data?.mean ?? null} what="Среднее число успехов"
      lead="Делаем $n$ попыток с шансом $p$. Когда Пуассон и нормальное хорошо заменяют биномиальное?"
      axis="Доля серий, по горизонтали число успехов" xAxis=""
      note="Пуассон хорош, когда $p$ мало. Нормальное хорошо, когда и $np$, и $n(1 - p)$ не меньше 10. Сдвинь ползунки и найди место, где не подходит ни одно."
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />биномиальное</span>
          <span><i className="spot" style={{ background: 'var(--chart-4)' }} />Пуассон</span>
          <span><i className="spot" style={{ background: 'var(--chart-3)' }} />нормальное</span>
        </div>
        <Plot spec={spec} label={`${n} попыток, шанс ${num(p)}. Среднее число успехов: по теории ${approx(mean)}${sim.data ? `, в опыте ${approx(sim.data.mean)}` : ''}`} />
      </>}>
      <Slider label={<Inline s="Попыток $n$" />} value={n} min={5} max={100} step={5} onChange={setN} />
      <Slider label={<Inline s="Шанс успеха $p$" />} value={p} min={0.02} max={0.98} step={0.02} onChange={setP} show={num} />
    </SimFrame>
  )
}

function Stick() {
  const sim = useSim<{ share: number; pts: [number, number, boolean][] }>('m04/stick', NONE)
  const spec = useMemo<PlotSpec>(() => ({
    x: [0, 1], y: [0, 1], xTicks: [0, 0.5, 1], yTicks: [0, 0.5, 1],
    draw: ({ g, X, Y, line, color }) => {
      for (const [x, y, ok] of sim.data?.pts ?? []) {
        g.globalAlpha = ok ? 0.9 : 0.4
        g.fillStyle = color(ok ? 'exp' : 'axis')
        g.beginPath(); g.arc(X(x), Y(y), ok ? 2 : 1.5, 0, 7); g.fill()
      }
      g.globalAlpha = 1
      line([[0, 0.5], [0.5, 0.5], [0.5, 1], [0, 0.5]], color('theory'), 2.5)
      line([[0.5, 0], [0.5, 0.5], [1, 0.5], [0.5, 0]], color('theory'), 2.5)
    },
  }), [sim.data])
  return (
    <SimFrame sim={sim} theory={0.25} exp={sim.data?.share ?? null} what="Вероятность треугольника"
      lead="Ломаем палку в двух случайных местах. Как часто из трёх кусков складывается треугольник?"
      axis="Второй разлом" xAxis="Первый разлом"
      note="Каждая точка это одна палка. Треугольник складывается, когда любой кусок короче половины. Подходящие точки заполняют два треугольника площадью $\dfrac{1}{8}$ каждый. На рисунке первые 2500 палок."
      plot={<Plot spec={spec} label={`Подходящие палки лежат в двух треугольниках внутри квадрата. Доля по теории 0.25${sim.data ? `, в опыте ${approx(sim.data.share)}` : ''}`} />}>
      {null}
    </SimFrame>
  )
}
const NONE = {}
