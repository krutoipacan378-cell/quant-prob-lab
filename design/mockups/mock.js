// Обвязка макетов: навигация, тема, иконки, шарики, KaTeX. В приложение не переносить, кроме ICONS и правил разметки.
const ICONS = {
  today: '<circle cx="12" cy="6" r="3"/><path d="M4 20h16M7 16.5v.01M12 16.5v.01M17 16.5v.01M12 12.500v.01"/>',
  modules: '<path d="M5 20V9M12 20V4M19 20v-7"/>',
  drill: '<path d="M4 8h7M7.500 4.500v7M14 8h6M5 15l5 5M10 15l-5 5M14 16h6M14 19.500h6"/>',
  interview: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M9.500 2.500h5"/>',
  review: '<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500"/>',
  progress: '<path d="M4 4v16h16M8 15l3.500-4 3 2.500L20 7"/>',
  theme: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  ok: '<path d="M4.500 12.500l5 5 10-11"/>',
  no: '<path d="M6 6l12 12M18 6L6 18"/>',
  warn: '<path d="M12 4.500v9M12 18.500v.01"/>',
  back: '<path d="M9 5H21v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>',
  left: '<path d="M14.500 6l-6 6 6 6"/>',
  right: '<path d="M9.500 6l6 6-6 6"/>',
};
const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

const q = new URLSearchParams(location.search);
const setTheme = (t) => { document.documentElement.dataset.theme = t; dispatchEvent(new Event('themechange')); };
document.documentElement.dataset.theme = q.get('theme') || 'dark';

// Строка результатов: c чисто, h с подсказкой, s с решением, . не решена. Последняя всегда босс.
const R = { c: 'clean', h: 'hint', s: 'solution' };
const WORD = { c: 'чисто', h: 'с подсказкой', s: 'с решением', '.': 'не решена' };
const balls = (s, now = -1) => [...s].map((ch, i) => {
  const boss = i === s.length - 1;
  return `<span class="ball${boss ? ' ball--boss' : ''}${i === now ? ' ball--now' : ''}"${R[ch] ? ` data-r="${R[ch]}"` : ''} title="${boss ? 'Босс' : 'Задача ' + (i + 1)}: ${WORD[ch]}"></span>`;
}).join('');
const W = { c: 1, h: 0.6, s: 0.2, '.': 0 };
const pct = (s) => Math.round([...s].reduce((a, ch) => a + W[ch], 0) / s.length * 100);

const MODULES = [
  ['Мост', 'Foundations', 'ccshcccc', 'Мост'],
  ['Комбинаторика', 'Combinatorics', 'ccchcsch', 'Комби&shy;наторика'],
  ['Основы вероятности', 'Probability basics', 'cccccchcc', 'Вероят&shy;ность'],
  ['Случайные величины', 'Random variables', 'cchccsc.', 'Вели&shy;чины'],
  ['Распределения', 'Distributions', 'ch......', 'Распре&shy;деления'],
  ['Дисперсия и ковариация', 'Variance and covariance', '........', 'Дис&shy;персия'],
  ['Процессы', 'Stochastic processes', '.........', 'Про&shy;цессы'],
  ['Предельные теоремы', 'Limit theorems', '.......', 'Пределы'],
  ['Статистика', 'Statistics', '.........', 'Стати&shy;стика'],
  ['Теория игр', 'Game theory', 'c........', 'Игры'],
  ['Квант-специфика', 'Quant topics', '.........', 'Квант'],
];

const NAV = [
  ['today', 'Сегодня', 'today.html'], ['modules', 'Модули', 'modules.html'],
  ['review', 'Повторение', '#', 'nav__link--wide', 6],
  ['drill', 'Счёт', 'mental-math.html'], ['interview', 'Собес', 'problem.html?state=interview'], ['progress', 'Прогресс', 'progress.html'],
];
function mountNav(current) {
  document.querySelector('.nav').innerHTML = `<a class="nav__brand" href="today.html">Quant<br>Prob Lab</a>` +
    NAV.map(([i, t, h, c = '', n]) => `<a class="nav__link ${c}" href="${h}"${i === current ? ' aria-current="page"' : ''}>${icon(i)}<span>${t}</span>${n ? `<span class="nav__count">${n}</span>` : ''}</a>`).join('') +
    `<div class="nav__foot"><button class="btn btn--quiet" type="button" data-theme-toggle>${icon('theme')}Сменить тему</button></div>`;
}
function tex(el, s, display = true) { katex.render(s, el, { displayMode: display, throwOnError: false, strict: false }); }
function markOverflow() {
  document.querySelectorAll('.fx__formula, .fx__example').forEach((e) => {
    e.dataset.overflow = e.scrollWidth - e.clientWidth - e.scrollLeft > 2;
    if (e.scrollWidth > e.clientWidth + 2) { e.tabIndex = 0; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Формула, прокручивается вбок'); } else e.removeAttribute('tabindex');
    e.onscroll = markOverflow;
  });
}
addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-icon]').forEach((e) => { e.outerHTML = icon(e.dataset.icon); });
  document.querySelectorAll('[data-balls]').forEach((e) => { e.innerHTML = balls(e.dataset.balls, +(e.dataset.now ?? -1)); });
  if (window.katex) {
    document.querySelectorAll('[data-tex]').forEach((e) => tex(e, e.dataset.tex));
    document.querySelectorAll('[data-m]').forEach((e) => tex(e, e.dataset.m, false));
  }
  markOverflow(); document.fonts.ready.then(markOverflow); addEventListener('resize', markOverflow);
  // Панель макета: тема и состояния
  if (q.get('clean')) document.querySelectorAll('.mockbar').forEach((e) => e.remove());
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-theme-toggle]')) setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    const r = e.target.closest('[role=radio]');
    if (r) { r.parentElement.querySelectorAll('[role=radio]').forEach((b) => b.setAttribute('aria-checked', b === r)); r.dispatchEvent(new CustomEvent('pick', { bubbles: true, detail: r.value })); }
  });
});
