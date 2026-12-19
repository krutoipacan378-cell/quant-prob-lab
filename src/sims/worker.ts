// Прогоны считаются здесь, порциями: сначала медленно, чтобы было видно, как складывается результат, потом быстро.
import { makeRng } from './rng.ts'
import type { SimFactory, SimReply, SimRequest } from './types.ts'

const files = import.meta.glob<{ sims: Record<string, SimFactory> }>('./*.compute.ts')
const post = (m: SimReply) => self.postMessage(m)

self.onmessage = async (e: MessageEvent<SimRequest>) => {
  const { sim, params, runs, seed, instant } = e.data
  try {
    const mod = await files[`./${sim.split('/')[0]}.compute.ts`]()
    const run = mod.sims[sim.split('/')[1]](params, makeRng(seed))
    if (instant) { run.step(runs); return post({ runs, done: true, data: run.snapshot() }) }
    let done = 0
    let chunk = 1
    const tick = () => {
      const n = Math.min(Math.ceil(chunk), runs - done)
      run.step(n)
      done += n
      chunk *= 1.12
      post({ runs: done, done: done >= runs, data: run.snapshot() })
      if (done < runs) setTimeout(tick, 33)
    }
    tick()
  } catch (err) { post({ error: String(err) }) }
}
