// Поля модулей: картинка каждого модуля это настоящая симуляция его математики.
// Решённая задача добавляет прогонов, и форма проступает из шума, как в законе больших чисел.
// Координаты: центр (0, 0), по вертикали от -1 (низ) до 1 (верх), по горизонтали от -L до R.

type Rand = () => number
export type Pen = {
  /** Точка с весом. */
  dot: (x: number, y: number, w?: number) => void
  line: (x0: number, y0: number, x1: number, y1: number, w?: number) => void
  /** Край поля слева и справа: широкие картинки дотягиваются до него. */
  L: number; R: number
  /** Рисовать тёплым цветом. */
  warm: (on: boolean) => void
}
type Field = { count: number; item: (i: number, r: Rand, p: Pen) => void }

export function mulberry(a: number): Rand {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const normal = (r: Rand) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())
const curve = (p: Pen, n: number, f: (t: number) => [number, number], w = 1) => {
  let [a, b] = f(0)
  for (let k = 1; k <= n; k++) { const [x, y] = f(k / n); p.line(a, b, x, y, w); a = x; b = y }
}

/** 0. Геометрический ряд: каждый квадрат в q раз меньше прошлого и чуть повёрнут. */
const series: Field = {
  count: 90,
  item(i, _r, p) {
    const s = 1.32 * 0.952 ** i, a = i * 0.085, q = [0, 1, 2, 3].map((k) => [s * Math.cos(a + (k * Math.PI) / 2), s * Math.sin(a + (k * Math.PI) / 2)])
    q.forEach(([x, y], k) => { const [u, v] = q[(k + 1) % 4]; p.line(x, y, u, v, 0.35 + 0.65 * 0.97 ** i) })
  },
}

/** 1. Случайные пути по решётке 18 на 18. Больше всего путей проходит через середину. */
const lattice: Field = {
  count: 1100,
  item(_i, r, p) {
    const N = 18, h = 1.84 / N, j = (r() - 0.5) * 0.014
    let a = N, b = N, x = -0.92 + j, y = -0.92 - j
    while (a + b > 0) {
      const right = r() < a / (a + b), u = right ? x + h : x, v = right ? y : y + h
      p.line(x, y, u, v); x = u; y = v
      if (right) a--; else b--
    }
  },
}

/** 2. Точки падают наугад, яркость равна числу событий, в которые точка попала. */
const events: Field = {
  count: 150000,
  item(_i, r, p) {
    const x = r() * 2 - 1, y = r() * 2 - 1
    let m = 0
    for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k * 2 * Math.PI) / 3; if (Math.hypot(x - 0.4 * Math.cos(a), y - 0.4 * Math.sin(a) + 0.08) < 0.56) m++ }
    if (m) p.dot(x, y, [0, 0.35, 1.3, 3.6][m])
  },
}

/** 3. Среднее по первым n броскам: сначала мечется, потом садится на матожидание. */
const averages: Field = {
  count: 520,
  item(_i, r, p) {
    let sum = 0, px = 0, py = 0
    const N = 900, W = p.L + p.R
    for (let n = 1; n <= N; n++) {
      sum += Math.floor(r() * 6) - 2.5
      const x = -p.L + (W * Math.log(n)) / Math.log(N), y = (sum / n) * 0.37
      if (n > 1 && n % Math.max(1, Math.floor(n / 45)) === 0) { p.line(px, py, x, y); px = x; py = y } else if (n === 1) { px = x; py = y }
    }
  },
}

/** 4. Поток Пуассона: дуга соединяет соседние события, её размах это экспоненциальная пауза. */
const gaps: Field = {
  count: 900,
  item(i, r, p) {
    const d = Math.min(-Math.log(1 - r()) * 0.34, 1.9), c = -p.L + r() * (p.L + p.R), up = i % 2 ? 1 : -1
    curve(p, 40, (t) => [c - (d / 2) * Math.cos(Math.PI * t), up * (d / 2) * Math.sin(Math.PI * t)])
  },
}

/** 5. Две величины с корреляцией 0.86. */
const cloud: Field = {
  count: 130000,
  item(_i, r, p) {
    const a = normal(r), b = 0.86 * a + Math.sqrt(1 - 0.86 ** 2) * normal(r)
    p.dot(a * 0.31, b * 0.31)
  },
}

