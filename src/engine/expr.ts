// Разбор математических выражений: то, что печатает ученик, и ответы из файлов с задачами.
// Считает точно в дробях, пока это возможно, и параллельно в обычных числах.

export type Q = { n: bigint; d: bigint }
export type Val = { x: number; q?: Q }

export type Node =
  | { t: 'num'; raw: string; dec: boolean }
  | { t: 'const'; name: 'pi' | 'e' }
  | { t: 'var'; name: string }
  | { t: 'neg'; a: Node }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Node; b: Node }
  | { t: 'fact'; a: Node }
  | { t: 'pct'; a: Node }
  | { t: 'call'; f: FnName; args: Node[] }

const FN_ARITY = {
  sqrt: 1, exp: 1, ln: 1, log2: 1, abs: 1,
  C: 2, A: 2, max: 2, min: 2,
} as const
export type FnName = keyof typeof FN_ARITY

export class ExprError extends Error {}
const fail = (m: string): never => { throw new ExprError(m) }

// ---------- точные дроби ----------
const babs = (a: bigint) => (a < 0n ? -a : a)
const gcd = (a: bigint, b: bigint): bigint => { while (b) [a, b] = [b, a % b]; return a }
export function mkQ(n: bigint, d: bigint = 1n): Q {
  if (d === 0n) return fail('Деление на ноль')
  if (d < 0n) { n = -n; d = -d }
  const g = gcd(babs(n), d) || 1n
  return { n: n / g, d: d / g }
}
const bits = (a: bigint) => babs(a).toString(2).length
export function qToNumber(q: Q): number {
  const a = Number(q.n), b = Number(q.d)
  if (Number.isFinite(a) && Number.isFinite(b)) return a / b
  const s = BigInt(Math.max(0, Math.max(bits(q.n), bits(q.d)) - 1000))
  return Number(q.n >> s) / Number(q.d >> s)
}
const ofQ = (q: Q): Val => ({ x: qToNumber(q), q })
const isInt = (v: Val) => v.q !== undefined && v.q.d === 1n

// ---------- лексер ----------
type Tok =
  | { k: 'num'; raw: string; dec: boolean; sp: boolean }
  | { k: 'id'; v: string; sp: boolean }
  | { k: 'op'; v: string; sp: boolean }

// русская раскладка: буквы, которые выглядят как латинские
const CYR: Record<string, string> = { С: 'C', с: 'c', А: 'A', а: 'a', е: 'e', Е: 'e', р: 'p', Р: 'P', х: 'x', Х: 'x', о: 'o' }

function normalize(s: string): string {
  return s
    .replace(/[СсАаеЕрРхХо]/g, (c) => CYR[c] ?? c)
    .replace(/\\left|\\right|\\,|\\;|\\!|\\ |\$/g, ' ')
    .replace(/\{,\}/g, '.')
    .replace(/\\(?:d|t)?frac/g, '\\frac')
    .replace(/\\d?binom/g, '\\binom')
    .replace(/\\(?:cdot|times)/g, '*')
    .replace(/[×·∙⋅]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/²/g, '^2').replace(/³/g, '^3')
    .replace(/\\%/g, '%')
    .replace(/\\?π|\\pi(?![a-z])/g, ' pi ')
    .replace(/√/g, 'sqrt')
    .replace(/\\(sqrt|exp|ln|log|max|min)/g, '$1')
    .replace(/\*\*/g, '^')
    .replace(/[\u00a0\u202f\u2009]/g, ' ')
}

const WORDS = ['sqrt', 'log2', 'exp', 'log', 'abs', 'max', 'min', 'ln', 'pi', 'C', 'A', 'P', 'e']

