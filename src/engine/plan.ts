// План на день: что сделать сегодня, чтобы за лето пройти весь курс. Считается из прогресса, отдельно не хранится.
import { addDays, dayKey, dueIds, type Progress } from './progress.ts'

export type PlanItem = { id: 'review' | 'practice' | 'drill' | 'interview'; done: boolean; /** сколько осталось (повторение) или уже сделано (задачи) */ n: number }
/** Новых задач в день: с конспектами и симуляциями это около полутора часов. */
export const DAILY = 3

/** left: сколько задач курса ещё не решено, passed: есть ли пройденный модуль. */
export function planOf(p: Progress, { left, passed }: { left: number; passed: boolean }, today = dayKey()): PlanItem[] {
  const out: PlanItem[] = [], due = dueIds(p, today).length
  if (Object.keys(p.srs).length) out.push({ id: 'review', done: due === 0, n: due })
  const solved = Object.values(p.solved).filter((r) => r.at === today).length
  if (left || solved) out.push({ id: 'practice', done: solved >= DAILY || !left, n: solved })
  out.push({ id: 'drill', done: p.drills.some((d) => d.at === today), n: 0 })
  // интервью раз в неделю
  const last = p.interviews.at(-1)?.at ?? ''
  if (passed && (last === today || last <= addDays(today, -7))) out.push({ id: 'interview', done: last === today, n: 0 })
  return out
}
