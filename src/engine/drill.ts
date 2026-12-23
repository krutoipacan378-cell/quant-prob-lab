// Счёт в уме: примеры на скорость и тест на 80 вопросов. Все числа считаются в целых, без ошибок округления.
// Каждый вид примеров решает заново verify/drill.py: после правки запусти npm run verify.

export type Rnd = () => number
export type Op = 'a' | 's' | 'm' | 'd' | 'p'
export const OPS: { v: Op; t: string }[] = [
  { v: 'a', t: 'Сложение' }, { v: 's', t: 'Вычитание' }, { v: 'm', t: 'Умножение' }, { v: 'd', t: 'Деление' }, { v: 'p', t: 'Проценты' },
]
export type Setup = { mode: 'sprint' | 'test'; sec: number; ops: Op[]; hard: boolean }
export const DEFAULT: Setup = { mode: 'sprint', sec: 120, ops: ['a', 's', 'm', 'd'], hard: false }
export const TIMES = [60, 120, 300]
export const TEST = { count: 80, sec: 480 }

/** Рекорды сравниваются только при одинаковых настройках, поэтому настройки и есть ключ. */
export const keyOf = (s: Setup) => (s.mode === 'test' ? 't80' : `s${s.sec}-${OPS.filter((o) => s.ops.includes(o.v)).map((o) => o.v).join('')}-${s.hard ? 'h' : 'n'}`)
export function setupOf(key: string): Setup | null {
  if (key === 't80') return { ...DEFAULT, mode: 'test' }
  const m = /^s(\d+)-(a?s?m?d?p?)-([hn])$/.exec(key)
  return m && m[2] && TIMES.includes(+m[1]) ? { mode: 'sprint', sec: +m[1], ops: [...m[2]] as Op[], hard: m[3] === 'h' } : null
}

/** show: обычная строка или $формула$. Ответ и варианты записаны так же. */
export type Question = { show: string; answer: string; options?: string[] }

type Q = [n: number, d: number]
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a))
const q = (n: number, d = 1): Q => { const g = gcd(n, d) || 1; return [n / g, d / g] }
const eq = (a: Q, b: Q) => a[0] * b[1] === b[0] * a[1]
const mul = (a: Q, b: Q) => q(a[0] * b[0], a[1] * b[1])
const add = (a: Q, b: Q, k = 1) => q(a[0] * b[1] + k * b[0] * a[1], a[1] * b[1])

/** Знаков после точки у дроби; null, если десятичная запись бесконечна. */
function places(d: number): number | null {
  for (let k = 0, p = 1; k <= 6; k++, p *= 10) if (p % d === 0) return k
  return null
}
export function dec([n, d]: Q): string {
  const k = places(d)
  if (k === null) throw new Error(`${n}/${d} не десятичная`)
  const s = String(Math.abs(n) * (10 ** k / d)).padStart(k + 1, '0')
  return (n < 0 ? '−' : '') + (k ? `${s.slice(0, -k)}.${s.slice(-k)}` : s)
}
const frac = ([n, d]: Q) => (d === 1 ? String(n) : `\\dfrac{${n}}{${d}}`)

