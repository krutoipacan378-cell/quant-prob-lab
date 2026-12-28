import { describe, expect, it } from 'vitest'
import { calc, parse, toTeX, valToTeX } from '../src/engine/expr.ts'
import { grade, type Grade } from '../src/engine/grade.ts'
import { fill, instantiate } from '../src/engine/problem.ts'
import type { Problem } from '../src/engine/types.ts'

const P = (answer: string, extra: Partial<Problem> = {}) =>
  instantiate({ id: 'x', title: '', topic: 't', level: 1, text: '', hints: [''], solution: '', answer, ...extra })
const st = (input: string, answer: string, extra?: Partial<Problem>): Grade['status'] => grade(input, P(answer, extra)).status

describe('разбор выражений', () => {
  it.each([
    ['1/6', 1 / 6], ['\\dfrac{1}{6}', 1 / 6], ['\\frac{1}{6}', 1 / 6], ['0,5', 0.5], ['.5', 0.5], ['16,5%', 0.165],
    ['C(5,2)', 10], ['C(5;2)/2^5', 10 / 32], ['С(5, 2)', 10], ['\\binom{5}{2}', 10], ['A(5,2)', 20], ['P(5,2)', 20],
    ['5!', 120], ['3!*2', 12], ['-2^2', -4], ['2^-1', 0.5], ['2^3^2', 512], ['(1-1/2)(1+1/2)', 0.75],
    ['2pi', 2 * Math.PI], ['2π', 2 * Math.PI], ['e^(-2)', Math.exp(-2)], ['e^{-2}', Math.exp(-2)], ['е^-2', Math.exp(-2)],
    ['sqrt(2)', Math.SQRT2], ['√2', Math.SQRT2], ['\\sqrt{2}/2', Math.SQRT2 / 2], ['ln2', Math.LN2], ['ln(2)/2', Math.LN2 / 2],
    ['1 000', 1000], ['10 000,5', 10000.5], ['7:8', 7 / 8], ['2·3', 6], ['2**3', 8], ['1-e^{-1}', 1 - Math.exp(-1)],
    ['9^(1/2)', 3], ['3\\cdot\\dfrac{1}{4}', 0.75], ['[1+2]*3', 9], ['2(3)', 6], ['max(2, 5)', 5], ['8/2*2', 8], ['10-3-2', 5],
  ])('%s', (s, x) => { expect(calc(s).x).toBeCloseTo(x, 12) })

  it.each(['1 2', '1+', '(1+2', '1)', 'абв', '1/0', '(-1)!', '1.5!', 'C(5)', 'C5', '2,3,4', 'sqrt(-1)', 'ln(0)', '5000!', '3^^2', 'e2'])(
    'ошибка: %s', (s) => { expect(() => calc(s)).toThrow() })

  it('считает точно', () => {
    expect(calc('1/3+1/6').q).toEqual({ n: 1n, d: 2n })
    expect(calc('1-(364/365)^23').q).toBeDefined()
    expect(calc('C(100,50)/2^100').q).toBeDefined()
  })
  it('не зависает на огромных степенях', () => {
    const t = Date.now()
    expect(() => calc('9^9^9^9')).toThrow()
    expect(Date.now() - t).toBeLessThan(200)
  })
  it.each([
    ['1/6', '\\dfrac{1}{6}'], ['(1+2)/3', '\\dfrac{1 + 2}{3}'], ['2*(3+4)', '2 \\cdot \\left(3 + 4\\right)'],
    ['(1/2)^3', '\\left(\\dfrac{1}{2}\\right)^{3}'], ['5-(2-1)', '5 - \\left(2 - 1\\right)'], ['C(5,2)', 'C_{5}^{2}'],
  ])('TeX %s', (s, t) => { expect(toTeX(parse(s))).toBe(t) })
  it('TeX сохраняет смысл', () => {
    for (const s of ['1-(2+3)', '-(1+2)', '(1-2)*3', '2^(1+1)', '(2^3)^2', '1/(2/3)', '(-2)^2', '5-(-3)', '(3!)!', '-(2*3)', '2*(-3)', '(1+2)%'])
      expect(calc(toTeX(parse(s))).x, s).toBeCloseTo(calc(s).x, 12)
  })
  it('числа в TeX', () => {
    expect(valToTeX(calc('3/4'))).toBe('\\dfrac{3}{4}')
    expect(valToTeX(calc('-1/2'))).toBe('-\\dfrac{1}{2}')
    expect(valToTeX(calc('e^(-2)'))).toBe('0.1353')
    expect(valToTeX(calc('sqrt(2)*100'))).toBe('141.4')
  })
})

