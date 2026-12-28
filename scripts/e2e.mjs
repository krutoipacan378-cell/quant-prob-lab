// Сквозная проверка собранного сайта в Chrome: npm run build && npm run e2e
// Другой адрес: node scripts/e2e.mjs https://…  Снимки: design/reviews/shots/app-*.png
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { approx } from '../src/engine/expr.ts'
import { instantiate } from '../src/engine/problem.ts'
import { loadModules } from './load-content.mjs'

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const server = process.argv[2] ? null : await preview({ preview: { port: 5189 } })
const url = process.argv[2] ?? 'http://localhost:5189/'
const shots = fileURLToPath(new URL('../design/reviews/shots/', import.meta.url))
mkdirSync(shots, { recursive: true })
const browser = await puppeteer.launch({ executablePath: chrome, headless: true })
const errors = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const KEY = 'quant-prob-lab'

async function open(w, h, touch = false, offline = false) {
  const ctx = await browser.createBrowserContext()
  const page = await ctx.newPage()
  // сайт целиком качается в кэш только там, где проверяется работа без сети
  if (!offline) await page.evaluateOnNewDocument(() => { delete Navigator.prototype.serviceWorker })
  await page.setViewport({ width: w, height: h, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch })
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('requestfailed', (r) => errors.push(`${r.url()} ${r.failure()?.errorText}`))
  await page.goto(url, { waitUntil: 'networkidle0' })
  return page
}
// на живом сайте модуль догружается по сети
const loaded = (page) => page.waitForFunction(() => !document.querySelector('[aria-busy]') && (!/\/sim$/.test(location.hash) || document.querySelector('.sim')), { timeout: 10000 })
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h }, hash); await wait(350); await loaded(page) }
const text = (page, sel = 'body') => page.$eval(sel, (e) => e.innerText)
const click = async (page, label) => {
  const ok = await page.waitForFunction((t) => { const b = [...document.querySelectorAll('button, a')].find((e) => e.innerText.trim() === t && !e.disabled); b?.click(); return Boolean(b) }, { timeout: 8000 }, label).catch(() => null)
  assert(ok, `нет кнопки «${label}» на ${page.url()}`)
  await wait(150); await loaded(page)
}
const state = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), KEY)
const answer = async (page, v) => { await page.$eval('.answer__input', (e) => e.select()); await page.type('.answer__input', v); await page.keyboard.press('Enter'); await wait(120) }
const noSideScroll = async (page, name) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: страница едет вбок`)
const step = (s) => console.log('✓', s)

const modules = loadModules()

async function main() {
  const page = await open(1280, 900)
  assert.match(await text(page), /Серия начнётся сегодня/); step('первый день')
  await click(page, 'Открыть конспект')
  assert.equal(await page.$$eval('.katex-error', (e) => e.length), 0)
  await click(page, 'Конспект записан, к симуляции')
  assert.match(page.url(), /#\/m\/0\/sim/); step('конспект')


  // практика каждого модуля: 1-я задача чисто, 2-я с ошибкой, 3-я с решением, дальше чисто. Модули идут тремя независимыми учениками
  const play = async (page, lane) => { for (const [n, m] of modules.entries()) {
    if (n % 3 !== lane) continue
    await go(page, `#/m/${n}/practice`)
    const list = m.problems.filter((p) => !p.boss)
    for (const [i, p] of list.entries()) {
      const q = instantiate(p)
      assert.match(await text(page, '.problem__count'), new RegExp(`^${i + 1} из ${list.length}`))
      if (i === 0 && n === 0) {
        await answer(page, '1/'); assert.equal(await page.$eval('.answer', (e) => e.dataset.state), 'unreadable')
        assert.equal(await page.$('.feedback'), null)
      }
      if (i === 1) {
        await answer(page, approx(q.value.x + 12345.678, 9))
        assert.match(await text(page, '.feedback'), /Неверно/)
      }
      if (i === 2) { await click(page, 'Покажи решение'); await click(page, 'Следующая задача'); continue }
      await answer(page, approx(q.value.x, 12))
      assert.match(await text(page, '.feedback'), /Верно/, `${p.id}: верный ответ не принят`)
      if (i === 0) await wait(1900) // следующая задача открывается сама
      else { await page.keyboard.press('Enter'); await wait(120) }
    }
    assert.match(await text(page), /пройдена/)
    await click(page, 'К боссу')
    await answer(page, approx(instantiate(m.problems.find((p) => p.boss)).value.x, 12))
    assert.match(await text(page, '.feedback'), /Верно/); await page.keyboard.press('Enter'); await wait(200)
    assert.match(page.url(), new RegExp(`#/m/${n}/summary`))
    const s = await state(page)
    const qual = (i) => s.solved[list[i].id].quality
    assert.deepEqual([qual(0), qual(1), qual(2), qual(3)], ['clean', 'hinted', 'shown', 'clean'])
    assert.equal(s.srs[list[0].id], undefined); assert(s.srs[list[1].id] && s.srs[list[2].id])
    step(`модуль ${n}: практика, босс, сводка`)
  } }
  await Promise.all([play(page, 0), open(1280, 900).then((p) => play(p, 1)), open(1280, 900).then((p) => play(p, 2))])

  // повторение: сдвигаем срок на сегодня
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); for (const c of Object.values(s.srs)) c.due = '2020-01-01'; localStorage.setItem(k, JSON.stringify(s)) }, KEY)
  await page.reload({ waitUntil: 'networkidle0' })
  const due = Object.keys((await state(page)).srs)
  await go(page, '#/review/go')
  const all = modules.flatMap((m) => m.problems)
  const first = due.sort()[0]
  await answer(page, approx(instantiate(all.find((p) => p.id === first), 1).value.x, 12))
  assert.match(await text(page, '.feedback'), /Верно/)
  await wait(100)
  assert.equal((await state(page)).srs[first].step, 1); step('повторение с новыми числами')

  // экспорт и импорт
  const saved = await state(page)
  const f = join(tmpdir(), 'qpl-progress.json'); writeFileSync(f, JSON.stringify(saved))
  const bad = join(tmpdir(), 'qpl-bad.json'); writeFileSync(bad, '{"a":1}')
  const fresh = await open(1280, 900)
  await go(fresh, '#/progress')
  const input = await fresh.$('input[type=file]')
  await input.uploadFile(bad); await wait(200)
  assert.match(await text(fresh), /Это не файл прогресса/)
  await input.uploadFile(f); await wait(300)
  assert.deepEqual(await state(fresh), saved); step('импорт прогресса')

  // все экраны: телефон и ноутбук, обе темы
  const screens = { today: '#/', modules: '#/modules', review: '#/review', train: '#/train', formulas: '#/formulas', drill: '#/drill', interview: '#/interview', progress: '#/progress', notes: '#/m/0/notes', sim: '#/m/0/sim', problem: '#/m/0/practice/3', boss: '#/m/0/boss', summary: '#/m/0/summary' }
  await Promise.all([[375, 812, true], [1280, 900, false]].flatMap((v) => ['dark', 'light'].map((t) => [...v, t])).map(async ([w, h, touch, theme]) => {
    const pg = await open(w, h, touch)
    await pg.evaluate((k, s) => localStorage.setItem(k, s), KEY, JSON.stringify({ ...saved, settings: { theme } }))
    await pg.reload({ waitUntil: 'networkidle0' })
    for (const [name, hash] of Object.entries(screens)) {
      await go(pg, hash)
      if (name === 'sim') { await click(pg, 'Запустить'); await wait(3000) }
      await noSideScroll(pg, `${name} ${w}`)
      await pg.screenshot({ path: `${shots}app-${name}-${w}-${theme}.png`, fullPage: name !== 'problem' && name !== 'boss' })
    }
    if (touch) { // ввод своей клавиатурой, условие и кнопка на одном экране
      await go(pg, '#/m/0/practice/1')
      for (const k of ['C(', '5', ',', '2', ')', '/', '4']) await pg.tap(`.key[data-v="${k}"]`)
      assert.equal(await pg.$eval('.answer__input', (e) => e.value), 'C(5,2)/4')
      const box = await (await pg.$('.problem__dock button[type=submit]')).boundingBox()
      assert(box.y + box.height <= h, 'кнопка «Проверить» ниже экрана')
      await pg.screenshot({ path: `${shots}app-keys-${w}-${theme}.png` })
    }
  }))
  step('экраны на 375 и 1280 в обеих темах')

}

