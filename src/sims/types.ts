export type SimParams = Record<string, number>
export type Rng = () => number
/** Накопитель эксперимента: step добавляет прогоны, snapshot отдаёт то, что рисует график. */
export type SimRun = { step(n: number): void; snapshot(): unknown }
export type SimFactory = (p: SimParams, rnd: Rng) => SimRun
export type SimRequest = { sim: string; params: SimParams; runs: number; seed: number; instant: boolean }
export type SimReply = { runs: number; done: boolean; data: unknown } | { error: string }