describe('проверка ответа', () => {
  it.each(['1/6', '0.1667', '0.167', '0,1667', '0.166', '0.16666', '16.67%', '16.7%', '\\dfrac{1}{6}', '2/12', '1-5/6', '0.5*0.3333'])(
    '1/6 принимает %s', (s) => { expect(st(s, '1/6')).toBe('right') })
  it.each(['0.17', '0.2', '17%'])('1/6 просит точнее: %s', (s) => { expect(st(s, '1/6')).toBe('coarse') })
  it.each(['0.168', '1/5', '0.165', '6', '0', '0.16777'])('1/6 не принимает %s', (s) => { expect(st(s, '1/6')).toBe('wrong') })

  it('целые и конечные десятичные требуют точности', () => {
    expect(st('40', '40')).toBe('right')
    expect(st('40.0', '40')).toBe('right')
    expect(st('39.9', '40')).toBe('wrong')
    expect(st('41', '40')).toBe('wrong')
    expect(st('0.75', '3/4')).toBe('right')
    expect(st('0.7', '3/4')).toBe('coarse')
    expect(st('0.6', '3/4')).toBe('wrong')
    expect(st('0.749', '3/4')).toBe('wrong')
  })
  it('число с калькулятора', () => {
    expect(st('0.5454545454545454', '6/11')).toBe('right')
    expect(st('0.1353352832', 'e^(-2)')).toBe('right')
  })
  it('иррациональные ответы', () => {
    expect(st('e^(-2)', 'e^(-2)')).toBe('right')
    expect(st('0.135', 'e^(-2)')).toBe('right')
    expect(st('0.14', 'e^(-2)')).toBe('coarse')
    expect(st('1/e^2', 'e^(-2)')).toBe('right')
    expect(st('22/7', 'pi')).toBe('wrong')
  })
  it('типичная ошибка узнаётся и в округлённом виде', () => {
    const p = P('6/11', { wrong: [{ value: '5/11', why: 'второй игрок' }, { value: '1/2', why: 'симметрия' }] })
    expect(grade('0.4545', p)).toMatchObject({ status: 'wrong', why: 'второй игрок', matched: true })
    expect(grade('0.5', p)).toMatchObject({ status: 'wrong', why: 'симметрия' })
  })
  it('три верные цифры засчитываются и без нулей на конце, целый ответ округлять нельзя', () => {
    expect(st('0.65', '0.6501457')).toBe('right'); expect(st('27000', '26967.662')).toBe('right'); expect(st('1550', '1554.26')).toBe('right')
    expect(st('0.7', '0.6539')).toBe('coarse'); expect(st('0.66', '0.6501457')).toBe('wrong'); expect(st('2420', '2418')).toBe('wrong')
  })
  it('общая диагностика вероятностей', () => {
    const p = P('1/6', { prob: true })
    expect(grade('5/6', p)).toMatchObject({ why: expect.stringContaining('противоположного') })
    expect(grade('16.67', p)).toMatchObject({ why: expect.stringContaining('проценты') })
    expect(grade('3', p)).toMatchObject({ why: expect.stringContaining('больше 1') })
  })
  it('ответ-формула', () => {
    const x = { vars: ['p'] }
    expect(st('p(1-p)', 'p-p^2', x)).toBe('right')
    expect(st('p^2', 'p-p^2', x)).toBe('wrong')
    expect(st('n', 'p', x)).toBe('unreadable')
  })
  it('диапазон Ферми', () => {
    expect(st('5000', '5000', { range: ['1000', '10000'] })).toBe('right')
    expect(st('50', '5000', { range: ['1000', '10000'] })).toBe('wrong')
  })
  it('пусто и мусор', () => {
    expect(st(' ', '1')).toBe('empty')
    expect(st('1/', '1')).toBe('unreadable')
  })
})

it('подстановка чисел', () => {
  expect(fill('{{n}} и {{=n/4}} и {{~1/n}}', { n: 3 })).toBe('3 и \\dfrac{3}{4} и 0.3333')
  expect(fill('{{a|раз|раза|раз}}, {{b|раз|раза|раз}}, {{c|раз|раза|раз}}, {{d|раз|раза|раз}}', { a: 1, b: 3, c: 12, d: 5 })).toBe('1\u00a0раз, 3\u00a0раза, 12\u00a0раз, 5\u00a0раз')
})

it('форма слова после посчитанного числа', () => {
  expect(fill('{{=2^k|раз|раза|раз}} и {{=k!|сигма|сигмы|сигм}}', { k: 3 })).toBe('8\u00a0раз и 6\u00a0сигм')
  expect(() => fill('{{~k|раз|раза|раз}}', { k: 3 })).toThrow()
})

it('запись с порядком: 1e6, а 2e и 2e-1 по-прежнему про число e', () => {
  expect(calc('1e6').x).toBe(1_000_000)
  expect(calc('1.5e3').x).toBe(1500)
  expect(calc('1.2345e2').x).toBeCloseTo(123.45, 12)
  expect(calc('2e').x).toBeCloseTo(2 * Math.E, 12)
  expect(calc('2e-1').x).toBeCloseTo(2 * Math.E - 1, 12)
})