async function sims() {
  const page = await open(1280, 900)
  for (const n of modules.keys()) {
    await go(page, `#/m/${n}/sim`)
    const tabs = await page.$$eval('.page > div .seg[aria-label="Симуляция"] button', (b) => b.map((x) => x.innerText))
    for (const tab of tabs.length ? tabs : ['']) {
      if (tab) await click(page, tab)
      const measure = async () => {
        await click(page, 'Запустить')
        await page.waitForFunction(() => /10.?000/.test([...document.querySelectorAll('.compare dd')][3].innerText), { timeout: 15000 })
        return page.$$eval('.compare dd', (d) => d.map((x) => +x.innerText))
      }
      const far = ([t, e]) => Math.abs(t - e) >= 0.1 * Math.abs(t)
      // у орлянки допуск равен 3,3 стандартной ошибки: раз на тысячу запусков промах случаен, два подряд уже поломка
      let r = await measure()
      if (far(r)) { console.log(`  повтор: модуль ${n} ${tab}: теория ${r[0]}, опыт ${r[1]}`); await click(page, 'Сбросить'); r = await measure() }
      assert(!far(r), `модуль ${n} ${tab}: теория ${r[0]}, опыт ${r[1]}`)
      assert.equal(await page.$$eval('.katex-error', (k) => k.length), 0)
      await page.screenshot({ path: `${shots}sim-m${n}-${tabs.indexOf(tab)}.png` })
    }
  }
  step('симуляции сходятся с теорией')
}

