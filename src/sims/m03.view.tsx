import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'album' | 'reroll'>('album')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'album', t: 'Наклейки' }, { v: 'reroll', t: 'Переброс' }]} />
      </div>
      {mode === 'album' ? <Album /> : <Reroll />}
    </>
  )
}

const BARS = 20
function Album() {
  const [n, setN] = useState(6)
  const mean = useMemo(() => Array.from({ length: n }, (_, i) => n / (i + 1)).reduce((a, b) => a + b, 0), [n])
  const w = Math.ceil((mean + 3.5 * n - n + 1) / BARS), max = n - 1 + w * BARS // столбик собирает w соседних значений
  const sim = useSim<{ mean: number; share: number[] }>('m03/album', { n, max })
  const spec = useMemo<PlotSpec>(() => {
    const bins = (f: (t: number) => number) => Array.from({ length: BARS }, (_, i) => { let s = 0; for (let t = n + i * w; t < n + (i + 1) * w; t++) s += f(t); return s })
    // p[k]: вероятность, что собрано k видов; набор закрыт на пачке t
    const done = [0]
    let p = [1, ...new Array<number>(n).fill(0)]
    for (let t = 1; t <= max; t++) {
      const q = p.map((v, k) => (v * k + (k ? p[k - 1] * (n - k + 1) : 0)) / n)
      done.push(q[n] - p[n]); p = q
    }
    const theory = bins((t) => done[t]), exp = sim.data && bins((t) => sim.data!.share[t]), top = Math.ceil(Math.max(...theory) * 22) / 20
    const at = (i: number) => n + i * w + (w - 1) / 2
    return {
      x: [n - w / 2 - 0.5, max + 0.5], y: [0, top], yTicks: [0, top / 2, top],
      xTicks: [0, 5, 10, 15].map((i) => n + i * w), fmtY: (v) => num(v),
      draw: ({ X, line, bar, dot, color, g, y0, y1 }) => {
        exp?.forEach((v, i) => bar(at(i), v, w, color('exp')))
        const pts = theory.map((v, i): [number, number] => [at(i), v])
        line(pts, color('theory'), 2.5)
        pts.forEach(([x, y]) => dot(x, y, color('theory'), 3.5))
        g.setLineDash([5, 5]); g.beginPath(); g.moveTo(X(mean), y0); g.lineTo(X(mean), y1); g.strokeStyle = color('axis'); g.lineWidth = 1.5; g.stroke(); g.setLineDash([])
        g.textAlign = 'left'; g.fillStyle = color('axis'); g.fillText('среднее', X(mean) + 6, y1 + 10)
      },
      tip: (x) => {
        const i = Math.min(BARS - 1, Math.max(0, Math.floor((x - n + 0.5) / w))), a = n + i * w, b = a + w - 1
        return { x: at(i), y: theory[i], text: `Пачек ${a === b ? a : `${a}–${b}`}: теория ${theory[i].toFixed(3)}${exp ? `, опыт ${exp[i].toFixed(3)}` : ''}` }
      },
    }
  }, [n, w, max, mean, sim.data])
  return (
    <SimFrame sim={sim} theory={mean} exp={sim.data?.mean ?? null} what="Среднее число пачек"
      lead="В каждой пачке случайная наклейка. Сколько пачек уйдёт на полный набор?"
      axis="Доля коллекционеров" xAxis={`Пачек понадобилось${w > 1 ? `, в столбике по ${w}` : ''}`}
      note={`Последнюю наклейку ждут в среднем $${n}$ пачек, это самый долгий этап. Он и тянет хвост вправо.`}
      plot={<Plot spec={spec} label={`Видов ${n}. Среднее число пачек: по теории ${approx(mean)}${sim.data ? `, в опыте ${approx(sim.data.mean)}` : ''}`} />}>
      <Slider label={<Inline s="Видов наклеек $n$" />} value={n} min={2} max={20} step={1} onChange={setN} />
    </SimFrame>
  )
}

/** Средний выигрыш при пороге t: числа от t забираем, вместо остальных в среднем 3.5. */
const value = (t: number) => ((t + 6) * (7 - t) / 2 + (t - 1) * 3.5) / 6
function Reroll() {
  const [t, setT] = useState(3)
  const sim = useSim<{ mean: number }>('m03/reroll', { t })
  const theory = value(t)
  const spec = useMemo<PlotSpec>(() => ({
    x: [0.6, 7.4], y: [3, 4.6], xTicks: [1, 2, 3, 4, 5, 6, 7], yTicks: [3, 3.5, 4, 4.5], fmtX: (v) => (v === 7 ? 'никогда' : String(v)),
    draw: ({ line, dot, color }) => {
      const pts = [1, 2, 3, 4, 5, 6, 7].map((k): [number, number] => [k, value(k)])
      line(pts, color('theory'), 2.5)
      pts.forEach(([x, y]) => dot(x, y, color('theory'), x === t ? 9 : 4))
      if (sim.data) dot(t, Math.min(4.6, Math.max(3, sim.data.mean)), color('exp'), 5)
    },
    tip: (x) => { const k = Math.min(7, Math.max(1, Math.round(x))); return { x: k, y: value(k), text: `${k === 7 ? 'Никогда не забирать сразу' : `Порог ${k}`}: в среднем ${value(k).toFixed(3)}` } },
  }), [t, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.mean ?? null} what="Средний выигрыш"
      lead="Бросаешь кубик и забираешь выпавшее число или один раз перебрасываешь. С какого числа забирать?"
      axis="Средний выигрыш" xAxis="Забираю, если выпало не меньше"
      note="Переброс стоит в среднем $3.5$. Подбери порог, при котором выигрыш больше всего, и объясни себе, почему он такой."
      plot={<Plot spec={spec} label={`Порог ${t}: средний выигрыш по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.mean)}` : ''}`} />}>
      <Slider label="Забираю, если не меньше" value={t} min={1} max={7} step={1} onChange={setT} show={(v) => (v === 7 ? 'никогда' : String(v))} />
    </SimFrame>
  )
}