/** 6. Блуждания из одной точки: разброс растёт как корень из времени. */
const walks: Field = {
  count: 700,
  item(_i, r, p) {
    const N = 260, W = p.L + p.R
    let y = 0
    for (let k = 0; k < N; k++) { const v = y + (r() < 0.5 ? 1 : -1) * 0.023; p.line(-p.L + (W * k) / N, y, -p.L + (W * (k + 1)) / N, v); y = v }
  },
}

/** 7. Плотность среднего n экспоненциальных величин: кривая сужается и становится симметричной. */
const limits: Field = {
  count: 64,
  item(i, _r, p) {
    const n = 1 + i * 0.9
    let lg = 0 // ln Г(n) по Стирлингу с поправкой
    lg = (n - 0.5) * Math.log(n) - n + 0.919 + 1 / (12 * n)
    const f = (t: number) => (t <= 0 ? 0 : Math.exp(n * Math.log(n) + (n - 1) * Math.log(t) - n * t - lg))
    curve(p, 260, (s) => { const t = s * 3.6; return [(t - 1) * 0.86, -0.88 + 0.585 * f(t)] }, 0.8)
  },
}

/** 8. Доверительные интервалы 95%: тёплые промахнулись мимо правды. */
const intervals: Field = {
  count: 76,
  item(i, r, p) {
    const y = 0.94 - (((i * 29) % 76) * 1.88) / 75, m = normal(r) * 0.2, w = 0.2 * 1.96 * (0.86 + 0.28 * r())
    p.warm(Math.abs(m) > w)
    for (let k = 0; k < 3; k++) p.line(m - w, y + (k - 1) * 0.002, m + w, y + (k - 1) * 0.002, 0.7)
    for (let k = 0; k < 60; k++) p.dot(m + (r() - 0.5) * 0.016, y + (r() - 0.5) * 0.016, 0.9)
    p.warm(false)
    p.line(0, y - 0.013, 0, y + 0.013, 0.6)
  },
}

/** 9. Камень, ножницы, бумага: доли стратегий вечно кружат вокруг равновесия. */
const orbits: Field = {
  count: 46,
  item(i, _r, p) {
    const e = 0.012 + (0.32 * (i + 0.3)) / 46
    let x = [1 - 2 * e, e, e]
    const at = (v: number[]): [number, number] => [(v[1] - v[2]) * 1.04, v[0] * 1.8 - 0.86]
    let [a, b] = at(x)
    const speed = (v: number[]) => v.map((q, k) => q * (v[(k + 2) % 3] - v[(k + 1) % 3]))
    for (let k = 0; k < 900; k++) {
      const h = 0.035, s1 = speed(x), mid = x.map((q, j) => q + (h / 2) * s1[j]), s2 = speed(mid)
      x = x.map((q, j) => q + h * s2[j])
      const [u, v] = at(x)
      p.line(a, b, u, v, Math.min(1, Math.hypot(u - a, v - b) * 40)); a = u; b = v
    }
  },
}

/** 10. Поверхность волатильности: страйк, срок и улыбка. */
const surface: Field = {
  count: 72,
  item(i, _r, p) {
    const z = (k: number, t: number) => (0.72 * k * k - 0.26 * k) / Math.sqrt(0.22 + 1.6 * t) + 0.18 * t
    const at = (k: number, t: number): [number, number] => [k * 0.66 + (t - 0.5) * 0.66, -0.62 + t * 0.62 - k * 0.2 + z(k, t) * 0.52]
    const u = Math.floor(i / 2) / 35
    if (i % 2) curve(p, 70, (s) => at(s * 2 - 1, u)); else curve(p, 70, (s) => at(u * 2 - 1, s))
  },
}

