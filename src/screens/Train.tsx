// Тренировки: счёт в уме и интервью. Адрес: #/train.
import { DEFAULT, keyOf } from '../engine/drill.ts'
import { rightTotal } from '../engine/interview.ts'
import { bestOf, solvedDrills } from '../engine/progress.ts'
import { useProgress } from '../engine/store.ts'
import { Field } from '../ui/Field.tsx'
import { DRILL, INTERVIEW } from '../ui/fields.ts'
import { plural } from '../ui/kit.tsx'

export function Train() {
  const p = useProgress(), nums = Math.min(DRILL.count, DRILL.start + solvedDrills(p)), best = bestOf(p, keyOf(DEFAULT)), last = p.interviews.at(-1)
  const left = (p.interview?.until ?? 0) - Date.now()
  const list = [
    { href: '#/drill', t: 'Счёт в уме', en: 'Mental math', about: 'Примеры на скорость и тест из 80 вопросов, как в Optiver.', note: best === undefined ? 'Обычно 2 минуты' : `Рекорд ${best} за 2 минуты`,
      art: <Field n={DRILL.n} solved={0} total={0} runs={nums} cy={0.4} zoom={0.8 * Math.sqrt(DRILL.count / nums)} /> },
    { href: p.interview && left > 0 ? '#/interview/go' : '#/interview', t: 'Интервью', en: 'Interview Mode', about: 'Новые задачи на время, без подсказок. Разбор в конце.',
      note: p.interview ? (left > 0 ? `Идёт, осталось ${plural(Math.ceil(left / 60000), 'минута', 'минуты', 'минут')}` : 'Время вышло, ответы готовы') : last ? `В прошлый раз верно ${last.items.filter((x) => x.r === 'right').length} из ${last.items.length}` : '5 задач за 20 минут или 10 за 45', live: Boolean(p.interview),
      art: <Field n={INTERVIEW.n} solved={0} total={0} zoom={1} runs={INTERVIEW.lines + Math.min(INTERVIEW.count - INTERVIEW.lines, INTERVIEW.start + INTERVIEW.step * rightTotal(p))} /> },
  ]
  return (
    <div className="page">
      <header className="page__head"><h1 className="page__title">Тренировки</h1></header>
      <p className="page__lead">Задачи учат думать, а здесь набирается скорость. Хватает 10–15 минут в день, интервью раз в неделю.</p>
      <ul className="modes">
        {list.map((x) => (
          <li key={x.href}><a className="wall__item mode" href={x.href}>
            {x.art}
            <span className="wall__text">
              <span className="mode__title">{x.t}</span>
              <span className="mode__about">{x.about}</span>
              <span className="wall__meta"><span lang="en">{x.en}</span><span>{x.live && <i className="spot mode__live" />}{x.note}</span></span>
            </span>
          </a></li>
        ))}
      </ul>
    </div>
  )
}
