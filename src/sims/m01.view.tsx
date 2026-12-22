import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Slider } from '../ui/kit.tsx'
import { Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { useSim } from './useSim.ts'

const SHOW = 6 // шесть своих шляп и больше почти не бывает

/** Вероятность, что среди m человек никто не взял свою шляпу: 1 − 1/1! + 1/2! − … */
function none(m: number) {
  let s = 0, t = 1
  for (let k = 0; k <= m; k++) { s += t; t *= -1 / (k + 1) }
  return s
}
const fact = (k: number): number => (k < 2 ? 1 : k * fact(k - 1))

export default function Sim() {
  const [n, setN] = useState(8)
  const sim = useSim<{ share: number[] }>('m01/hats', { n })
  const last = Math.min(n, SHOW), theory = none(n)
  const spec = useMemo<PlotSpec>(() => {
    const p = Array.from({ length: last + 1 }, (_, k) => none(n - k) / fact(k))
    return {
      x: [-0.6, last + 0.6], y: [0, 0.6], xTicks: p.map((_, k) => k), yTicks: [0, 0.2, 0.4, 0.6],
      draw: ({ bar, dot, color }) => {
        p.forEach((_, k) => bar(k, sim.data?.share[k] ?? 0, 0.8, color('exp')))
        p.forEach((v, k) => dot(k, v, color('theory'), 5))
      },
      tip: (x) => {
        const k = Math.min(last, Math.max(0, Math.round(x)))
        return { x: k, y: p[k], text: `Своих шляп ${k}: теория ${p[k].toFixed(3)}${sim.data ? `, опыт ${sim.data.share[k].toFixed(3)}` : ''}` }
      },
    }
  }, [n, last, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.share[0] ?? null} what="Вероятность, что никто не взял свою"
      lead="Гости сдали шляпы, а уходя разобрали их наугад. Как часто никому не достаётся своя?"
      axis="Доля вечеров" xAxis="Сколько гостей взяли свою шляпу"
      note="Это доля беспорядков $\dfrac{D_n}{n!}$. Она почти сразу становится равна $\dfrac{1}{e} \approx 0.3679$ и от числа гостей больше не зависит."
      plot={<Plot spec={spec} label={`Гостей ${n}. Никто не взял свою шляпу: по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.share[0])}` : ''}`} />}>
      <Slider label={<Inline s="Гостей $n$" />} value={n} min={2} max={20} step={1} onChange={setN} />
    </SimFrame>
  )
}