/** 11. Счёт в уме: спираль Улама. Числа идут по спирали от центра, простые яркие и выстраиваются по диагоналям. */
const SIDE = 73, PRIME = (() => {
  const s = new Uint8Array(SIDE * SIDE + 1).fill(1); s[0] = s[1] = 0
  for (let i = 2; i * i < s.length; i++) if (s[i]) for (let k = i * i; k < s.length; k += i) s[k] = 0
  return s
})()
const ulam: Field = {
  count: SIDE * SIDE,
  item(i, _r, p) {
    const n = i + 1, k = Math.ceil((Math.sqrt(n) - 1) / 2), t = 2 * k, m = (t + 1) ** 2 - n, e = Math.max(1, t)
    const side = Math.floor(m / e), d = m % e // от правого нижнего угла витка по часовой стрелке
    const [x, y] = k === 0 ? [0, 0] : side === 0 ? [k - d, -k] : side === 1 ? [-k, -k + d] : side === 2 ? [-k + d, k] : [k, k - d]
    const u = 2 / SIDE, a = x * u, b = y * u
    if (!PRIME[n]) return p.dot(a, b, 0.5)
    for (let j = -2; j <= 2; j++) p.line(a - 0.3 * u, b + 0.15 * j * u, a + 0.3 * u, b + 0.15 * j * u, 1)
  },
}
/** Номер картинки, сколько на ней чисел всего и сколько видно до первого примера. */
export const DRILL = { n: 11, count: SIDE * SIDE, start: 1500 }

/** 12. Интервью: игла Бюффона. Иглы длиной с промежуток падают на линии, пересечения горят тёплым. По их доле считается число пи. */
const STRIPS = 8, GAP = 2 / STRIPS, needle = (r: Rand) => { const y = r() * 2 - 1, a = r() * Math.PI, h = (GAP / 2) * Math.sin(a); return { y, a, h, line: Math.floor((y + h + 1) / GAP), hit: Math.floor((y + h + 1) / GAP) !== Math.floor((y - h + 1) / GAP) } }
const buffon: Field = {
  count: 1500,
  item(i, r, p) {
    if (i <= STRIPS) { const y = i * GAP - 1; return p.line(-p.L, y, p.R, y, 0.42) }
    const { y, a, h, line, hit } = needle(r), x = -p.L + r() * (p.L + p.R), w = (GAP / 2) * Math.cos(a)
    p.line(x - w, y - h, x + w, y + h, hit ? 1 : 0.55)
    if (!hit) return
    const at = line * GAP - 1, u = x + (w * (at - y)) / h
    p.warm(true); for (let k = 0; k < 90; k++) { const t = r() * 2 * Math.PI, d = 0.012 * Math.sqrt(r()); p.dot(u + d * Math.cos(t), at + d * Math.sin(t), 1.6) } p.warm(false)
  },
}
export const INTERVIEW = { n: 12, lines: STRIPS + 1, start: 240, step: 20, count: 1500 }
/** Те же иглы, что на картинке: сколько пересекли линию. */
export function crossings(needles: number): number {
  let n = 0
  for (let k = 0; k < needles; k++) if (needle(mulberry(seedOf(INTERVIEW.n, k + INTERVIEW.lines))).hit) n++
  return n
}

const FIELDS: Field[] = [series, lattice, events, averages, gaps, cloud, walks, limits, intervals, orbits, surface, ulam, buffon]
const seedOf = (n: number, i: number) => n * 7919 + i * 104729 + 17

/** Что считают прогоны модуля, для подписи. */
export const UNIT = ['Квадратов', 'Путей', 'Точек', 'Серий бросков', 'Пауз', 'Точек', 'Блужданий', 'Кривых', 'Интервалов', 'Партий', 'Линий', 'Чисел', 'Игл'] as const
// Линий мало: добавляем их вразброс, чтобы форма была видна с самого начала. Число взаимно просто с количеством.
const SPREAD: Record<number, number> = { 0: 37, 7: 25, 9: 17, 10: 29 }
/** Картинке нужен квадрат. Остальные тянутся во всю ширину. */
export const FIELDS_SQUARE = [true, true, true, false, false, true, false, true, true, true, true, true, false]
/** Какая доля прогонов уже набрана. У неготового модуля картинка полная, просто приглушена. */
export const share = (solved: number, total: number) => (total ? solved / total : 1)
export const runsOf = (n: number, s: number) => { const least = SPREAD[n] ? 0.2 : 0.07; return Math.max(1, Math.round(FIELDS[n].count * (least + (1 - least) * s))) }

