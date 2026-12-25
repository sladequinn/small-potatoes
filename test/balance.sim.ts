import { it } from 'vitest'
import { RELICS } from '../src/game/data.ts'
import * as R from '../src/game/run.ts'
import type { Run } from '../src/game/types.ts'

/** A greedy player: best single placement each time, buys the priciest relic it can. */
function play(seed: number, skill: 'greedy' | 'random', endAt = 99) {
  const run = R.newRun(seed)
  const log: number[] = []
  const place = (run: Run) => {
    for (;;) {
      const now = R.forecast(run).score
      let best: [number, number, number] | null = null
      for (const u of run.hand) for (let p = 0; p < 12; p++) {
        if (run.board[p] !== null) continue
        const r = R.tryPlant(run, u, p)
        if (!r || r.deaths.length) continue
        const s = skill === 'greedy' ? r.score : r.score * (0.25 + 0.75 * Math.random())
        if (!best || s > best[2]) best = [u, p, s]
      }
      if (!best || (skill === 'greedy' && best[2] <= now)) break
      R.plant(run, best[0], best[1])
    }
  }
  while (run.season < endAt) {
    if (run.phase === 'campaign') { R.afterCampaign(run); if ((run.phase as string) === 'gameover') break }
    if (run.phase === 'inspector') { R.resolveInspector(run, 'comply'); R.deal(run) }
    if (run.phase === 'gameover') break
    if (run.phase === 'field') {
      place(run)
      const out = R.commitHarvest(run, R.forecast(run))
      if (out.cleared) { log.push(run.score / run.quota); R.closeSeason(run) }
      else if (out.failed) break
      else R.deal(run)
    }
    if (run.phase === 'payout') R.afterPayout(run)
    if (run.phase === 'ending') break
    if (run.phase === 'crate' || run.phase === 'expoInvite') R.openMarket(run)
    if (run.phase === 'market') {
      const m = run.market!
      const order = [0, 1, 2].sort((a, b) => (m.relics[b] ? RELICS[m.relics[b]!].price : 0) - (m.relics[a] ? RELICS[m.relics[a]!].price : 0))
      for (const i of order) R.buyRelic(run, i)
      if (run.share > 40) R.tearBillboard(run, 'chuno') || R.tearBillboard(run, 'cash')
      if (run.cash > 6) R.hostTasting(run, 'cash')
      for (let i = 0; i < 3; i++) if (m.seeds[i] && m.seeds[i]!.price >= 4) R.buySeeds(run, i)
      R.startSeason(run)
    }
  }
  return { season: run.season, log, reason: run.phase === 'ending' ? 'survived' : run.lossReason, best: run.best, share: run.share }
}

it('balance', () => {
  for (const skill of ['greedy', 'random'] as const) {
    const n = 150
    const runs = Array.from({ length: n }, (_, i) => play(i * 7919 + 13, skill))
    const reach = Array.from({ length: 9 }, (_, s) => runs.filter((r) => r.season > s || (r.season === s && r.reason === 'survived')).length / n)
    const med = Array.from({ length: 8 }, (_, s) => {
      const v = runs.map((r) => r.log[s]).filter((x) => x !== undefined).sort((a, b) => a - b)
      return v.length ? v[Math.floor(v.length / 2)].toFixed(2) : '-'
    })
    console.log(skill, 'cleared season s:', reach.slice(1).map((x) => x.toFixed(2)).join(' '))
    console.log('  median overkill:', med.join(' '), ' best:', Math.max(...runs.map((r) => r.best)))
    console.log('  reasons:', JSON.stringify(runs.reduce((m, r) => ({ ...m, [r.reason!]: (m[r.reason!] ?? 0) + 1 }), {} as Record<string, number>)))
  }
}, 600000)
