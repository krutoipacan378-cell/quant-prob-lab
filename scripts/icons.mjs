// Делает PNG-иконки из public/icon.svg. Запускать, только если изменился рисунок: node scripts/icons.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
const dir = new URL('../public/', import.meta.url), svg = readFileSync(new URL('icon.svg', dir), 'utf8')
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const browser = await puppeteer.launch({ executablePath: chrome, headless: true }), page = await browser.newPage()
// у маски и у айфона углы режет система: фон на весь квадрат, рисунок в безопасной середине
for (const [name, size, full] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-mask', 512, 0.78], ['icon-apple', 180, 0.86]]) {
  await page.setViewport({ width: size, height: size })
  await page.setContent(`<style>*{margin:0}body{display:grid;place-items:center;height:100vh;${full ? 'background:#080b12' : ''}}svg{width:${(full || 1) * 100}vw}</style>${svg}`)
  writeFileSync(new URL(`${name}.png`, dir), await page.screenshot({ omitBackground: true }))
}
await browser.close()