// ---------- отрисовка ----------
type RGB = [number, number, number]
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const ramp = (stops: [number, RGB][]) => Array.from({ length: 256 }, (_, i) => {
  const t = i / 255, k = Math.max(1, stops.findIndex(([s]) => s >= t)), [a, ca] = stops[k - 1], [b, cb] = stops[k]
  return mix(ca, cb, (t - a) / (b - a))
})
const COLD = ramp([[0, [30, 48, 110]], [0.35, [58, 98, 226]], [0.7, [138, 180, 255]], [1, [255, 255, 255]]])
const WARM = ramp([[0, [96, 34, 14]], [0.35, [226, 84, 34]], [0.7, [255, 168, 104]], [1, [255, 246, 236]]])

export type Layer = { w: number; h: number; cold: Float32Array; warm: Float32Array }
export type View = { w: number; h: number; /** центр в долях ширины и высоты */ cx: number; cy: number; /** половина высоты картинки в пикселях */ unit: number }

export const layer = (w: number, h: number): Layer => ({ w, h, cold: new Float32Array(w * h), warm: new Float32Array(w * h) })

/** Прогоны с номерами [from, to) накапливаются в слое. У каждого номера свой генератор: картинка всегда одна и та же. */
export function run(out: Layer, n: number, v: View, from: number, to: number, hot = false) {
  const { w, h } = out, f = FIELDS[n], ox = v.cx * v.w, oy = v.cy * v.h, u = v.unit
  let buf = hot ? out.warm : out.cold
  const splat = (px: number, py: number, wt: number) => {
    const x = Math.floor(px), y = Math.floor(py)
    if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return
    const a = px - x, b = py - y, k = y * w + x
    buf[k] += wt * (1 - a) * (1 - b); buf[k + 1] += wt * a * (1 - b); buf[k + w] += wt * (1 - a) * b; buf[k + w + 1] += wt * a * b
  }
  const pen: Pen = {
    L: ox / u, R: (v.w - ox) / u,
    warm: (on) => { buf = on || hot ? out.warm : out.cold },
    dot: (x, y, wt = 1) => splat(ox + x * u - 0.5, oy - y * u - 0.5, wt),
    line: (x0, y0, x1, y1, wt = 1) => {
      const a = ox + x0 * u - 0.5, b = oy - y0 * u - 0.5, dx = (x1 - x0) * u, dy = (y0 - y1) * u, s = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
      const len = Math.hypot(dx, dy) / s
      for (let k = 0; k < s; k++) splat(a + (dx * k) / s, b + (dy * k) / s, wt * len)
    },
  }
  for (let k = from; k < to; k++) { const i = SPREAD[n] ? (k * SPREAD[n]) % f.count : k; f.item(i, mulberry(seedOf(n, i)), pen) }
}

/** Яркость, при которой точка становится белой. Растёт вместе с числом прогонов, но медленнее. */
export function exposure(l: Layer): number {
  const s: number[] = []
  for (let i = 0; i < l.cold.length; i += 7) { const c = l.cold[i] + l.warm[i]; if (c > 0.02) s.push(c) }
  if (!s.length) return 1
  s.sort((a, b) => a - b)
  return Math.max(0.9, s[Math.floor(s.length * 0.985)])
}

/** heat: доля тёплого цвета у свежих прогонов, 1 сразу после ответа, потом остывает. */
export function paint(g: CanvasRenderingContext2D, l: Layer, top: number, allWarm = false, heat = 1) {
  const img = g.createImageData(l.w, l.h), d = img.data
  for (let i = 0; i < l.cold.length; i++) {
    const c = l.cold[i], q = l.warm[i], s = c + q
    if (s < 0.004) continue
    const t = Math.min(1, (s / top) ** 0.62), k = Math.round(t * 255), mw = allWarm ? 1 : (q / s) * heat
    const a = COLD[k], b = WARM[k], o = i * 4
    d[o] = a[0] + (b[0] - a[0]) * mw; d[o + 1] = a[1] + (b[1] - a[1]) * mw; d[o + 2] = a[2] + (b[2] - a[2]) * mw
    d[o + 3] = Math.min(255, 700 * t)
  }
  g.putImageData(img, 0, 0)
}