function lex(src: string, vars: string[]): Tok[] {
  const s = normalize(src)
  const out: Tok[] = []
  const names = [...vars, ...WORDS].sort((a, b) => b.length - a.length)
  const stack: boolean[] = [] // true: мы внутри скобок функции с двумя аргументами, запятая делит аргументы
  let i = 0
  while (i < s.length) {
    const sp = i > 0 && s[i - 1] === ' '
    const c = s[i]
    if (c === ' ' || c === '\n' || c === '\t') { i++; continue }
    const inArgs = stack.length > 0 && stack[stack.length - 1]
    const rest = s.slice(i)
    const numRe = inArgs ? /^(?:\d+(?:\.\d+)?|\.\d+)/ : /^(?:\d{1,3}(?: \d{3})+(?!\d)(?:[.,]\d+)?|\d+(?:[.,]\d+)?|\.\d+)/
    const m = numRe.exec(rest)
    if (m) {
      let raw = m[0].replace(/ /g, '').replace(',', '.')
      i += m[0].length
      const exp = /^e(\d{1,2})(?!\d)/.exec(s.slice(i)) // 1e6; запись 2e-1 остаётся разностью с числом e
      if (exp && +exp[1] <= 15) {
        const [a, b = ''] = raw.split('.'), k = +exp[1]
        raw = b.length <= k ? a + b.padEnd(k, '0') : `${a}${b.slice(0, k)}.${b.slice(k)}`
        i += exp[0].length
      }
      out.push({ k: 'num', raw: raw.startsWith('.') ? '0' + raw : raw, dec: raw.includes('.'), sp })
      continue
    }
    if (rest.startsWith('\\frac') || rest.startsWith('\\binom')) {
      const v = rest.startsWith('\\frac') ? '\\frac' : '\\binom'
      out.push({ k: 'id', v, sp }); i += v.length; continue
    }
    if (/[a-zA-Z]/.test(c)) {
      const name = names.find((n) => rest.startsWith(n))
      if (!name) return fail(`Не понимаю «${/^[a-zA-Z]+/.exec(rest)![0]}»`)
      out.push({ k: 'id', v: name, sp }); i += name.length; continue
    }
    if ('+-*/^!%(){},;[]'.includes(c)) {
      if (c === '(' || c === '{' || c === '[') {
        const prev = out[out.length - 1]
        stack.push(prev?.k === 'id' && ['C', 'A', 'P', 'max', 'min'].includes(prev.v) && !vars.includes(prev.v))
      }
      if (c === ')' || c === '}' || c === ']') stack.pop()
      out.push({ k: 'op', v: c === '[' ? '(' : c === ']' ? ')' : c, sp }); i++; continue
    }
    return fail(`Не понимаю символ «${c}»`)
  }
  return out
}

// ---------- парсер ----------
export function parse(src: string, vars: string[] = []): Node {
  const toks = lex(src, vars)
  if (!toks.length) return fail('Пустой ответ')
  let p = 0
  const peek = () => toks[p] as Tok | undefined
  const isOp = (v: string) => { const t = peek(); return t?.k === 'op' && t.v === v }
  const eat = (v: string, msg: string) => { if (!isOp(v)) fail(msg); p++ }

  const group = (): Node => { // {…} у \frac, \sqrt, \binom
    eat('{', 'После команды нужны фигурные скобки')
    const a = sum(); eat('}', 'Не закрыта фигурная скобка'); return a
  }
  function sum(): Node {
    let a = product()
    while (isOp('+') || isOp('-')) { const op = (toks[p++] as { v: '+' | '-' }).v; a = { t: 'bin', op, a, b: product() } }
    return a
  }
  function product(): Node {
    let a = unary()
    for (;;) {
      if (isOp('*') || isOp('/')) { const op = (toks[p++] as { v: '*' | '/' }).v; a = { t: 'bin', op, a, b: unary() }; continue }
      const t = peek()
      const starts = t && (t.k === 'id' || t.k === 'num' || (t.k === 'op' && (t.v === '(' || t.v === '{')))
      if (!starts) return a
      const prev = toks[p - 1]
      if (t.k === 'num') fail(prev.k === 'num' ? 'Между числами нет знака действия' : 'Перед числом нет знака действия')
      a = { t: 'bin', op: '*', a, b: power() }
    }
  }
  function unary(): Node {
    if (isOp('-')) { p++; return { t: 'neg', a: unary() } }
    if (isOp('+')) { p++; return unary() }
    return power()
  }
  function power(): Node {
    const a = postfix()
    if (isOp('^')) { p++; return { t: 'bin', op: '^', a, b: unary() } }
    return a
  }
  function postfix(): Node {
    let a = primary()
    while (isOp('!') || isOp('%')) { a = isOp('!') ? { t: 'fact', a } : { t: 'pct', a }; p++ }
    return a
  }
  function primary(): Node {
    const t = peek()
    if (!t) return fail('Выражение обрывается')
    p++
    if (t.k === 'num') return { t: 'num', raw: t.raw, dec: t.dec }
    if (t.k === 'op') {
      if (t.v === '(' || t.v === '{') {
        const close = t.v === '(' ? ')' : '}'
        const a = sum(); eat(close, 'Не закрыта скобка'); return a
      }
      if (t.v === ')' || t.v === '}') return fail('Лишняя закрывающая скобка')
      return fail(`Лишний знак «${t.v}»`)
    }
    if (t.v === '\\frac') { const a = group(); return { t: 'bin', op: '/', a, b: group() } }
    if (t.v === '\\binom') { const a = group(); return { t: 'call', f: 'C', args: [a, group()] } }
    if (vars.includes(t.v)) return { t: 'var', name: t.v }
    if (t.v === 'pi' || t.v === 'e') return { t: 'const', name: t.v }
    const f = (t.v === 'log' ? 'ln' : t.v === 'P' ? 'A' : t.v) as FnName
    if (FN_ARITY[f] === 2) {
      if (!isOp('(')) fail(`После ${f} нужны скобки: ${f}(5, 2)`)
      p++
      const a = sum()
      if (!isOp(',') && !isOp(';')) fail(`В ${f} нужны два числа через запятую`)
      p++
      const b = sum(); eat(')', 'Не закрыта скобка')
      return { t: 'call', f, args: [a, b] }
    }
    return { t: 'call', f, args: [power()] } // sqrt2, ln(3), sqrt{2}
  }

  const root = sum()
  const left = peek()
  if (left) fail(left.k === 'op' && (left.v === ')' || left.v === '}') ? 'Лишняя закрывающая скобка' : 'Лишние символы в конце')
  return root
}