const int = (r: Rnd, a: number, b: number) => a + Math.floor(r() * (b - a + 1))
const pick = <T>(r: Rnd, a: readonly T[]) => a[Math.floor(r() * a.length)]
function shuffle<T>(r: Rnd, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = int(r, 0, i); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// ---------- на скорость ----------
const PCT = [5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90]
export function sprint(s: Setup, r: Rnd): Question {
  const op = pick(r, s.ops), h = s.hard
  if (op === 'a' || op === 's') {
    const [a, b] = h ? [int(r, 100, 999), int(r, 100, 999)] : [int(r, 2, 100), int(r, 2, 100)]
    return op === 'a' ? { show: `${a} + ${b}`, answer: String(a + b) } : { show: `${a + b} − ${a}`, answer: String(b) }
  }
  if (op === 'm' || op === 'd') {
    const [a, b] = h ? [int(r, 11, 99), int(r, 11, 99)] : [int(r, 2, 12), int(r, 2, 100)]
    if (op === 'd') return { show: `${a * b} ÷ ${a}`, answer: String(b) }
    return { show: r() < 0.5 ? `${a} × ${b}` : `${b} × ${a}`, answer: String(a * b) }
  }
  // в обычном режиме ответ всегда целый, в сложном бывает половина
  const pc = h ? int(r, 2, 98) : pick(r, PCT), unit = h ? 50 : 100 / gcd(pc, 100)
  const n = unit * (h ? int(r, 1, 19) : int(r, Math.ceil(20 / unit), Math.floor(400 / unit)))
  return { show: `${pc}% от ${n}`, answer: dec(q(pc * n, 100)) }
}

/** Набранное совпало с ответом. Запятая и точка равны, лишние нули не мешают. */
export function hit(input: string, answer: string): boolean {
  const t = input.trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(t) && Number(t) === Number(answer)
}

// ---------- 80 вопросов ----------
/** Три неверных варианта, похожих на верный: соседний десяток, та же последняя цифра, сдвиг запятой. */
function around(r: Rnd, v: Q, shift: boolean): Q[] {
  const k = places(v[1])!, u: Q = q(1, 10 ** k)
  const near = shuffle(r, [10, -10, 20, -20, 1, -1, 2, -2, 100, -100].filter((c) => Math.abs(c) < 100 || v[0] / v[1] > (300 * u[0]) / u[1]).map((c) => add(v, mul(u, [c, 1]))))
  const list = shift ? [r() < 0.5 ? mul(v, [10, 1]) : mul(v, [1, 10]), ...near] : near
  return list
}
function options(r: Rnd, v: Q, pool: Q[], text: (x: Q) => string): string[] {
  const out = [v]
  for (const x of pool) if (out.length < 4 && x[0] > 0 && !out.some((y) => eq(x, y))) out.push(x)
  // у маленьких ответов соседей снизу не хватает: добираем вверх
  for (let i = 1; out.length < 4; i++) { const x = add(v, q(i, v[1])); if (!out.some((y) => eq(x, y))) out.push(x) }
  return shuffle(r, out).map(text)
}
const decimal = (r: Rnd, show: string, v: Q, shift = false): Question => ({ show, answer: dec(v), options: options(r, v, around(r, v, shift), dec) })

type Kind = (r: Rnd, late: boolean) => Question
const KINDS: Record<string, Kind> = {
  whole(r, late) {
    const a = int(r, late ? 120 : 23, late ? 980 : 290), b = int(r, 17, late ? 890 : 99)
    return r() < 0.5 ? decimal(r, `${a} + ${b}`, [a + b, 1]) : decimal(r, `${a + b} − ${b}`, [a, 1])
  },
  point(r, late) {
    const a = q(int(r, 11, 199), 10), b = q(int(r, 11, late ? 999 : 199), late ? 100 : 10), s = add(a, b)
    return r() < 0.5 ? decimal(r, `${dec(a)} + ${dec(b)}`, s) : decimal(r, `${dec(s)} − ${dec(b)}`, a)
  },
  times(r, late) {
    const a = late ? int(r, 12, 48) : int(r, 3, 12), b = int(r, 12, 99)
    return decimal(r, `${a} × ${b}`, [a * b, 1])
  },
  pointTimes(r) {
    const a = q(int(r, 2, 95), pick(r, [10, 100])), b = int(r, 2, 48) * 10
    return decimal(r, `${dec(a)} × ${b}`, mul(a, [b, 1]), true)
  },
  divide(r, late) {
    if (!late) { const a = int(r, 3, 12), b = int(r, 12, 99); return decimal(r, `${a * b} ÷ ${a}`, [b, 1]) }
    const d = pick(r, [4, 5, 8, 20, 25]), a = int(r, 11, 399)
    return decimal(r, `${a} ÷ ${d}`, q(a, d), true)
  },
  missing(r) {
    const x = int(r, 6, 99), a = int(r, 3, 12), b = int(r, 13, 149)
    const show = pick(r, [`? × ${a} = ${x * a}`, `? + ${b} = ${x + b}`, `? − ${b} = ${x}`, `? ÷ ${a} = ${x}`])
    return decimal(r, show, [show.includes('−') ? x + b : show.includes('÷') ? x * a : x, 1])
  },
  percent(r, late) {
    const pc = late ? int(r, 3, 96) : pick(r, PCT), n = int(r, 2, late ? 24 : 40) * (late ? 50 : 20)
    return decimal(r, `${pc}% от ${n}`, q(pc * n, 100), true)
  },
  fraction(r, late) {
    const d1 = int(r, 2, late ? 12 : 6), d2 = int(r, 2, late ? 12 : 6), one = (d: number): Q => { let n = int(r, 1, d - 1); while (gcd(n, d) > 1) n = int(r, 1, d - 1); return [n, d] }
    let a = one(d1), b = one(d2)
    const op = pick(r, ['+', '−', '\\cdot', '\\div'])
    if (op === '−') { if (eq(a, b)) return KINDS.fraction(r, late); if (a[0] * b[1] < b[0] * a[1]) [a, b] = [b, a] }
    const v = op === '+' ? add(a, b) : op === '−' ? add(a, b, -1) : op === '\\div' ? q(a[0] * b[1], a[1] * b[0]) : mul(a, b)
    // «числитель с числителем, знаменатель со знаменателем» и промахи на единицу
    const naive: Q[] = op === '+' ? [q(a[0] + b[0], a[1] + b[1])] : op === '−' && a[1] !== b[1] ? [q(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))] : op === '\\div' ? [mul(a, b)] : [q(a[0] * b[1], a[1] * b[0])]
    const near = shuffle(r, [q(v[0] + 1, v[1]), q(v[0] - 1, v[1]), q(v[0], v[1] + 1), q(v[0] + 1, v[1] + 1), q(v[1], v[0])])
    const text = (x: Q) => `$${frac(x)}$`
    const sign = op === '−' ? '-' : op
    return { show: `$${frac(a)} ${sign} ${frac(b)}$`, answer: text(v), options: options(r, v, [...naive, ...near], text) }
  },
}
export const KIND_NAMES = Object.keys(KINDS)

/** Вопрос номер i из 80: сначала попроще, после половины числа крупнее. Виды идут вперемешку, но поровну. */
export function testQuestion(i: number, r: Rnd, order: string[]): Question {
  return KINDS[order[i]](r, i >= TEST.count / 2)
}
export function testOrder(r: Rnd): string[] {
  const out: string[] = []
  while (out.length < TEST.count) out.push(...shuffle(r, [...KIND_NAMES]))
  return out.slice(0, TEST.count)
}