async function phones() {
  // каждая задача и её решение, конспект и симуляция каждого модуля на телефоне: ничего не вылезает
  const queue = modules.flatMap((m, n) => [320, 375].map((w) => [m, n, w]))
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let job; (job = queue.shift());) {
      const [m, n, w] = job
      const pg = await open(w, 812, true)
      for (const s of ['notes', 'sim', 'summary']) {
        await go(pg, `#/m/${n}/${s}`)
        const tabs = s === 'sim' ? await pg.$$eval('.page > div .seg[aria-label="Симуляция"] button', (b) => b.map((x) => x.innerText)) : []
        for (const [i, tab] of (tabs.length ? tabs : ['']).entries()) {
          if (tab) await click(pg, tab)
          if (s === 'sim') { await click(pg, 'Запустить'); await wait(3000) }
          await noSideScroll(pg, `${m.id} ${s} ${tab} ${w}`)
          assert.equal(await pg.$$eval('.katex-error', (e) => e.length), 0)
          if (s === 'notes' && w === 375) { const wide = await pg.$$eval('.fx [data-overflow="true"]', (d) => d.map((e) => e.closest('.fx').innerText.split('\n')[0])); if (wide.length) console.log(`  шире экрана 375: ${m.id} конспект:`, wide.join('; ')) }
          if (w === 375) await pg.screenshot({ path: `${shots}${m.id}-${s}${i || ''}-375.png`, fullPage: true })
        }
      }
      const list = m.problems.filter((p) => !p.boss)
      for (let i = 0; i <= list.length; i++) {
        await go(pg, i < list.length ? `#/m/${n}/practice/${i + 1}` : `#/m/${n}/boss`)
        await click(pg, 'Покажи решение')
        await noSideScroll(pg, `${m.id} задача ${i + 1} ${w}`)
        const wide = await pg.$$eval('.problem .katex-display', (d) => d.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText.slice(0, 40)))
        if (wide.length) console.log(`  шире экрана ${w}: ${m.id} задача ${i + 1}`)
        assert(await pg.$eval('.problem__scroll', (e) => e.scrollWidth <= e.clientWidth + 1), `${m.id} задача ${i + 1}: решение вылезает на ${w}`)
        if (w === 375) await pg.screenshot({ path: `${shots}${m.id}-p${i + 1}-375.png` })
      }
      await pg.browserContext().close()
    }
  }))
  step('все модули на 320 и 375')

}

