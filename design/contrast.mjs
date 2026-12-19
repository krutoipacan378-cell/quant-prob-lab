// Считает контраст пар из tokens.css по WCAG 2.1. Запуск: node design/contrast.mjs
import fs from 'node:fs';
const css = fs.readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const block = (start) => {
  const i = css.indexOf('{', css.indexOf(start));
  const out = {};
  for (const m of css.slice(i, css.indexOf('\n}', i)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)) out[m[1]] = m[2];
  return out;
};
const themes = { dark: block('/* Тёмная: школьная'), light: block('/* Светлая: тетрадь') };
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// [передний план, фон, минимум]
const pairs = [
  ...['bg', 'surface', 'raised', 'raised-hover', 'sunken'].map((b) => ['text', b, 4.5]),
  ...['bg', 'surface', 'raised', 'sunken'].map((b) => ['text-2', b, 4.5]),
  ...['bg', 'surface', 'sunken', 'raised'].map((b) => ['text-3', b, 4.5]),
  ...['bg', 'surface', 'sunken', 'accent-soft'].map((b) => ['accent', b, 4.5]),
  ['on-accent', 'accent', 4.5], ['on-accent', 'accent-hover', 4.5], ['text', 'accent-soft', 4.5],
  ...['correct', 'wrong', 'warn'].flatMap((c) => [[c, 'surface', 4.5], [c, `${c}-soft`, 4.5], ['text', `${c}-soft`, 4.5]]),
  ...['wrong', 'warn', 'correct'].map((c) => [c, 'bg', 4.5]),
  ['line-strong', 'surface', 3], ['line-strong', 'sunken', 3], ['line-strong', 'bg', 3], ['focus', 'bg', 3], ['focus', 'surface', 3],
  ['ball', 'bg', 3], ['ball', 'surface', 3], ['ball', 'accent-soft', 3], ['ball-boss', 'bg', 3],
  ...['chart-theory', 'chart-exp', 'chart-3', 'chart-4'].map((c) => [c, 'surface', 3]),
  ['chart-axis', 'surface', 4.5],
];
let bad = 0;
console.log('| Пара | Минимум | Тёмная | Светлая |\n|---|---|---|---|');
for (const [f, b, min] of pairs) {
  const r = ['dark', 'light'].map((t) => ratio(themes[t][f], themes[t][b]));
  const cell = r.map((v) => { if (v < min) bad++; return (Math.floor(v * 100) / 100).toFixed(2) + (v < min ? ' ✗' : ''); });
  console.log(`| ${f} на ${b} | ${min} | ${cell[0]} | ${cell[1]} |`);
}
console.log(bad ? `\nНе проходит: ${bad}` : '\nВсе пары проходят.');
process.exitCode = bad ? 1 : 0;
