import type { SimFactory } from './types.ts'

/** Монти Холл: n дверей, ведущий знает, где приз, и открывает k пустых. Ты выбрал дверь 0. */
const doors: SimFactory = ({ n, k }, rnd) => {
  let games = 0, stay = 0, move = 0, next = 1
  const path: [number, number, number][] = [] // игр сыграно, доля побед «сменить», доля побед «остаться»
  return {
    step(m) {
      for (let i = 0; i < m; i++) {
        const prize = Math.floor(rnd() * n)
        // закрытыми остались моя дверь и ещё n − 1 − k; если приз не у меня, он среди них
        const others = n - 1 - k
        if (prize === 0) stay++
        else if (Math.floor(rnd() * others) === 0) move++
        games++
        if (games >= next) { path.push([games, move / games, stay / games]); next = Math.max(games + 1, games * 1.06) }
      }
    },
    snapshot: () => ({ move: move / games, stay: stay / games, path: [...path, [games, move / games, stay / games]] }),
  }
}

/** Тест на болезнь. people: первые 1000 человек, 0 больной с плюсом, 1 здоровый с плюсом, 2 больной без плюса, 3 здоровый без плюса. */
const test: SimFactory = ({ p, s, f }, rnd) => {
  const count = [0, 0, 0, 0], people: number[] = []
  return {
    step(m) {
      for (let i = 0; i < m; i++) {
        const sick = rnd() * 100 < p, plus = rnd() * 100 < (sick ? s : f)
        const kind = (plus ? 0 : 2) + (sick ? 0 : 1)
        count[kind]++
        if (people.length < 1000) people.push(kind)
      }
    },
    snapshot: () => ({ share: count[0] + count[1] ? count[0] / (count[0] + count[1]) : null, people }),
  }
}

export const sims = { doors, test }