// ---------- вычисление ----------
function factQ(n: bigint): Q {
  if (n < 0n) return fail('Факториал отрицательного числа не определён')
  if (n > 2000n) return fail('Слишком большой факториал')
  let r = 1n
  for (let i = 2n; i <= n; i++) r *= i
  return { n: r, d: 1n }
}
function combQ(n: bigint, k: bigint, ordered: boolean): Q {
  if (n < 0n || k < 0n) return fail('В C(n, k) нужны неотрицательные числа')
  if (k > n) return { n: 0n, d: 1n }
  if (n > 5000n) return fail('Слишком большие числа')
  if (!ordered && k > n - k) k = n - k
  let r = 1n
  for (let i = 0n; i < k; i++) { r *= n - i; if (!ordered) r /= i + 1n }
  return { n: r, d: 1n }
}
function decToQ(raw: string): Q {
  const [a, b = ''] = raw.split('.')
  return mkQ(BigInt(a + b), 10n ** BigInt(b.length))
}

export function evaluate(node: Node, env: Record<string, Val | number | string> = {}): Val {
  const r = ev(node)
  if (!Number.isFinite(r.x)) fail('Значение не определено')
  return r
  function ev(n: Node): Val {
    switch (n.t) {
      case 'num': return ofQ(decToQ(n.raw))
      case 'const': return { x: n.name === 'pi' ? Math.PI : Math.E }
      case 'var': {
        const v = env[n.name]
        if (v === undefined) return fail(`Неизвестная буква «${n.name}»`)
        return typeof v === 'object' ? v : ev(parse(String(v)))
      }
      case 'neg': { const a = ev(n.a); return a.q ? ofQ({ n: -a.q.n, d: a.q.d }) : { x: -a.x } }
      case 'pct': { const a = ev(n.a); return a.q ? ofQ(mkQ(a.q.n, a.q.d * 100n)) : { x: a.x / 100 } }
      case 'fact': { const a = ev(n.a); return isInt(a) ? ofQ(factQ(a.q!.n)) : fail('Факториал бывает только у целых чисел') }
      case 'bin': return bin(n.op, ev(n.a), ev(n.b))
      case 'call': {
        const a = n.args.map(ev)
        switch (n.f) {
          case 'C': case 'A':
            if (!isInt(a[0]) || !isInt(a[1])) return fail(`В ${n.f}(n, k) нужны целые числа`)
            return ofQ(combQ(a[0].q!.n, a[1].q!.n, n.f === 'A'))
          case 'max': return a[0].x >= a[1].x ? a[0] : a[1]
          case 'min': return a[0].x <= a[1].x ? a[0] : a[1]
          case 'abs': return a[0].x < 0 ? (a[0].q ? ofQ({ n: -a[0].q.n, d: a[0].q.d }) : { x: -a[0].x }) : a[0]
          case 'exp': return a[0].x === 0 ? ofQ(mkQ(1n)) : { x: Math.exp(a[0].x) }
          case 'sqrt': {
            if (a[0].x < 0) return fail('Корень из отрицательного числа')
            const q = a[0].q && rootQ(a[0].q)
            return q ? ofQ(q) : { x: Math.sqrt(a[0].x) }
          }
          case 'ln': case 'log2':
            if (a[0].x <= 0) return fail('Логарифм определён только для положительных чисел')
            if (a[0].x === 1) return ofQ(mkQ(0n))
            return { x: n.f === 'ln' ? Math.log(a[0].x) : Math.log2(a[0].x) }
        }
      }
    }
  }
}
function isqrt(n: bigint): bigint | undefined {
  if (n < 2n) return n
  let x = 1n << BigInt((bits(n) + 1) >> 1)
  for (;;) { const y = (x + n / x) >> 1n; if (y >= x) break; x = y }
  return x * x === n ? x : undefined
}
function rootQ(q: Q): Q | undefined {
  const a = isqrt(q.n), b = isqrt(q.d)
  return a !== undefined && b !== undefined ? { n: a, d: b } : undefined
}
function bin(op: string, a: Val, b: Val): Val {
  const q = a.q && b.q
  switch (op) {
    case '+': return q ? ofQ(mkQ(a.q!.n * b.q!.d + b.q!.n * a.q!.d, a.q!.d * b.q!.d)) : { x: a.x + b.x }
    case '-': return q ? ofQ(mkQ(a.q!.n * b.q!.d - b.q!.n * a.q!.d, a.q!.d * b.q!.d)) : { x: a.x - b.x }
    case '*': return q ? ofQ(mkQ(a.q!.n * b.q!.n, a.q!.d * b.q!.d)) : { x: a.x * b.x }
    case '/':
      if (b.x === 0) return fail('Деление на ноль')
      return q ? ofQ(mkQ(a.q!.n * b.q!.d, a.q!.d * b.q!.n)) : { x: a.x / b.x }
    default: { // ^
      if (a.q && isInt(b)) {
        const k = b.q!.n, m = babs(k)
        if (k < 0n && a.q.n === 0n) return fail('Деление на ноль')
        if (m * BigInt(Math.max(bits(a.q.n), bits(a.q.d))) <= 20000n) {
          const t = { n: a.q.n ** m, d: a.q.d ** m }
          return ofQ(k < 0n ? mkQ(t.d, t.n) : t)
        }
      }
      if (a.q && b.q && b.q.d === 2n && a.x >= 0) {
        const r = rootQ(a.q)
        if (r) return bin('^', ofQ(r), ofQ(mkQ(b.q.n)))
      }
      return { x: Math.pow(a.x, b.x) }
    }
  }
}

