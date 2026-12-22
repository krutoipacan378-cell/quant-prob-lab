// Canvas-график на токенах дизайн-системы: оси, сетка, перерисовка при смене темы и размера, подпись под курсором.
import { useEffect, useRef } from 'react'

type Color = 'theory' | 'exp' | '3' | '4' | 'grid' | 'axis' | 'surface'
export type Pen = {
  g: CanvasRenderingContext2D
  color: (name: Color) => string
  X: (x: number) => number; Y: (y: number) => number
  x0: number; x1: number; y0: number; y1: number // края поля в пикселях
  line: (pts: [number, number][], c: string, width: number) => void
  bar: (x: number, y: number, width: number, c: string) => void
  dot: (x: number, y: number, c: string, r?: number) => void
}
export type PlotSpec = {
  /** Одинаковый масштаб осей: поле квадратное. */
  square?: boolean
  x: [number, number]; y: [number, number]
  xTicks: number[]; yTicks: number[]
  fmtX?: (v: number) => string; fmtY?: (v: number) => string
  draw: (p: Pen) => void
  /** Что показать под курсором: x в единицах графика. */
  tip?: (x: number) => { x: number; y?: number; text: string } | null
}

export const num = (v: number) => String(+v.toFixed(3))

export function Plot({ spec, label }: { spec: PlotSpec; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), tip = useRef<HTMLDivElement>(null)
  const hover = useRef<number | null>(null), cur = useRef(spec)
  cur.current = spec

  const paint = () => {
    const c = canvas.current
    if (!c || !c.clientWidth) return
    const s = cur.current, g = c.getContext('2d')!, css = getComputedStyle(document.documentElement)
    const color: Pen['color'] = (n) => css.getPropertyValue(n === 'surface' ? '--surface' : `--chart-${n}`).trim()
    const r = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight
    const W = Math.round(w * r), H = Math.round(h * r)
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h)
    g.font = '13px "Golos Text Variable", sans-serif'
    const fx = s.fmtX ?? num, fy = s.fmtY ?? num
    const x0 = Math.ceil(Math.max(...s.yTicks.map((t) => g.measureText(fy(t)).width))) + 10, x1 = w - 10, y1 = 10, y0 = h - 24
    const X = (v: number) => x0 + ((v - s.x[0]) / (s.x[1] - s.x[0])) * (x1 - x0)
    const Y = (v: number) => y0 - ((v - s.y[0]) / (s.y[1] - s.y[0])) * (y0 - y1)
    g.lineWidth = 1; g.strokeStyle = color('grid'); g.fillStyle = color('axis'); g.textBaseline = 'middle'; g.textAlign = 'right'
    for (const t of s.yTicks) { const y = Math.round(Y(t)) + 0.5; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.fillText(fy(t), x0 - 8, y) }
    g.textBaseline = 'alphabetic'; g.textAlign = 'center'
    for (const t of s.xTicks) g.fillText(fx(t), Math.min(w - 1 - g.measureText(fx(t)).width / 2, X(t)), h - 5)
    s.draw({
      g, color, X, Y, x0, x1, y0, y1,
      line: (pts, col, width) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.strokeStyle = col; g.lineWidth = width; g.lineJoin = 'round'; g.stroke() },
      bar: (a, b, width, col) => {
        const px = Math.min(24, ((x1 - x0) / (s.x[1] - s.x[0])) * width - 2), top = Y(b), hh = Y(s.y[0]) - top
        if (hh < 0.5) return
        g.fillStyle = col; g.beginPath(); g.roundRect(X(a) - px / 2, top, px, hh, [Math.min(4, hh), Math.min(4, hh), 0, 0]); g.fill()
      },
      dot: (a, b, col, rad = 4) => { g.beginPath(); g.arc(X(a), Y(b), rad, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = color('surface'); g.stroke() },
    })
    const el = tip.current!, t = hover.current === null ? null : s.tip?.(s.x[0] + ((hover.current - x0) / (x1 - x0)) * (s.x[1] - s.x[0]))
    el.hidden = !t
    if (t?.y !== undefined) { g.beginPath(); g.arc(X(t.x), Y(t.y), 7, 0, 7); g.lineWidth = 2; g.strokeStyle = css.getPropertyValue('--text'); g.stroke() }
    if (t) { el.textContent = t.text; el.style.transform = `translate(${Math.min(Math.max(X(t.x) - el.offsetWidth / 2, 0), w - el.offsetWidth)}px, calc(-100% - 2px))` }
  }
  useEffect(paint)
  useEffect(() => {
    const ro = new ResizeObserver(paint)
    ro.observe(canvas.current!)
    addEventListener('themechange', paint); document.fonts.ready.then(paint)
    return () => { ro.disconnect(); removeEventListener('themechange', paint) }
  }, [])
  const at = (e: React.PointerEvent) => { hover.current = e.nativeEvent.offsetX; paint() }
  return (
    <div className="sim__plot" data-square={spec.square}>
      <canvas ref={canvas} role="img" aria-label={label} onPointerMove={at} onPointerDown={at} onPointerLeave={() => { hover.current = null; paint() }} />
      <div className="sim__tip" ref={tip} hidden />
    </div>
  )
}