async function regressions() {
  // находки ревью этапа 1: не должны вернуться
  for (const [w, h] of [[320, 640], [375, 660], [375, 812]]) {
    const pg = await open(w, h, true)
    await go(pg, '#/m/0/practice/7')
    await pg.$eval('.answer__input', (e) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '0.' + '3'.repeat(90)); e.dispatchEvent(new Event('input', { bubbles: true })) })
    await wait(100)
    await noSideScroll(pg, `длинный ответ ${w}`)
    await click(pg, 'Покажи решение')
    assert(await pg.$eval('.problem__scroll', (e) => e.scrollWidth <= e.clientWidth + 1), `решение вылезает на ${w}`)
    if (w === 375) await pg.screenshot({ path: `${shots}app-solution-${h}.png` })
    for (const x of ['boss', 'practice/8']) {
      await go(pg, `#/m/0/${x}`)
      const fits = await pg.$eval('.problem__scroll', (e) => e.scrollHeight <= e.clientHeight + 4 || e.closest('.problem').dataset.keys === 'closed')
      assert(fits, `${x} ${w}×${h}: условие спрятано за клавиатурой`)
    }
    await go(pg, '#/m/0/summary')
    assert(await pg.$eval('.tabs [aria-current]', (a) => a.getBoundingClientRect().right <= innerWidth + 1), `вкладка «Сводка» не видна на ${w}`)
    await go(pg, '#/m/0/sim')
    assert((await pg.$$eval('input[type=range]', (r) => r.map((x) => x.labels[0]?.innerText ?? ''))).every(Boolean), 'ползунок без имени')
    if (h === 812) assert(await pg.$eval('.sim__buttons', (b) => b.getBoundingClientRect().bottom < document.querySelector('.nav').getBoundingClientRect().top), '«Запустить» под навигацией')
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await click(pg, 'Запустить'); await wait(700)
    assert.notEqual(await pg.$$eval('.compare dd', (d) => d[1].innerText), '—', 'без анимации результат приходит с задержкой')
  }
  const pg = await open(1280, 900)
  await go(pg, '#/m/0/practice/1')
  await answer(pg, '26'); await pg.keyboard.press('Enter'); await wait(100)
  assert.equal((await state(pg)).drafts['m00-p11'].wrongs, 1, 'повтор того же ответа потратил попытку')
  step('находки ревью закрыты')
}

/** Перевести часы так, чтобы на таймере осталось столько секунд: под нагрузкой игра могла идти дольше обычного. */
const leave = (pg, sec) => pg.evaluate((sec) => { const [m, s] = document.querySelector('.timer__n').innerText.split(':'), d = m * 60 + +s - sec, now = Date.now; Date.now = () => now() + d * 1000 }, sec)