export const calc = (src: string, env: Record<string, Val | number | string> = {}): Val =>
  evaluate(parse(src, Object.keys(env)), env)

export const hasDecimal = (n: Node): boolean =>
  n.t === 'num' ? n.dec
    : n.t === 'bin' ? hasDecimal(n.a) || hasDecimal(n.b)
      : n.t === 'call' ? n.args.some(hasDecimal)
        : 'a' in n ? hasDecimal(n.a) : false

// ---------- вывод в TeX ----------
const prec = (n: Node): number => {
  if (n.t === 'bin') return n.op === '+' || n.op === '-' ? 1 : n.op === '*' ? 2 : n.op === '/' ? 5 : 4
  return n.t === 'neg' ? 1 : 5
}
const par = (s: string) => `\\left(${s}\\right)`
const wrap = (n: Node, min: number) => (prec(n) < min ? par(toTeX(n)) : toTeX(n))

export function toTeX(n: Node): string {
  switch (n.t) {
    case 'num': return n.raw
    case 'const': return n.name === 'pi' ? '\\pi' : 'e'
    case 'var': return n.name
    case 'neg': return '-' + wrap(n.a, 2)
    case 'pct': return wrap(n.a, 5) + '\\%'
    case 'fact': return (n.a.t === 'num' && !n.a.dec) || n.a.t === 'var' ? toTeX(n.a) + '!' : par(toTeX(n.a)) + '!'
    case 'call':
      if (n.f === 'C' || n.f === 'A') return `${n.f}_{${toTeX(n.args[0])}}^{${toTeX(n.args[1])}}`
      if (n.f === 'sqrt') return `\\sqrt{${toTeX(n.args[0])}}`
      if (n.f === 'abs') return `\\left|${toTeX(n.args[0])}\\right|`
      if (n.f === 'log2') return `\\log_2 ${par(toTeX(n.args[0]))}`
      return `\\${n.f}${par(n.args.map(toTeX).join(';\\,'))}`
    case 'bin':
      if (n.op === '/') return `\\dfrac{${toTeX(n.a)}}{${toTeX(n.b)}}`
      if (n.op === '^') {
        const simple = n.a.t === 'num' || n.a.t === 'const' || n.a.t === 'var'
        return `${simple ? toTeX(n.a) : par(toTeX(n.a))}^{${toTeX(n.b)}}`
      }
      if (n.op === '*') return `${wrap(n.a, 2)} \\cdot ${wrap(n.b, 2)}`
      return `${toTeX(n.a)} ${n.op} ${wrap(n.b, n.op === '-' ? 2 : n.b.t === 'neg' ? 2 : 1)}`
  }
}

/** Красивый вид числа: целое, дробь или десятичное приближение. */
export function valToTeX(v: Val, digits = 4): string {
  if (v.q) {
    const { n, d } = v.q
    if (d === 1n) return n.toString()
    if (d <= 100000n && babs(n) <= 10000000n) return `${n < 0n ? '-' : ''}\\dfrac{${babs(n)}}{${d}}`
  }
  return approx(v.x, digits)
}
/** Приближение с digits значащими цифрами, без экспоненциальной записи. */
export function approx(x: number, digits = 4): string {
  if (x === 0) return '0'
  const mag = Math.floor(Math.log10(Math.abs(x)))
  return x.toFixed(Math.min(12, Math.max(0, digits - 1 - mag))).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}