async function drill() {
  const jump = (pg, s) => pg.evaluate((s) => { const now = Date.now; Date.now = () => now() + s * 1000 }, s)
  const solve = (s) => String(eval(s.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/(\S+)% от (\S+)/, '$1*$2/100')))
  const shown = (pg) => text(pg, '.drill__expr')
  const sprint = async (pg, touch) => {
    const a = solve(await shown(pg))
    if (touch) for (const c of a) await pg.tap(`.key[data-v="${c}"]`); else await pg.keyboard.type(a)
    await wait(40)
  }
  const laptop = async () => {
    const pg = await open(1280, 900)
    await go(pg, '#/drill/go'); assert.match(pg.url(), /#\/drill$/, 'игра без настройки')
    await click(pg, 'Начать')
    await pg.keyboard.type('x'); assert.equal(await pg.$eval('.drill__input', (e) => e.value), '')
    for (let i = 0; i < 5; i++) await sprint(pg)
    await pg.mouse.click(100, 500); await sprint(pg) // клик мимо поля не теряет цифры
    assert.match(await text(pg, '.drill__score'), /^6/)
    assert.deepEqual((await state(pg)).drills ?? [], [])
    await leave(pg, 9); assert(await pg.waitForSelector('.timer[data-low]', { timeout: 3000 }).catch(() => null), 'последние 10 секунд не отмечены')
    await jump(pg, 10); await wait(400)
    assert.equal(await text(pg, '.result__value'), '6')
    const [d] = (await state(pg)).drills
    assert.deepEqual([d.k, d.s, d.ok, d.bad], ['s120-asmd-n', 6, 6, 0])
    await click(pg, 'Ещё раз'); await sprint(pg); await jump(pg, 130); await wait(400)
    assert.match(await text(pg, '.result__note'), /До рекорда не хватило 5/)
    // выход посреди игры ничего не записывает
    await click(pg, 'Ещё раз'); await sprint(pg)
    await pg.click('.drill__top a'); await wait(500); assert.match(pg.url(), /drill\/go$/, 'выход без вопроса')
    await pg.click('.drill__top a'); await wait(300); assert.match(pg.url(), /#\/drill$/)
    assert.equal((await state(pg)).drills.length, 2); assert.equal(await text(pg, '.result__value'), '6')
    step('счёт на скорость и рекорд')

    // 80 вопросов: клавиши 1–4 и пропуск, итог сходится со счётом
    await click(pg, '80 за 8 минут'); await click(pg, 'Начать')
    for (let i = 0; i < 80; i++) {
      assert.match(await text(pg, '.drill__score'), new RegExp(`^${i + 1}\\s`))
      assert.equal(await pg.$$eval('.choices .btn', (b) => new Set(b.map((x) => x.innerText)).size), 4)
      if (i === 7) { await pg.focus('.choices .btn:nth-child(3)'); await pg.keyboard.press('Enter'); assert.equal(await pg.evaluate(() => document.activeElement.parentElement.className), 'choices'); continue }
      await pg.keyboard.press(String(i % 5))
    }
    await wait(200)
    assert.match(await text(pg), /Все вопросы пройдены/); assert.equal(await pg.$$eval('.katex-error', (e) => e.length), 0)
    const t = (await state(pg)).drills.at(-1)
    assert.deepEqual([t.k, t.ok + t.bad, t.s], ['t80', 64, t.ok - t.bad])
    assert.equal(await text(pg, '.result__value'), String(t.s).replace('-', '−'))
    await pg.reload({ waitUntil: 'networkidle0' }); assert.match(pg.url(), /#\/drill$/)
    assert.equal((await state(pg)).drills.length, 3); step('80 вопросов')
  }
  const phone = async (w, h) => {
    const pg = await open(w, h, true)
    await go(pg, '#/drill'); await noSideScroll(pg, `счёт ${w}`)
    const nav = await pg.$$eval('.nav__link', (a) => a.map((x) => { const r = document.createRange(); r.selectNodeContents(x); const b = r.getBoundingClientRect(); return [b.left, b.right] }))
    assert(nav.every(([l, r], i) => l >= 0 && r <= w && (!i || l - nav[i - 1][1] >= 4)), `пункты навигации слиплись на ${w}`)
    await click(pg, 'Крупные'); await click(pg, 'Проценты'); await click(pg, 'Начать')
    for (let i = 0; i < 25; i++) {
      await noSideScroll(pg, `пример ${w}`)
      assert(await pg.$eval('.drill__expr', (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width <= innerWidth && r.getClientRects().length >= 1 && e.getBoundingClientRect().height < 130 }), `пример не помещается на ${w}: ${await shown(pg)}`)
      await sprint(pg, true)
    }
    assert(await pg.$eval('.keys--num', (e) => e.getBoundingClientRect().bottom <= innerHeight + 1), `клавиши ниже экрана на ${w}×${h}`)
    assert.match(await text(pg, '.drill__score'), /^25/)
    await jump(pg, 130); await wait(400); await noSideScroll(pg, `итог ${w}`)
    await go(pg, '#/drill'); await click(pg, '80 за 8 минут'); await click(pg, 'Начать')
    for (let i = 0; i < 24; i++) {
      await noSideScroll(pg, `вопрос ${w}`)
      assert(await pg.$eval('.drill__dock', (e) => e.getBoundingClientRect().bottom <= innerHeight + 1), `варианты ниже экрана на ${w}×${h}`)
      await wait(210); await (await pg.$$('.choices .btn'))[i % 4].tap(); await wait(30)
    }
    await jump(pg, 500); await wait(400); await noSideScroll(pg, `итог теста ${w}`)
  }
  // планшет и телефон на боку: цифры и варианты есть и помещаются без прокрутки
  const wide = async (w, h) => {
    const pg = await open(w, h, true)
    for (const [mode, sel] of [['На скорость', '.keys--num .key'], ['80 за 8 минут', '.drill__dock .btn']]) {
      await go(pg, '#/drill'); await click(pg, mode); await click(pg, 'Начать')
      if (mode === 'На скорость') await sprint(pg, true)
      assert(await pg.$$eval(sel, (b) => b.length > 4 && b.every((x) => x.offsetHeight >= 44 && x.getBoundingClientRect().bottom <= innerHeight + 1)), `${mode}: кнопки не видны на ${w}×${h}`)
      await noSideScroll(pg, `${mode} ${w}×${h}`)
      await pg.screenshot({ path: `${shots}app-drill-${sel.length}-${w}.png` })
    }
  }
  await Promise.all([laptop(), phone(320, 568), phone(375, 660), wide(568, 320), wide(667, 375), wide(1024, 768)])
  step('счёт на телефоне 320 и 375')
}

async function interview() {
  const jump = (pg, s) => pg.evaluate((s) => { const now = Date.now; Date.now = () => now() + s * 1000 }, s)
  const bank = new Map(modules.flatMap((m) => m.bank).map((q) => [q.id, q]))
  const exact = (x) => approx(instantiate(bank.get(x.id), x.v).value.x, 12)
  const live = async (pg) => (await state(pg)).interview
  const seed = async (pg, s, hash) => { await pg.evaluate((k, s, h) => { localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{"version":1,"solved":{},"srs":{},"drafts":{},"notes":{},"days":{},"settings":{"theme":"dark"}}'), ...s })); history.replaceState(null, '', h) }, KEY, s, hash); await pg.reload({ waitUntil: 'networkidle0' }); await loaded(pg) }
  const laptop = async () => {
    const pg = await open(1280, 900)
    await go(pg, '#/interview/go'); assert.match(pg.url(), /#\/interview$/, 'интервью без настройки')
    assert(await pg.$eval('.drill__start button', (b) => b.disabled), 'можно начать без модулей')
    await click(pg, 'Отметить все'); await click(pg, 'Начать интервью')
    await pg.waitForSelector('.problem__count')
    let l = await live(pg); assert.equal(l.items.length, 5)
    assert.equal(await pg.evaluate(() => /Подсказка|Покажи решение/.test(document.body.innerText)), false, 'на интервью есть подсказки')
    // верно, неверно, пропуск, потом возврат к третьей
    await answer(pg, exact(l.items[0])); assert.equal(await pg.$('.feedback'), null, 'вердикт до конца интервью')
    await answer(pg, '98765.4321'); await answer(pg, ' ')
    assert.match(await text(pg, '.problem__count'), /^4 из 5/)
    await click(pg, 'Предыдущая'); await answer(pg, exact(l.items[2]))
    // перезагрузка: ответы и часы на месте, открыта первая задача без ответа
    await pg.reload({ waitUntil: 'networkidle0' }); await pg.waitForSelector('.problem__count')
    assert.match(await text(pg, '.problem__count'), /^4 из 5/)
    const again = await live(pg); assert.equal(again.until, l.until); assert.equal(again.items[1].input, '98765.4321'); assert(again.items[0].ms > 0)
    await click(pg, 'Список задач'); assert.match(await text(pg), /Без ответа: 2/)
    await pg.click('.problem__top a'); await wait(200); assert.match(await text(pg), /Ответов 3 из 5/)
    await go(pg, '#/'); assert.match(await text(pg), /Интервью идёт[\s\S]*Осталось/); assert(await pg.$('.nav__live'), 'в навигации не видно, что интервью идёт')
    await click(pg, 'Вернуться'); await click(pg, 'Список задач'); await click(pg, 'Закончить интервью')
    assert(await live(pg), 'интервью закончилось с первого нажатия'); await click(pg, 'Точно закончить? Без ответа: 2')
    await pg.waitForSelector('.result__value'); assert.match(pg.url(), /interview\/r\/0$/)
    assert.equal(await text(pg, '.result__value'), '2')
    let s = await state(pg)
    assert.equal(s.interview, null); assert.deepEqual(s.interviews[0].items.map((x) => x.r), ['right', 'wrong', 'right', 'empty', 'empty'])
    assert.deepEqual(Object.keys(s.srs).sort(), l.items.filter((_, i) => [1, 3, 4].includes(i)).map((x) => x.id).sort())
    assert.deepEqual(s.solved, {}); step('интервью: ход, перезагрузка, итог')

    // задача из интервью приходит в повторение с другими числами
    const id = Object.keys(s.srs).sort()[0]
    await seed(pg, { srs: { [id]: { ...s.srs[id], due: '2020-01-01' } } }, '#/review/go'); await pg.waitForSelector('.answer__input')
    await answer(pg, exact({ id, v: 1 })); assert.match(await text(pg, '.feedback'), /Верно/, `${id}: верный ответ не принят в повторении`)

    // время вышло само; без ответов не записывается
    await go(pg, '#/interview'); await click(pg, '10 задач, 45 мин'); await click(pg, 'Отметить все'); await click(pg, 'Начать интервью'); await pg.waitForSelector('.problem__count')
    l = await live(pg); assert.equal(l.items.length, 10); await pg.type('.answer__input', exact(l.items[0]))
    await leave(pg, 50); assert(await pg.waitForSelector('.timer[data-low]', { timeout: 3000 }).catch(() => null), 'последняя минута не отмечена')
    await jump(pg, 60); await pg.waitForSelector('.result__value'); assert.match(await text(pg), /Время вышло/); assert.equal(await text(pg, '.result__value'), '1')
    await go(pg, '#/interview'); await pg.reload({ waitUntil: 'networkidle0' }); await click(pg, 'Начать интервью'); await click(pg, 'Список задач'); await click(pg, 'Закончить интервью'); await click(pg, 'Точно закончить? Без ответа: 5'); await wait(300)
    assert.match(await text(pg), /интервью не записано/); s = await state(pg); assert.equal(s.interviews.length, 2); assert.equal(s.interview, null)
    step('интервью: время вышло, повторение, пустое не пишется')
  }
  // весь банк на телефоне: условие вместе с клавиатурой, разбор каждой задачи с обоими наборами чисел
  const phone = async (w, h, v) => {
    const pg = await open(w, h, true), items = [...bank.keys()].map((id) => ({ id, v, input: '3/7', ms: 65000 }))
    await seed(pg, { interviews: [{ at: '2026-12-20', sec: 1200, used: 900, items: items.map((x) => ({ ...x, r: 'wrong' })) }] }, '#/interview'); await noSideScroll(pg, `интервью ${w}`)
    await go(pg, '#/interview/r/0'); await pg.waitForSelector('.ask')
    await pg.$$eval('.ask', (d) => d.forEach((x) => { x.open = true })); await wait(300)
    assert.equal(await pg.$$eval('.ask', (d) => d.length), bank.size); assert.equal(await pg.$$eval('.katex-error', (e) => e.length), 0)
    await noSideScroll(pg, `разбор ${w}`)
    const wide = await pg.$$eval('.ask', (d) => d.flatMap((x, i) => [...x.querySelectorAll('.katex-display')].some((e) => e.scrollWidth > e.clientWidth + 1) ? [i] : []))
    if (wide.length) console.log(`  шире экрана ${w}: разбор`, wide.map((i) => items[i].id).join(' '))
    const cut = await pg.$$eval('.ask p > .katex, .ask p .katex', (d) => d.filter((e) => !e.closest('.katex-display') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.innerText.slice(0, 30)))
    assert.deepEqual(cut, [], `формула в строке обрезана на ${w}`)
    await seed(pg, { interview: { until: Date.now() + 1e6, sec: 1200, items: items.map((x) => ({ ...x, input: '' })) } }, '#/interview/go'); await pg.waitForSelector('.problem__count')
    for (let i = 0; i < items.length; i++) {
      const bad = await pg.evaluate(() => { const s = document.querySelector('.problem__scroll'), b = document.querySelector('.problem__dock button[type=submit]').getBoundingClientRect(); return document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth + 1 || (innerHeight > 740 && b.bottom > innerHeight + 1) })
      assert(!bad, `${items[i].id} ${w}: условие или кнопка не помещаются`)
      await pg.click('.problem__dock button[type=submit]'); await wait(20)
    }
    await noSideScroll(pg, `список задач ${w}`)
  }
  // телефон на боку и планшет: в практике и на интервью цифры, ответ и кнопка на одном экране
  const wide = async (w, h) => {
    const pg = await open(w, h, true), items = ['m00-b03', 'm04-b05'].map((id) => ({ id, v: 0, input: '', ms: 0 }))
    await seed(pg, { interview: { until: Date.now() + 1e6, sec: 1200, items } }, '#/interview/go')
    for (const hash of ['#/interview/go', '#/m/0/practice/8']) {
      await go(pg, hash); await pg.waitForSelector('.answer__input')
      if (!(await pg.$eval('.key[data-v="7"]', (e) => e.offsetHeight))) await pg.tap('.answer__input')
      await pg.tap('.key[data-v="7"]'); assert.equal(await pg.$eval('.answer__input', (e) => e.value), '7')
      assert(await pg.$$eval('.key, .answer, .problem__dock .btn', (b) => b.every((x) => { const r = x.getBoundingClientRect(); return r.height >= 40 && r.bottom <= innerHeight + 1 && r.top >= 0 && r.right <= innerWidth + 1 })), `${hash}: кнопки не видны на ${w}×${h}`)
      await noSideScroll(pg, `${hash} ${w}×${h}`)
      await pg.screenshot({ path: `${shots}app-wide-${hash.includes('m/0') ? 'practice' : 'interview'}-${w}.png` })
    }
    await click(pg, 'Покажи решение'); await noSideScroll(pg, `решение ${w}×${h}`); await pg.screenshot({ path: `${shots}app-wide-solution-${w}.png` })
  }
  await Promise.all([laptop(), phone(320, 640, 0), phone(375, 812, 1), wide(667, 375), wide(844, 390), wide(932, 430), wide(1024, 768)])
  step('банк интервью на 320 и 375')
}

async function extras() {
  const formulas = async (w, h, touch) => {
    const pg = await open(w, h, touch)
    await go(pg, '#/modules'); await click(pg, 'Все формулы'); await pg.waitForSelector('.sheetf__f')
    const n = await pg.$$eval('.sheetf__f', (f) => f.length)
    assert.equal(n, modules.reduce((a, m) => a + m.notes.sections.flatMap((s) => s.blocks).filter((b) => 'formula' in b).length, 0))
    assert.equal(await pg.$$eval('.katex-error', (e) => e.length), 0); await noSideScroll(pg, `формулы ${w}`)
    await pg.type('.search input', 'Байеса'); await wait(400)
    const few = await pg.$$eval('.sheetf li', (f) => f.length); assert(few > 0 && few < 20, `поиск нашёл ${few}`)
    await pg.type('.search input', 'ъъъ'); await wait(400); assert.match(await text(pg), /Ничего не нашлось/)
  }
  const plan = async () => {
    const pg = await open(375, 812, true)
    assert.match(await text(pg, '.plan'), /0 из 2/)
    await go(pg, '#/m/0/practice/1')
    for (const i of [0, 1, 2]) { await go(pg, `#/m/0/practice/${i + 1}`); await answer(pg, approx(instantiate(modules[0].problems.filter((p) => !p.boss)[i]).value.x, 12)); await wait(200) }
    await go(pg, '#/'); assert.match(await text(pg, '.plan'), /1 из 2/); assert(await pg.$('.plan__item[data-done]'))
    // страница пережила полночь: план и серия нового дня
    await pg.evaluate(() => { const D = Date; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + 864e5])) } }; document.dispatchEvent(new Event('visibilitychange')) })
    await wait(200); assert.match(await text(pg, '.plan'), /0 из 2/); assert.match(await text(pg, '.streak'), /1 день подряд/)
  }
  const offline = async () => {
    const pg = await open(1280, 900, false, true)
    await pg.waitForFunction(() => navigator.serviceWorker.ready.then(() => Boolean(navigator.serviceWorker.controller)), { timeout: 60000 })
    // сеть пропала: страница открывается заново, модуль, который ещё не открывали, на месте
    const back = async () => { const res = await pg.reload({ waitUntil: 'networkidle0' }); assert(res.fromServiceWorker(), 'страница пришла не из кэша') }
    const worker = await pg.browserContext().waitForTarget((t) => t.type() === 'service_worker'), net = await worker.createCDPSession()
    await net.send('Network.enable'); await net.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await pg.setOfflineMode(true)
    await back(); await go(pg, '#/m/6/notes'); await pg.waitForSelector('.fx .katex'); await go(pg, '#/m/6/sim'); await click(pg, 'Запустить'); await wait(1500)
    assert(+(await pg.$$eval('.compare dd', (d) => d[1].innerText)) > 0, 'симуляция без сети не идёт')
    step('работа без интернета')
    if (!server) return
    // новая версия: плашка, обновление по кнопке
    await net.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await pg.setOfflineMode(false)
    const f = fileURLToPath(new URL('../dist/sw.js', import.meta.url)), src = readFileSync(f, 'utf8')
    try {
      await go(pg, '#/'); writeFileSync(f, src.replace(/'qpl-\w+'/, "'qpl-test'"))
      await pg.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update())); await pg.waitForSelector('.toast--act', { timeout: 30000 })
      await Promise.all([pg.waitForNavigation({ timeout: 15000 }), pg.click('.toast--act button')]); await wait(500)
      assert.deepEqual(await pg.evaluate(() => caches.keys()), ['qpl-test']); assert.equal(await pg.$('.toast--act'), null)
    } finally { writeFileSync(f, src) }
    step('обновление версии')
  }
  await Promise.all([formulas(320, 640, true), formulas(1280, 900, false), plan(), offline()])
  step('формулы и план на день')
}

// независимые части идут одновременно
try {
  await Promise.all([main(), sims(), phones(), regressions(), drill(), interview(), extras()])
  assert.deepEqual(errors, []); step('консоль без ошибок')
} finally { await browser.close(); await server?.close() }
process.exit(0)
